const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const { createDashboardWorkbookBuffer } = require('../../export-dashboard');
const {
  COOKIE_NAME,
  createSessionToken,
  verifySessionToken,
  parseCookies,
  sessionCookie,
  clearSessionCookie,
} = require('../../auth-session');
const { tabKey } = require('../../tab-management');
const { SESSION_SECRET, SESSION_TTL_SECONDS } = require('../config/session');
const { UPLOADS_DIR } = require('../config/paths');
const approvalModel = require('../models/approvalModel');
const model = require('../models/trackerModel');
const {
  canDeleteApprovalRecord,
  canEditApprovalRecord,
  canRejectApprovalRecord,
  canUseApprovalStep,
  canViewApprovalRecord,
} = require('../services/approvalWorkflow');
const telegram = require('../services/telegramService');
const sqlServerSync = require('../services/sqlServerSync');

function setLoginSession(res, user) {
  const token = createSessionToken(user, SESSION_SECRET, SESSION_TTL_SECONDS);
  res.setHeader('Set-Cookie', sessionCookie(token, SESSION_TTL_SECONDS));
}

function clearLoginSession(res) {
  res.setHeader('Set-Cookie', clearSessionCookie());
}

async function sessionUserFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  const payload = verifySessionToken(cookies[COOKIE_NAME], SESSION_SECRET);
  if (!payload) return null;
  if (payload.full) return { ok: true, role: 'admin', name: payload.name || 'admin', tabs: null, full: true };
  if (!payload.id) return null;

  const r = await model.pool.query('SELECT id,username,name,email,role,password,tabs,companies,approval_roles FROM users WHERE id=$1', [payload.id]);
  if (!r.rows.length) return null;
  const u = model.safeUser(r.rows[0]);
  return { ok: true, id: u.id, role: u.role || 'viewer', name: u.name, tabs: u.tabs || {}, companies: u.companies || [], approvalRoles: u.approvalRoles || {} };
}

async function currentSessionUser(req) {
  return sessionUserFromRequest(req);
}

async function requireApprovalRole(req, res, step) {
  const user = await currentSessionUser(req);
  if (!canUseApprovalStep(user, step)) {
    res.status(403).json({ error: 'APPROVAL_FORBIDDEN', message: 'No approval permission' });
    return null;
  }
  return user;
}

function canUseApprovalCompany(user, company) {
  if (!user) return false;
  if (user.full) return true;
  return (user.companies || []).includes(company || '');
}

function isIssueApprovalLocked(row) {
  return !!(row && row.approval_locked);
}

function approvalLockedResponse(res) {
  return res.status(423).json({ error: 'ISSUE_APPROVAL_LOCKED', message: 'Issue rejected and locked as read only' });
}

async function health(req, res) {
  try {
    await model.pool.query('SELECT 1');
    res.json({ ok: true, db: true });
  } catch (e) {
    res.status(503).json({ ok: false, db: false, error: e.message });
  }
}

async function getData(req, res) {
  try {
    res.json(await model.getAggregateData());
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
}

async function exportDashboard(req, res) {
  try {
    const company = String(req.query.company || '').trim();
    const options = company ? { allowedCompanies: [company] } : {};
    const buffer = await createDashboardWorkbookBuffer(await model.getAggregateData(), options);
    const stamp = new Date().toISOString().slice(0, 10);
    const companyPart = company ? `_${company.replace(/[^a-z0-9_-]+/gi, '-')}` : '';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="issue-tracker-dashboard${companyPart}_${stamp}.xlsx"`);
    res.send(buffer);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
}

async function updateOptions(req, res) {
  try {
    const { type, tab, values } = req.body;
    if (type === 'parts' && tab) {
      const parsed = model.parseTabParam(tab);
      await model.pool.query('UPDATE tabs SET parts=$1 WHERE company=$2 AND name=$3', [JSON.stringify(values || []), parsed.company, parsed.name]);
    } else if (type === 'priorities') {
      await model.metaSet('priorities', values || []);
    } else if (type === 'statuses') {
      await model.metaSet('statuses', values || []);
    } else if (type === 'statusProgress') {
      const cleaned = {};
      for (const [status, progress] of Object.entries(values || {})) {
        cleaned[String(status)] = model.normalizeProgress(progress, status);
      }
      await model.metaSet('statusProgress', cleaned);
    } else if (type === 'categories') {
      await model.metaSet('categories', values || []);
    } else if (type === 'companies') {
      await model.metaSet('companies', values || []);
    }
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function createTab(req, res) {
  try {
    const { name } = req.body;
    const company = String(req.body.company || '').trim();
    if (!name || !company) return res.status(400).json({ error: 'Invalid' });

    const exists = await model.pool.query('SELECT 1 FROM tabs WHERE company=$1 AND name=$2', [company, name]);
    if (exists.rows.length) return res.status(400).json({ error: 'Invalid or duplicate' });

    const pos = (await model.pool.query('SELECT COALESCE(MAX(position),-1)+1 AS p FROM tabs WHERE company=$1', [company])).rows[0].p;
    const key = tabKey(company, name);
    await model.pool.query('INSERT INTO tabs(name,company,position,parts) VALUES($1,$2,$3,$4)', [name, company, pos, '[]']);
    await model.pool.query(
      `UPDATE users SET tabs = tabs || $1::jsonb WHERE NOT (tabs ? $2)`,
      [JSON.stringify({ [key]: { read: true, create: false, write: false, delete: false } }), key],
    );
    res.json({ ok: true, key, name, company });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function renameTab(req, res) {
  const oldKey = decodeURIComponent(req.params.name);
  const oldTab = model.parseTabParam(oldKey);
  const newName = String((req.body && req.body.name) || '').trim();
  if (!newName) return res.status(400).json({ error: 'Invalid' });

  const client = await model.pool.connect();
  try {
    await client.query('BEGIN');
    const tab = await client.query('SELECT company,name,position,parts FROM tabs WHERE company=$1 AND name=$2', [oldTab.company, oldTab.name]);
    if (!tab.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Not found' });
    }
    const issueCount = (await client.query('SELECT COUNT(*)::int AS n FROM issues WHERE company=$1 AND tab=$2', [oldTab.company, oldTab.name])).rows[0].n;
    if (issueCount > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'TAB_NOT_EMPTY', message: 'ມີ issue ແລ້ວ ແກ້ໄຂ ຫລື ລົບບໍໄດ້ !' });
    }
    const dup = await client.query('SELECT 1 FROM tabs WHERE company=$1 AND name=$2 AND name<>$3', [oldTab.company, newName, oldTab.name]);
    if (dup.rows.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid or duplicate' });
    }
    await client.query('UPDATE tabs SET name=$1 WHERE company=$2 AND name=$3', [newName, oldTab.company, oldTab.name]);
    const newKey = tabKey(oldTab.company, newName);
    const users = (await client.query('SELECT id,tabs FROM users')).rows;
    for (const u of users) {
      await client.query('UPDATE users SET tabs=$1::jsonb WHERE id=$2', [JSON.stringify(model.renameTabInUserPerms(u.tabs || {}, oldKey, newKey)), u.id]);
    }
    await client.query('COMMIT');
    res.json({ ok: true, key: newKey, name: newName, company: oldTab.company });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
}

async function deleteTab(req, res) {
  const key = decodeURIComponent(req.params.name);
  const parsed = model.parseTabParam(key);
  const client = await model.pool.connect();
  try {
    await client.query('BEGIN');
    const tab = await client.query('SELECT name FROM tabs WHERE company=$1 AND name=$2', [parsed.company, parsed.name]);
    if (!tab.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Not found' });
    }
    const issueCount = (await client.query('SELECT COUNT(*)::int AS n FROM issues WHERE company=$1 AND tab=$2', [parsed.company, parsed.name])).rows[0].n;
    if (issueCount > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'TAB_NOT_EMPTY', message: 'ມີ issue ແລ້ວ ແກ້ໄຂ ຫລື ລົບບໍໄດ້ !' });
    }
    await client.query('DELETE FROM tabs WHERE company=$1 AND name=$2', [parsed.company, parsed.name]);
    await client.query('UPDATE users SET tabs = tabs - $1', [key]);
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
}

async function getIssues(req, res) {
  try {
    const parsed = model.parseTabParam(decodeURIComponent(req.params.tab));
    const rows = (await model.pool.query('SELECT * FROM issues WHERE company=$1 AND tab=$2 ORDER BY id', [parsed.company, parsed.name])).rows;
    res.json(rows.map(model.rowToApi));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function getTaskHistory(req, res) {
  try {
    const parsed = model.parseTabParam(decodeURIComponent(req.params.tab));
    const taskId = parseInt(req.params.id, 10);
    res.json(await model.getTaskHistory(parsed.company, parsed.name, taskId));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function historyActor(req) {
  const user = await currentSessionUser(req);
  return (user && user.name) || String(req.query.by || '').trim() || String((req.body || {}).requester || '').trim();
}

function taskHistoryDiff(before, after) {
  const oldValue = {}, newValue = {}, changedFields = [];
  for (const [apiKey, column] of Object.entries(model.FIELD_MAP)) {
    const oldItem = before && column === 'images' ? (before.images || []) : (before ? before[column] : '');
    const newItem = after && column === 'images' ? (after.images || []) : (after ? after[column] : '');
    if (JSON.stringify(oldItem) !== JSON.stringify(newItem)) {
      changedFields.push(apiKey);
      oldValue[apiKey] = oldItem ?? '';
      newValue[apiKey] = newItem ?? '';
    }
  }
  return { changedFields, oldValue, newValue };
}

async function createIssue(req, res) {
  try {
    const parsed = model.parseTabParam(decodeURIComponent(req.params.tab));
    const tab = parsed.name;
    const id = await model.nextIssueId(parsed.company, tab);
    const b = req.body || {};
    if (!Object.prototype.hasOwnProperty.call(b, 'progress')) {
      const statusProgress = await model.metaGet('statusProgress', model.DEFAULT.options.statusProgress);
      b.progress = model.statusDefaultProgress(b.status, statusProgress);
    }
    const cols = ['tab', 'id'];
    const vals = [tab, id];
    for (const [apiKey, col] of Object.entries(model.FIELD_MAP)) {
      if (col === 'images') continue;
      cols.push(col);
      if (col === 'company') vals.push(parsed.company);
      else if (col === 'progress') vals.push(model.normalizeProgress(b[apiKey], b.status));
      else vals.push((b[apiKey] || '').toString());
    }
    cols.push('images');
    vals.push(JSON.stringify(b.images || []));
    const ph = vals.map((_, i) => `$${i + 1}`).join(',');
    const r = await model.pool.query(`INSERT INTO issues(${cols.join(',')}) VALUES(${ph}) RETURNING *`, vals);
    const row = r.rows[0];
    const actor = await historyActor(req);
    await model.recordTaskHistory({
      taskId: row.id, company: parsed.company, tab, action: 'CREATE', user: actor,
      changedFields: Object.keys(model.FIELD_MAP), newValue: model.rowToApi(row),
    });
    telegram.notifyTelegram(`🆕 <b>New Issue</b> #${row.id} · ${telegram.tgEsc(tab)}\n${telegram.tgEsc(telegram.issueTitle(row).slice(0, 160))}\n<i>Status:</i> ${telegram.tgEsc(row.status)} · <i>Priority:</i> ${telegram.tgEsc(row.priority)}${row.category ? ` · ${telegram.tgEsc(row.category)}` : ''}${row.requester ? `\n<i>Requester:</i> ${telegram.tgEsc(row.requester)}` : ''}${actor ? `\n<i>by:</i> ${telegram.tgEsc(actor)}` : ''}`);
    res.json(model.rowToApi(row));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function updateIssue(req, res) {
  try {
    const parsed = model.parseTabParam(decodeURIComponent(req.params.tab));
    const tab = parsed.name;
    const id = parseInt(req.params.id, 10);
    const b = req.body || {};
    const cur = await model.pool.query('SELECT * FROM issues WHERE company=$1 AND tab=$2 AND id=$3', [parsed.company, tab, id]);
    if (!cur.rows.length) return res.status(404).json({ error: 'Not found' });

    const before = cur.rows[0];
    if (isIssueApprovalLocked(before)) return approvalLockedResponse(res);
    const statusProgress = ('status' in b && !('progress' in b))
      ? await model.metaGet('statusProgress', model.DEFAULT.options.statusProgress)
      : null;
    const sets = [];
    const vals = [];
    for (const [apiKey, col] of Object.entries(model.FIELD_MAP)) {
      if (!(apiKey in b)) continue;
      if (col === 'images') {
        vals.push(JSON.stringify(b.images || []));
        sets.push(`images=$${vals.length}::jsonb`);
      } else if (col === 'progress') {
        vals.push(model.normalizeProgress(b[apiKey], b.status || before.status));
        sets.push(`${col}=$${vals.length}`);
      } else if (col === 'status') {
        const nextStatus = (b[apiKey] || '').toString();
        vals.push(nextStatus);
        sets.push(`${col}=$${vals.length}`);
        if (!('progress' in b)) {
          vals.push(model.statusDefaultProgress(nextStatus, statusProgress));
          sets.push(`progress=$${vals.length}`);
        }
      } else {
        vals.push(col === 'company' ? parsed.company : (b[apiKey] || '').toString());
        sets.push(`${col}=$${vals.length}`);
      }
    }
    if (!sets.length) return res.json(model.rowToApi(before));

    vals.push(parsed.company);
    vals.push(tab);
    vals.push(id);
    const r = await model.pool.query(`UPDATE issues SET ${sets.join(',')} WHERE company=$${vals.length - 2} AND tab=$${vals.length - 1} AND id=$${vals.length} RETURNING *`, vals);
    const after = r.rows[0];
    const diff = taskHistoryDiff(before, after);
    if (diff.changedFields.length) {
      await model.recordTaskHistory({ taskId: id, company: parsed.company, tab, action: 'UPDATE', user: await historyActor(req), ...diff });
    }
    const changed = [];
    for (const [apiKey, col] of Object.entries(model.FIELD_MAP)) {
      if (col === 'images') {
        if (JSON.stringify(before.images || []) !== JSON.stringify(after.images || [])) changed.push(telegram.TG_LABELS.images);
      } else if ((before[col] || '') !== (after[col] || '')) {
        changed.push(telegram.TG_LABELS[apiKey] || apiKey);
      }
    }
    if (changed.length) telegram.scheduleEditNotify(tab, id, telegram.issueTitle(after), changed, (req.query.by || '').toString());
    res.json(model.rowToApi(after));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function deleteIssue(req, res) {
  try {
    const parsed = model.parseTabParam(decodeURIComponent(req.params.tab));
    const tab = parsed.name;
    const id = parseInt(req.params.id, 10);
    const r = await model.pool.query('SELECT * FROM issues WHERE company=$1 AND tab=$2 AND id=$3', [parsed.company, tab, id]);
    if (r.rows.length && isIssueApprovalLocked(r.rows[0])) return approvalLockedResponse(res);
    if (r.rows.length && r.rows[0].images) {
      r.rows[0].images.forEach((f) => {
        try { fs.unlinkSync(path.join(UPLOADS_DIR, f)); } catch {}
      });
    }
    await model.pool.query('DELETE FROM issues WHERE company=$1 AND tab=$2 AND id=$3', [parsed.company, tab, id]);
    const actor = await historyActor(req);
    if (r.rows.length) {
      await model.recordTaskHistory({
        taskId: id, company: parsed.company, tab, action: 'DELETE', user: actor,
        changedFields: Object.keys(model.FIELD_MAP), oldValue: model.rowToApi(r.rows[0]),
      });
    }
    if (r.rows.length) telegram.notifyTelegram(`🗑️ <b>Issue deleted</b> #${id} · ${telegram.tgEsc(tab)}\n${telegram.tgEsc(telegram.issueTitle(r.rows[0]).slice(0, 160))}${actor ? `\n<i>by:</i> ${telegram.tgEsc(actor)}` : ''}`);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function addIssueImages(req, res) {
  try {
    const parsed = model.parseTabParam(decodeURIComponent(req.params.tab));
    const tab = parsed.name;
    const id = parseInt(req.params.id, 10);
    const r = await model.pool.query('SELECT images,approval_locked FROM issues WHERE company=$1 AND tab=$2 AND id=$3', [parsed.company, tab, id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Not found' });
    if (isIssueApprovalLocked(r.rows[0])) return approvalLockedResponse(res);
    const oldImages = r.rows[0].images || [];
    const images = oldImages.concat(req.files.map((f) => f.filename));
    await model.pool.query('UPDATE issues SET images=$1::jsonb WHERE company=$2 AND tab=$3 AND id=$4', [JSON.stringify(images), parsed.company, tab, id]);
    await model.recordTaskHistory({ taskId: id, company: parsed.company, tab, action: 'UPDATE', user: await historyActor(req), changedFields: ['images'], oldValue: { images: oldImages }, newValue: { images } });
    res.json({ ok: true, images });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function deleteIssueImage(req, res) {
  try {
    const parsed = model.parseTabParam(decodeURIComponent(req.params.tab));
    const tab = parsed.name;
    const id = parseInt(req.params.id, 10);
    const r = await model.pool.query('SELECT images,approval_locked FROM issues WHERE company=$1 AND tab=$2 AND id=$3', [parsed.company, tab, id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Not found' });
    if (isIssueApprovalLocked(r.rows[0])) return approvalLockedResponse(res);
    const oldImages = r.rows[0].images || [];
    const images = oldImages.filter((f) => f !== req.params.filename);
    try { fs.unlinkSync(path.join(UPLOADS_DIR, req.params.filename)); } catch {}
    await model.pool.query('UPDATE issues SET images=$1::jsonb WHERE company=$2 AND tab=$3 AND id=$4', [JSON.stringify(images), parsed.company, tab, id]);
    await model.recordTaskHistory({ taskId: id, company: parsed.company, tab, action: 'UPDATE', user: await historyActor(req), changedFields: ['images'], oldValue: { images: oldImages }, newValue: { images } });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function importIssues(req, res) {
  const parsed = model.parseTabParam(decodeURIComponent(req.params.tab));
  const tab = parsed.name;
  const client = await model.pool.connect();
  try {
    const wb = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    const fmt = (v) => {
      if (!v) return '';
      if (v instanceof Date) return v.toISOString().slice(0, 10);
      const s = String(v).trim();
      const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s;
    };
    await client.query('BEGIN');
    let id = (await client.query('SELECT COALESCE(MAX(id),0) AS n FROM issues WHERE company=$1 AND tab=$2', [parsed.company, tab])).rows[0].n;
    let added = 0;
    const actor = await historyActor(req);
    const cols = ['tab', 'id', 'company', 'part', 'priority', 'status', 'issue_en', 'issue_th', 'issue_la', 'progress', 'start_date', 'end_date', 'done_date', 'test_date', 'category', 'requester', 'dev_by', 'fixed_by', 'remark', 'link', 'images'];
    for (const row of rows) {
      id++;
      const vals = [
        tab,
        id,
        parsed.company,
        String(row.Part || '').trim(),
        String(row.Priority || 'Normal').trim(),
        String(row.Status || 'PENDING').trim(),
        String(row['Issue (EN)'] || row.Issue || '').trim(),
        String(row['Issue (TH)'] || '').trim(),
        String(row['Issue (LA)'] || '').trim(),
        model.normalizeProgress(row['Progress %'] || row.Progress, String(row.Status || 'PENDING').trim()),
        fmt(row['Start Date']),
        fmt(row['End Date']),
        fmt(row['Done Date']),
        fmt(row['Test Date']),
        String(row.Category || '').trim(),
        String(row.Requester || '').trim(),
        String(row['Work By'] || row['Dev By'] || '').trim(),
        String(row['Confirm By'] || row['Fixed By'] || '').trim(),
        String(row.Remark || '').trim(),
        String(row.Link || row.URL || '').trim(),
        '[]',
      ];
      const ph = vals.map((_, i) => `$${i + 1}`).join(',');
      const inserted = await client.query(`INSERT INTO issues(${cols.join(',')}) VALUES(${ph}) RETURNING *`, vals);
      await model.recordTaskHistory({
        taskId: id, company: parsed.company, tab, action: 'CREATE', user: actor,
        changedFields: Object.keys(model.FIELD_MAP), newValue: model.rowToApi(inserted.rows[0]), client,
      });
      added++;
    }
    await client.query('COMMIT');
    res.json({ ok: true, added });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: e.message });
  } finally {
    client.release();
  }
}

async function listApprovals(req, res) {
  try {
    const user = await currentSessionUser(req);
    if (!user) return res.json([]);
    const company = String(req.query.company || '').trim();
    const isAdmin = user.full;
    const companies = company ? [company] : (user && user.companies) || [];
    const rows = await approvalModel.listApprovals({ companies, isAdmin });
    res.json(rows.filter((row) => canViewApprovalRecord(user, row)));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function createApproval(req, res) {
  try {
    const user = await requireApprovalRole(req, res, 'submitter');
    if (!user) return;
    const b = req.body || {};
    const tabKeyValue = String(b.tab || '').trim();
    if (!tabKeyValue) return res.status(400).json({ error: 'Missing tab' });
    const parsed = model.parseTabParam(tabKeyValue);
    if (!canUseApprovalCompany(user, parsed.company)) return res.status(403).json({ error: 'APPROVAL_COMPANY_FORBIDDEN' });
    const created = await approvalModel.createApproval({
      tabKey: tabKeyValue,
      issue: { ...(b.issue || {}), requester: user.name || '' },
      actor: user.name || '',
    });
    res.json(created);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function markApprovalCrc(req, res) {
  try {
    const user = await requireApprovalRole(req, res, 'crc');
    if (!user) return;
    const id = parseInt(req.params.id, 10);
    const approval = await approvalModel.getApproval(id);
    if (!approval) return res.status(404).json({ error: 'Not found' });
    if (!canUseApprovalCompany(user, approval.company)) return res.status(403).json({ error: 'APPROVAL_COMPANY_FORBIDDEN' });
    const updated = await approvalModel.markCrc(id, user.name || '');
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function approveApproval(req, res) {
  try {
    const user = await requireApprovalRole(req, res, 'approver');
    if (!user) return;
    const id = parseInt(req.params.id, 10);
    const approval = await approvalModel.getApproval(id);
    if (!approval) return res.status(404).json({ error: 'Not found' });
    if (!canUseApprovalCompany(user, approval.company)) return res.status(403).json({ error: 'APPROVAL_COMPANY_FORBIDDEN' });
    const updated = await approvalModel.approveAndCreateIssue(id, user.name || '');
    res.json(updated);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}

async function updateApproval(req, res) {
  try {
    const user = await currentSessionUser(req);
    if (!user) return res.status(403).json({ error: 'APPROVAL_FORBIDDEN' });
    const id = parseInt(req.params.id, 10);
    const approval = await approvalModel.getApproval(id);
    if (!approval) return res.status(404).json({ error: 'Not found' });
    if (!canUseApprovalCompany(user, approval.company)) return res.status(403).json({ error: 'APPROVAL_COMPANY_FORBIDDEN' });
    if (!canEditApprovalRecord(user, approval)) return res.status(403).json({ error: 'APPROVAL_EDIT_FORBIDDEN' });
    res.json(await approvalModel.updateApprovalIssue(id, req.body.issue || {}));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}

async function addApprovalImages(req, res) {
  try {
    const user = await currentSessionUser(req);
    if (!user) return res.status(403).json({ error: 'APPROVAL_FORBIDDEN' });
    const id = parseInt(req.params.id, 10);
    const approval = await approvalModel.getApproval(id);
    if (!approval) return res.status(404).json({ error: 'Not found' });
    if (!canUseApprovalCompany(user, approval.company)) return res.status(403).json({ error: 'APPROVAL_COMPANY_FORBIDDEN' });
    if (!canEditApprovalRecord(user, approval)) return res.status(403).json({ error: 'APPROVAL_EDIT_FORBIDDEN' });
    const issue = approval.issue || {};
    const images = (issue.images || []).concat((req.files || []).map((f) => f.filename));
    const updated = await approvalModel.updateApprovalImages(id, images);
    res.json({ ok: true, images: (updated.issue && updated.issue.images) || images });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}

async function deleteApprovalImage(req, res) {
  try {
    const user = await currentSessionUser(req);
    if (!user) return res.status(403).json({ error: 'APPROVAL_FORBIDDEN' });
    const id = parseInt(req.params.id, 10);
    const approval = await approvalModel.getApproval(id);
    if (!approval) return res.status(404).json({ error: 'Not found' });
    if (!canUseApprovalCompany(user, approval.company)) return res.status(403).json({ error: 'APPROVAL_COMPANY_FORBIDDEN' });
    if (!canEditApprovalRecord(user, approval)) return res.status(403).json({ error: 'APPROVAL_EDIT_FORBIDDEN' });
    const issue = approval.issue || {};
    const images = (issue.images || []).filter((f) => f !== req.params.filename);
    try { fs.unlinkSync(path.join(UPLOADS_DIR, req.params.filename)); } catch {}
    const updated = await approvalModel.updateApprovalImages(id, images);
    res.json({ ok: true, images: (updated.issue && updated.issue.images) || images });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}

async function deleteApproval(req, res) {
  try {
    const user = await currentSessionUser(req);
    if (!user) return res.status(403).json({ error: 'APPROVAL_FORBIDDEN' });
    const id = parseInt(req.params.id, 10);
    const approval = await approvalModel.getApproval(id);
    if (!approval) return res.status(404).json({ error: 'Not found' });
    if (!canUseApprovalCompany(user, approval.company)) return res.status(403).json({ error: 'APPROVAL_COMPANY_FORBIDDEN' });
    if (!canDeleteApprovalRecord(user, approval)) return res.status(403).json({ error: 'APPROVAL_DELETE_FORBIDDEN' });
    res.json(await approvalModel.deleteApproval(id));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}

async function rejectApproval(req, res) {
  try {
    const user = await currentSessionUser(req);
    if (!user) return res.status(403).json({ error: 'APPROVAL_FORBIDDEN' });
    const id = parseInt(req.params.id, 10);
    const approval = await approvalModel.getApproval(id);
    if (!approval) return res.status(404).json({ error: 'Not found' });
    if (!canUseApprovalCompany(user, approval.company)) return res.status(403).json({ error: 'APPROVAL_COMPANY_FORBIDDEN' });
    if (!canRejectApprovalRecord(user, approval)) return res.status(403).json({ error: 'APPROVAL_REJECT_FORBIDDEN' });
    res.json(await approvalModel.rejectApproval(id, { reason: req.body.reason || '', actor: user.name || '' }));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}

async function login(req, res) {
  try {
    const { username, password } = req.body;
    const uid = String(username || '').trim().toLowerCase();
    const creds = await model.metaGet('adminCreds', model.DEFAULT.adminCreds);
    if (username === creds.username && password === creds.password) {
      const user = { ok: true, role: 'admin', name: creds.username, tabs: null };
      setLoginSession(res, { name: creds.username, role: 'admin', full: true });
      return res.json(user);
    }

    const r = await model.pool.query(
      `SELECT * FROM users WHERE password<>'' AND password=$1 AND (lower(username)=$2 OR lower(email)=$2 OR lower(name)=$2) LIMIT 1`,
      [String(password), uid],
    );
    if (r.rows.length) {
      const u = r.rows[0];
      const user = { ok: true, id: u.id, role: u.role || 'viewer', name: u.name, tabs: u.tabs || {}, companies: u.companies || [], approvalRoles: u.approval_roles || {} };
      setLoginSession(res, { id: u.id, name: u.name, role: u.role || 'viewer' });
      return res.json(user);
    }
    res.status(401).json({ ok: false, error: 'ຊື່ຜູ້ໃຊ້ ຫຼື ລະຫັດຜ່ານຜິດ' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function getSession(req, res) {
  try {
    const user = await sessionUserFromRequest(req);
    if (!user) {
      clearLoginSession(res);
      return res.json({ ok: false });
    }
    res.json(user);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

function logout(req, res) {
  clearLoginSession(res);
  res.json({ ok: true });
}

async function updatePassword(req, res) {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Missing fields' });
    await model.metaSet('adminCreds', { username, password });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function changeOwnPassword(req, res) {
  try {
    const { username, oldPassword, newPassword } = req.body || {};
    const uid = String(username || '').trim().toLowerCase();
    const oldPass = String(oldPassword || '');
    const newPass = String(newPassword || '');
    if (!uid || !oldPass || !newPass) return res.status(400).json({ ok: false, error: 'Missing fields' });
    if (newPass.length < 4) return res.status(400).json({ ok: false, error: 'Password must be at least 4 characters' });

    const creds = await model.metaGet('adminCreds', model.DEFAULT.adminCreds);
    if (uid === String(creds.username || '').toLowerCase()) {
      if (oldPass !== String(creds.password || '')) return res.status(401).json({ ok: false, error: 'Old password is incorrect' });
      await model.metaSet('adminCreds', { username: creds.username, password: newPass });
      return res.json({ ok: true });
    }

    const r = await model.pool.query(
      'SELECT id,password FROM users WHERE password<>$1 AND (lower(username)=$2 OR lower(email)=$2 OR lower(name)=$2) LIMIT 1',
      ['', uid],
    );
    if (!r.rows.length || String(r.rows[0].password || '') !== oldPass) {
      return res.status(401).json({ ok: false, error: 'Old password is incorrect' });
    }
    await model.pool.query('UPDATE users SET password=$1 WHERE id=$2', [newPass, r.rows[0].id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
}

async function getCredentials(req, res) {
  try {
    const c = await model.metaGet('adminCreds', model.DEFAULT.adminCreds);
    res.json({ username: c.username });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function listUsers(req, res) {
  try {
    const r = await model.pool.query('SELECT id,username,name,email,role,password,tabs,companies,approval_roles FROM users ORDER BY id');
    res.json(r.rows.map(model.safeUser));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function createUser(req, res) {
  try {
    const { username, name, email, role, tabs, password, companies, approvalRoles } = req.body;
    if (!name || !email) return res.status(400).json({ error: 'name and email required' });
    const isAdmin = role === 'admin';
    const tabPerms = tabs || {};
    (await model.getTabs()).forEach((t) => {
      if (!tabPerms[t]) tabPerms[t] = { read: true, create: isAdmin, write: isAdmin, delete: isAdmin };
    });
    const r = await model.pool.query(
      'INSERT INTO users(username,name,email,role,password,tabs,companies,approval_roles) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,username,name,email,role,password,tabs,companies,approval_roles',
      [username || name, name, email, role || 'viewer', password || '', JSON.stringify(tabPerms), JSON.stringify(companies || []), JSON.stringify(approvalRoles || {})],
    );
    res.json(model.safeUser(r.rows[0]));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function updateUser(req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    const cur = await model.pool.query('SELECT id,username,name,email,role,password,tabs,companies,approval_roles FROM users WHERE id=$1', [id]);
    if (!cur.rows.length) return res.status(404).json({ error: 'Not found' });

    const b = req.body || {};
    const sets = [];
    const vals = [];
    if ('username' in b) { vals.push(b.username); sets.push(`username=$${vals.length}`); }
    if ('name' in b) { vals.push(b.name); sets.push(`name=$${vals.length}`); }
    if ('email' in b) { vals.push(b.email); sets.push(`email=$${vals.length}`); }
    if ('role' in b) { vals.push(b.role); sets.push(`role=$${vals.length}`); }
    if ('tabs' in b) { vals.push(JSON.stringify(b.tabs || {})); sets.push(`tabs=$${vals.length}::jsonb`); }
    if ('companies' in b) { vals.push(JSON.stringify(b.companies || [])); sets.push(`companies=$${vals.length}::jsonb`); }
    if ('approvalRoles' in b) { vals.push(JSON.stringify(b.approvalRoles || {})); sets.push(`approval_roles=$${vals.length}::jsonb`); }
    if (b.password !== undefined && b.password !== '') { vals.push(b.password); sets.push(`password=$${vals.length}`); }
    if (sets.length) {
      vals.push(id);
      await model.pool.query(`UPDATE users SET ${sets.join(',')} WHERE id=$${vals.length}`, vals);
    }
    const r = await model.pool.query('SELECT id,username,name,email,role,password,tabs,companies,approval_roles FROM users WHERE id=$1', [id]);
    res.json(model.safeUser(r.rows[0]));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function syncUsers(req, res) {
  try {
    const actor = await currentSessionUser(req);
    if (!actor || !actor.full) return res.status(403).json({ error: 'ADMIN_REQUIRED' });
    const body = req.body || {};
    const filters = body.filters || {};
    const employees = await sqlServerSync.fetchEmployees({
      company: filters.company,
      department: filters.department,
      position: filters.position,
      status: filters.status,
      empNo: filters.empNo,
      empNm: filters.empNm,
    });
    const selected = new Set((body.usernames || []).map((value) => String(value).trim()).filter(Boolean));
    const rows = selected.size ? employees.filter((row) => selected.has(row.username)) : employees;
    const role = body.role || 'viewer';
    const companies = Array.isArray(body.companies) ? body.companies : [];
    const approvalRoles = body.approvalRoles || {};
    const tabs = body.tabs || {};
    const synced = [];
    for (const employee of rows) {
      const email = employee.email || `${employee.username}@local.invalid`;
      const password = employee.username;
      const existing = await model.pool.query('SELECT id FROM users WHERE lower(username)=lower($1) OR lower(name)=lower($1) LIMIT 1', [employee.username]);
      let result;
      if (existing.rows.length) {
        result = await model.pool.query(
          'UPDATE users SET username=$1,name=$2,email=COALESCE(NULLIF(email,\'\'),$3),role=$4,password=$5,tabs=$6::jsonb,companies=$7::jsonb,approval_roles=$8::jsonb WHERE id=$9 RETURNING id,username,name,email,role,password,tabs,companies,approval_roles',
          [employee.username, employee.name, email, role, password, JSON.stringify(tabs), JSON.stringify(companies), JSON.stringify(approvalRoles), existing.rows[0].id],
        );
      } else {
        result = await model.pool.query(
          'INSERT INTO users(username,name,email,role,password,tabs,companies,approval_roles) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb) RETURNING id,username,name,email,role,password,tabs,companies,approval_roles',
          [employee.username, employee.name, email, role, password, JSON.stringify(tabs), JSON.stringify(companies), JSON.stringify(approvalRoles)],
        );
      }
      synced.push({ ...model.safeUser(result.rows[0]), employee });
    }
    res.json({ ok: true, total: employees.length, synced: synced.length, users: synced });
  } catch (e) {
    const status = e.code === 'SQL_SYNC_NOT_CONFIGURED' ? 503 : 500;
    res.status(status).json({ ok: false, error: e.code || 'SQL_SYNC_FAILED', message: e.message });
  }
}

async function deleteUser(req, res) {
  try {
    await model.pool.query('DELETE FROM users WHERE id=$1', [parseInt(req.params.id, 10)]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function previewSyncUsers(req, res) {
  try {
    const actor = await currentSessionUser(req);
    if (!actor || !actor.full) return res.status(403).json({ error: 'ADMIN_REQUIRED' });
    const employees = await sqlServerSync.fetchEmployees({
      company: req.query.company,
      department: req.query.department,
      position: req.query.position,
      status: req.query.status,
      empNo: req.query.emp_no,
      empNm: req.query.emp_nm,
    });
    const existing = employees.length
      ? await model.pool.query('SELECT username FROM users WHERE lower(username)=ANY($1::text[])', [employees.map((row) => row.username.toLowerCase())])
      : { rows: [] };
    const existingUsernames = new Set(existing.rows.map((row) => String(row.username || '').toLowerCase()));
    const available = employees.filter((row) => !existingUsernames.has(row.username.toLowerCase()));
    res.json({ ok: true, total: available.length, users: available });
  } catch (e) {
    const status = e.code === 'SQL_SYNC_NOT_CONFIGURED' ? 503 : 500;
    res.status(status).json({ ok: false, error: e.code || 'SQL_SYNC_FAILED', message: e.message });
  }
}

async function syncFilterOptions(req, res) {
  try {
    const actor = await currentSessionUser(req);
    if (!actor || !actor.full) return res.status(403).json({ error: 'ADMIN_REQUIRED' });
    res.json({ ok: true, ...(await sqlServerSync.fetchFilterOptions()) });
  } catch (e) {
    const status = e.code === 'SQL_SYNC_NOT_CONFIGURED' ? 503 : 500;
    res.status(status).json({ ok: false, error: e.code || 'SQL_SYNC_FAILED', message: e.message });
  }
}

async function testTelegram(req, res) {
  if (!telegram.isTelegramEnabled()) {
    return res.status(400).json({ ok: false, enabled: false, error: 'TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set' });
  }
  await telegram.notifyTelegram('✅ <b>Task Tracker</b> — Telegram notifications connected.');
  res.json({ ok: true, enabled: true });
}

module.exports = {
  addApprovalImages,
  addIssueImages,
  approveApproval,
  changeOwnPassword,
  createApproval,
  deleteApproval,
  deleteApprovalImage,
  createIssue,
  createTab,
  createUser,
  deleteIssue,
  deleteIssueImage,
  deleteTab,
  deleteUser,
  syncUsers,
  previewSyncUsers,
  syncFilterOptions,
  exportDashboard,
  getCredentials,
  getData,
  getIssues,
  getTaskHistory,
  getSession,
  health,
  importIssues,
  listApprovals,
  listUsers,
  login,
  logout,
  markApprovalCrc,
  rejectApproval,
  renameTab,
  testTelegram,
  updateIssue,
  updateApproval,
  updateOptions,
  updatePassword,
  updateUser,
};
