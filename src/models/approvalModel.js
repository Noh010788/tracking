const { pool } = require('../config/database');
const { tabNameFromKey, tabCompanyFromKey } = require('../../tab-management');
const {
  APPROVAL_STATUSES,
  buildApprovalRecord,
  buildRejectedTrackerIssueUpdate,
  buildTrackerIssuePayload,
  nextApprovalUpdate,
  normalizeIssue,
} = require('../services/approvalWorkflow');

function approvalRowToApi(row) {
  const issue = row.issue || {};
  return {
    id: row.id,
    company: row.company || issue.company || '',
    tab: row.tab || '',
    status: row.status,
    submitDate: row.submit_date || '',
    crcDate: row.crc_date || '',
    approvesDate: row.approves_date || '',
    crcBy: row.crc_by || '',
    approvesBy: row.approves_by || '',
    rejectReason: row.reject_reason || '',
    rejectedBy: row.rejected_by || '',
    rejectedDate: row.rejected_date || '',
    trackerIssueId: row.tracker_issue_id || null,
    createdBy: row.created_by || '',
    issue,
  };
}

function parseApprovalTab(tabKey) {
  const key = String(tabKey || '');
  return {
    company: tabCompanyFromKey(key),
    tab: tabNameFromKey(key),
  };
}

async function listApprovals({ companies = [], isAdmin = false } = {}) {
  const params = [];
  let where = '';
  if (!isAdmin) {
    if (!companies.length) return [];
    params.push(companies);
    where = 'WHERE company = ANY($1)';
  }
  const rows = (await pool.query(
    `SELECT * FROM approval_requests ${where} ORDER BY id DESC`,
    params,
  )).rows;
  return rows.map(approvalRowToApi);
}

async function createApproval({ tabKey, issue, actor = '' }) {
  const parsed = parseApprovalTab(tabKey);
  const record = buildApprovalRecord({ ...issue, company: parsed.company }, new Date().toISOString().slice(0, 10));
  const r = await pool.query(
    `INSERT INTO approval_requests(company, tab, status, submit_date, crc_date, approves_date, crc_by, approves_by, issue, created_by)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [parsed.company, parsed.tab, record.status, record.submitDate, record.crcDate, record.approvesDate, record.crcBy, record.approvesBy, JSON.stringify(record.issue), actor],
  );
  return approvalRowToApi(r.rows[0]);
}

async function markCrc(id, actor = '') {
  const current = await getApproval(id);
  if (!current) return null;
  const updated = nextApprovalUpdate(current, APPROVAL_STATUSES.CRC, new Date().toISOString().slice(0, 10), actor);
  const r = await pool.query(
    `UPDATE approval_requests SET status=$1, crc_date=$2, crc_by=$3, updated_at=NOW() WHERE id=$4 RETURNING *`,
    [updated.status, updated.crcDate, updated.crcBy, id],
  );
  return approvalRowToApi(r.rows[0]);
}

async function approveAndCreateIssue(id, actor = '') {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const approvalResult = await client.query('SELECT * FROM approval_requests WHERE id=$1 FOR UPDATE', [id]);
    if (!approvalResult.rows.length) {
      await client.query('ROLLBACK');
      return null;
    }

    const approval = approvalRowToApi(approvalResult.rows[0]);
    if (approval.trackerIssueId) {
      await client.query('COMMIT');
      return approval;
    }
    if (approval.status !== APPROVAL_STATUSES.CRC) {
      throw new Error('Approval must be CRC before Approves');
    }

    const payload = buildTrackerIssuePayload(approval);
    const tab = approval.tab;
    const nextId = (await client.query(
      'SELECT COALESCE(MAX(id),0)+1 AS n FROM issues WHERE company=$1 AND tab=$2',
      [approval.company, tab],
    )).rows[0].n;
    const cols = ['tab', 'id', 'company', 'part', 'priority', 'status', 'issue_en', 'issue_th', 'issue_la', 'progress', 'start_date', 'end_date', 'done_date', 'test_date', 'category', 'requester', 'dev_by', 'fixed_by', 'remark', 'images'];
    const vals = [
      tab,
      nextId,
      approval.company,
      payload.part || '',
      payload.priority || '',
      payload.status || 'PENDING',
      payload.issueEN || '',
      payload.issueTH || '',
      payload.issueLA || '',
      payload.progress || 0,
      payload.start || '',
      payload.end || '',
      payload.doneDate || '',
      payload.testDate || '',
      payload.category || '',
      payload.requester || '',
      payload.devBy || '',
      payload.fixedBy || '',
      payload.remark || '',
      JSON.stringify(payload.images || []),
    ];
    const placeholders = vals.map((_, i) => `$${i + 1}`).join(',');
    await client.query(`INSERT INTO issues(${cols.join(',')}) VALUES(${placeholders})`, vals);

    const updated = nextApprovalUpdate(approval, APPROVAL_STATUSES.APPROVES, new Date().toISOString().slice(0, 10), actor);
    const r = await client.query(
      `UPDATE approval_requests
       SET status=$1, approves_date=$2, approves_by=$3, tracker_issue_id=$4, updated_at=NOW()
       WHERE id=$5 RETURNING *`,
      [updated.status, updated.approvesDate, updated.approvesBy, nextId, id],
    );
    await client.query('COMMIT');
    return approvalRowToApi(r.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

async function updateApprovalIssue(id, issue) {
  const current = await getApproval(id);
  if (!current) return null;
  const updatedIssue = normalizeIssue({ ...(current.issue || {}), ...(issue || {}) });
  const r = await pool.query(
    'UPDATE approval_requests SET issue=$1::jsonb, updated_at=NOW() WHERE id=$2 RETURNING *',
    [JSON.stringify(updatedIssue), id],
  );

  const updated = approvalRowToApi(r.rows[0]);
  if (updated.trackerIssueId) {
    await pool.query(
      `UPDATE issues
       SET part=$1, priority=$2, status=$3, issue_en=$4, issue_th=$5, issue_la=$6,
           progress=$7, start_date=$8, end_date=$9, done_date=$10, test_date=$11, category=$12,
           requester=$13, dev_by=$14, fixed_by=$15, remark=$16
       WHERE company=$17 AND tab=$18 AND id=$19`,
      [
        updatedIssue.part || '',
        updatedIssue.priority || '',
        updatedIssue.status || '',
        updatedIssue.issueEN || '',
        updatedIssue.issueTH || '',
        updatedIssue.issueLA || '',
        updatedIssue.progress || 0,
        updatedIssue.start || '',
        updatedIssue.end || '',
        updatedIssue.doneDate || '',
        updatedIssue.testDate || '',
        updatedIssue.category || '',
        updatedIssue.requester || '',
        updatedIssue.devBy || '',
        updatedIssue.fixedBy || '',
        updatedIssue.remark || '',
        updated.company,
        updated.tab,
        updated.trackerIssueId,
      ],
    );
  }
  return updated;
}

async function updateApprovalImages(id, images) {
  const current = await getApproval(id);
  if (!current) return null;
  const updatedIssue = normalizeIssue({ ...(current.issue || {}), images });
  const r = await pool.query(
    'UPDATE approval_requests SET issue=$1::jsonb, updated_at=NOW() WHERE id=$2 RETURNING *',
    [JSON.stringify(updatedIssue), id],
  );

  const updated = approvalRowToApi(r.rows[0]);
  if (updated.trackerIssueId) {
    await pool.query(
      'UPDATE issues SET images=$1::jsonb WHERE company=$2 AND tab=$3 AND id=$4',
      [JSON.stringify(updatedIssue.images || []), updated.company, updated.tab, updated.trackerIssueId],
    );
  }
  return updated;
}

async function deleteApproval(id) {
  const r = await pool.query('DELETE FROM approval_requests WHERE id=$1 RETURNING *', [id]);
  return r.rows.length ? approvalRowToApi(r.rows[0]) : null;
}

async function rejectApproval(id, { reason = '', actor = '' } = {}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const currentResult = await client.query('SELECT * FROM approval_requests WHERE id=$1 FOR UPDATE', [id]);
    if (!currentResult.rows.length) {
      await client.query('ROLLBACK');
      return null;
    }
    const current = approvalRowToApi(currentResult.rows[0]);
    if (current.trackerIssueId) {
      const locked = buildRejectedTrackerIssueUpdate();
      await client.query(
        `UPDATE issues
         SET status=$1, approval_locked=$2
         WHERE company=$3 AND tab=$4 AND id=$5`,
        [locked.status, locked.approvalLocked, current.company, current.tab, current.trackerIssueId],
      );
    }
    const r = await client.query(
      `UPDATE approval_requests
       SET status=$1, reject_reason=$2, rejected_by=$3, rejected_date=$4, updated_at=NOW()
       WHERE id=$5 RETURNING *`,
      [APPROVAL_STATUSES.REJECTED, String(reason || '').trim(), String(actor || '').trim(), new Date().toISOString().slice(0, 10), id],
    );
    await client.query('COMMIT');
    return approvalRowToApi(r.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

async function getApproval(id) {
  const r = await pool.query('SELECT * FROM approval_requests WHERE id=$1', [id]);
  return r.rows.length ? approvalRowToApi(r.rows[0]) : null;
}

module.exports = {
  APPROVAL_STATUSES,
  approvalRowToApi,
  approveAndCreateIssue,
  createApproval,
  deleteApproval,
  getApproval,
  listApprovals,
  markCrc,
  normalizeIssue,
  rejectApproval,
  updateApprovalIssue,
  updateApprovalImages,
};
