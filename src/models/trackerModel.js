const fs = require('fs');
const { pool } = require('../config/database');
const { DATA_FILE } = require('../config/paths');
const { tabKey, tabNameFromKey, tabCompanyFromKey, renameTabInUserPerms } = require('../../tab-management');

const TABS_DEFAULT = ['Supply Chain', 'Store', 'DC (WMS)', 'Accounting', 'Other'];

function defaultTabPerms(tabs) {
  const p = {};
  tabs.forEach((t) => { p[t] = { read: true, create: true, write: true, delete: true }; });
  return p;
}

function viewerTabPerms(tabs) {
  const p = {};
  tabs.forEach((t) => { p[t] = { read: true, create: false, write: false, delete: false }; });
  return p;
}

const DEFAULT = {
  tabs: TABS_DEFAULT,
  options: {
    parts: {
      'Supply Chain': ['PR PO', 'SALE ORDER', 'GRN', 'TRANSFER DC', 'ALL', 'DATA'],
      Store: ['POS', 'INVENTORY', 'CASH', 'ALL'],
      'DC (WMS)': ['WAVE ORDER', 'ASSIGN PICK', 'PICKING', 'PACK', 'SHIP', 'DELIVERY'],
      Accounting: ['AP', 'AR', 'GL', 'COSTING', 'ALL'],
    },
    priorities: ['Urgent', 'Normal', 'Low'],
    statuses: ['PENDING', 'IN PROGRESS', 'DONE', 'CANCELLED'],
    statusProgress: { PENDING: 0, 'IN PROGRESS': 50, DONE: 100, CANCELLED: 0 },
    categories: ['Change Request', 'Staging Issue', 'Production Issue'],
    companies: ['LOD'],
  },
  users: [
    { id: 1, name: 'Admin', email: 'admin@cr.local', role: 'admin', tabs: defaultTabPerms(TABS_DEFAULT), companies: ['LOD'] },
    { id: 2, name: 'Viewer', email: 'viewer@cr.local', role: 'viewer', tabs: viewerTabPerms(TABS_DEFAULT), companies: ['LOD'] },
  ],
  issues: { 'Supply Chain': [], Store: [], 'DC (WMS)': [], Accounting: [], Other: [] },
  adminCreds: { username: 'admin', password: '123' },
};

const FIELD_MAP = {
  company: 'company',
  part: 'part',
  priority: 'priority',
  status: 'status',
  issueEN: 'issue_en',
  issueTH: 'issue_th',
  issueLA: 'issue_la',
  progress: 'progress',
  start: 'start_date',
  end: 'end_date',
  doneDate: 'done_date',
  testDate: 'test_date',
  category: 'category',
  requester: 'requester',
  devBy: 'dev_by',
  fixedBy: 'fixed_by',
  remark: 'remark',
  link: 'link',
  images: 'images',
};

function rowToApi(r) {
  return {
    id: r.id,
    part: r.part,
    priority: r.priority,
    status: r.status,
    company: r.company || '',
    issueEN: r.issue_en,
    issueTH: r.issue_th,
    issueLA: r.issue_la,
    progress: Number.isFinite(Number(r.progress)) ? Number(r.progress) : 0,
    start: r.start_date,
    end: r.end_date,
    doneDate: r.done_date,
    testDate: r.test_date,
    category: r.category,
    requester: r.requester,
    devBy: r.dev_by,
    fixedBy: r.fixed_by,
    remark: r.remark,
    link: r.link || '',
    images: r.images || [],
    approvalLocked: !!r.approval_locked,
  };
}

function safeUser(u) {
  const { password, ...rest } = u;
  return { ...rest, username: u.username || u.name || '', companies: u.companies || [], approvalRoles: u.approval_roles || u.approvalRoles || {}, hasPassword: !!password };
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL
);
CREATE TABLE IF NOT EXISTS tabs (
  name TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  position INT NOT NULL DEFAULT 0,
  parts JSONB NOT NULL DEFAULT '[]',
  UNIQUE(company, name)
);
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT,
  name TEXT NOT NULL,
  email TEXT,
  role TEXT DEFAULT 'viewer',
  password TEXT DEFAULT '',
  tabs JSONB NOT NULL DEFAULT '{}',
  companies JSONB NOT NULL DEFAULT '[]',
  approval_roles JSONB NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS approval_requests (
  id SERIAL PRIMARY KEY,
  company TEXT NOT NULL DEFAULT '',
  tab TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Submit',
  submit_date TEXT DEFAULT '',
  crc_date TEXT DEFAULT '',
  approves_date TEXT DEFAULT '',
  crc_by TEXT DEFAULT '',
  approves_by TEXT DEFAULT '',
  reject_reason TEXT DEFAULT '',
  rejected_by TEXT DEFAULT '',
  rejected_date TEXT DEFAULT '',
  issue JSONB NOT NULL DEFAULT '{}',
  tracker_issue_id INT,
  created_by TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS issues (
  pk BIGSERIAL PRIMARY KEY,
  tab TEXT NOT NULL,
  id INT NOT NULL,
  company TEXT DEFAULT '',
  part TEXT DEFAULT '', priority TEXT DEFAULT '', status TEXT DEFAULT '',
  issue_en TEXT DEFAULT '', issue_th TEXT DEFAULT '', issue_la TEXT DEFAULT '',
  progress INT NOT NULL DEFAULT 0,
  start_date TEXT DEFAULT '', end_date TEXT DEFAULT '', done_date TEXT DEFAULT '', test_date TEXT DEFAULT '',
  category TEXT DEFAULT '', requester TEXT DEFAULT '',
  dev_by TEXT DEFAULT '', fixed_by TEXT DEFAULT '', remark TEXT DEFAULT '', link TEXT DEFAULT '',
  images JSONB NOT NULL DEFAULT '[]',
  approval_locked BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE(tab, id)
);
CREATE INDEX IF NOT EXISTS idx_issues_tab ON issues(tab);
CREATE TABLE IF NOT EXISTS task_history (
  id BIGSERIAL PRIMARY KEY,
  task_id INT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  tab TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  changed_fields JSONB NOT NULL DEFAULT '[]',
  old_value JSONB NOT NULL DEFAULT '{}',
  new_value JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_task_history_task ON task_history(company, tab, task_id, created_at DESC);
`;

async function metaGet(key, def) {
  const r = await pool.query('SELECT value FROM app_meta WHERE key=$1', [key]);
  return r.rows.length ? r.rows[0].value : def;
}

async function metaSet(key, value) {
  await pool.query(
    'INSERT INTO app_meta(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value',
    [key, JSON.stringify(value)],
  );
}

async function importDocument(d) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const companies = (d.options && d.options.companies) || DEFAULT.options.companies;
    const defaultCompany = companies[0] || '';

    await client.query("INSERT INTO app_meta(key,value) VALUES('adminCreds',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(d.adminCreds || DEFAULT.adminCreds)]);
    await client.query("INSERT INTO app_meta(key,value) VALUES('priorities',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify((d.options && d.options.priorities) || DEFAULT.options.priorities)]);
    await client.query("INSERT INTO app_meta(key,value) VALUES('statuses',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify((d.options && d.options.statuses) || DEFAULT.options.statuses)]);
    await client.query("INSERT INTO app_meta(key,value) VALUES('statusProgress',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify((d.options && d.options.statusProgress) || DEFAULT.options.statusProgress)]);
    await client.query("INSERT INTO app_meta(key,value) VALUES('companies',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(companies)]);

    const tabList = d.tabs || DEFAULT.tabs;
    for (let i = 0; i < tabList.length; i++) {
      const t = tabList[i];
      const parts = (d.options && d.options.parts && d.options.parts[t]) || [];
      await client.query('INSERT INTO tabs(name,company,position,parts) VALUES($1,$2,$3,$4) ON CONFLICT(company,name) DO NOTHING', [t, defaultCompany, i, JSON.stringify(parts)]);
    }

    for (const u of (d.users || [])) {
      const originalTabs = u.tabs || {};
      const scopedTabs = {};
      for (const [name, perms] of Object.entries(originalTabs)) scopedTabs[tabKey(defaultCompany, name)] = perms;
      await client.query(
        'INSERT INTO users(id,name,email,role,password,tabs,companies) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO NOTHING',
        [u.id, u.name, u.email || '', u.role || 'viewer', u.password || '', JSON.stringify(scopedTabs), JSON.stringify(u.companies || companies)],
      );
    }
    await client.query("SELECT setval('users_id_seq', GREATEST((SELECT COALESCE(MAX(id),1) FROM users),1))");

    const cols = ['company', 'part', 'priority', 'status', 'issue_en', 'issue_th', 'issue_la', 'progress', 'start_date', 'end_date', 'done_date', 'test_date', 'category', 'requester', 'dev_by', 'fixed_by', 'remark'];
    for (const t of Object.keys(d.issues || {})) {
      for (const r of (d.issues[t] || [])) {
        const company = r.company || defaultCompany;
        const vals = [
          t,
          r.id,
          company,
          r.part || '',
          r.priority || '',
          r.status || '',
          r.issueEN || '',
          r.issueTH || '',
          r.issueLA || '',
          normalizeProgress(r.progress, r.status),
          r.start || '',
          r.end || '',
          r.doneDate || '',
          r.testDate || '',
          r.category || '',
          r.requester || '',
          r.devBy || '',
          r.fixedBy || '',
          r.remark || '',
          JSON.stringify(r.images || []),
        ];
        const ph = vals.map((_, i) => `$${i + 1}`).join(',');
        await client.query(`INSERT INTO issues(tab,id,${cols.join(',')},images) VALUES(${ph}) ON CONFLICT(tab,id) DO NOTHING`, vals);
      }
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

async function initDb() {
  for (let i = 0; i < 30; i++) {
    try {
      await pool.query('SELECT 1');
      break;
    } catch (e) {
      if (i === 29) throw e;
      console.log('waiting for postgres...');
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  await pool.query(SCHEMA);
  if (!(await metaGet('companies', null))) await metaSet('companies', DEFAULT.options.companies);
  const companies = await metaGet('companies', DEFAULT.options.companies);
  const defaultCompany = companies[0] || '';

  await pool.query("ALTER TABLE tabs ADD COLUMN IF NOT EXISTS company TEXT NOT NULL DEFAULT ''");
  await pool.query("UPDATE tabs SET company=$1 WHERE COALESCE(company,'')=''", [defaultCompany]);
  await pool.query('ALTER TABLE tabs DROP CONSTRAINT IF EXISTS tabs_pkey');
  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'tabs_company_name_key'
      ) THEN
        ALTER TABLE tabs ADD CONSTRAINT tabs_company_name_key UNIQUE(company, name);
      END IF;
    END $$;
  `);
  await pool.query("ALTER TABLE issues ADD COLUMN IF NOT EXISTS test_date TEXT DEFAULT ''");
  await pool.query("ALTER TABLE issues ADD COLUMN IF NOT EXISTS link TEXT DEFAULT ''");
  await pool.query('ALTER TABLE issues ADD COLUMN IF NOT EXISTS progress INT NOT NULL DEFAULT 0');
  await pool.query("ALTER TABLE issues ADD COLUMN IF NOT EXISTS category TEXT DEFAULT ''");
  await pool.query("ALTER TABLE issues ADD COLUMN IF NOT EXISTS requester TEXT DEFAULT ''");
  await pool.query("ALTER TABLE issues ADD COLUMN IF NOT EXISTS company TEXT DEFAULT ''");
  await pool.query('CREATE INDEX IF NOT EXISTS idx_issues_company_tab ON issues(company, tab)');
  await pool.query("ALTER TABLE issues ADD COLUMN IF NOT EXISTS approval_locked BOOLEAN NOT NULL DEFAULT FALSE");
  await pool.query('ALTER TABLE issues DROP CONSTRAINT IF EXISTS issues_tab_id_key');
  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'issues_company_tab_id_key'
      ) THEN
        ALTER TABLE issues ADD CONSTRAINT issues_company_tab_id_key UNIQUE(company, tab, id);
      END IF;
    END $$;
  `);
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS companies JSONB NOT NULL DEFAULT '[]'");
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_roles JSONB NOT NULL DEFAULT '{}'");
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS username TEXT");
  await pool.query("UPDATE users SET username=name WHERE COALESCE(username,'')=''");
  await pool.query('CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users (lower(username)) WHERE username IS NOT NULL AND username <> \'\'');
  await pool.query("ALTER TABLE approval_requests ADD COLUMN IF NOT EXISTS crc_by TEXT DEFAULT ''");
  await pool.query("ALTER TABLE approval_requests ADD COLUMN IF NOT EXISTS approves_by TEXT DEFAULT ''");
  await pool.query("ALTER TABLE approval_requests ADD COLUMN IF NOT EXISTS reject_reason TEXT DEFAULT ''");
  await pool.query("ALTER TABLE approval_requests ADD COLUMN IF NOT EXISTS rejected_by TEXT DEFAULT ''");
  await pool.query("ALTER TABLE approval_requests ADD COLUMN IF NOT EXISTS rejected_date TEXT DEFAULT ''");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS approval_requests (
      id SERIAL PRIMARY KEY,
      company TEXT NOT NULL DEFAULT '',
      tab TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Submit',
      submit_date TEXT DEFAULT '',
      crc_date TEXT DEFAULT '',
      approves_date TEXT DEFAULT '',
      crc_by TEXT DEFAULT '',
      approves_by TEXT DEFAULT '',
      reject_reason TEXT DEFAULT '',
      rejected_by TEXT DEFAULT '',
      rejected_date TEXT DEFAULT '',
      issue JSONB NOT NULL DEFAULT '{}',
      tracker_issue_id INT,
      created_by TEXT DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM tabs');
  if (rows[0].n === 0) {
    if (fs.existsSync(DATA_FILE)) {
      console.log('Empty DB -> migrating from data.json ...');
      await importDocument(JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')));
      console.log('Migration complete.');
    } else {
      console.log('Empty DB -> seeding defaults ...');
      await importDocument(DEFAULT);
    }
  }

  if (!(await metaGet('adminCreds', null))) await metaSet('adminCreds', DEFAULT.adminCreds);
  if (!(await metaGet('categories', null))) await metaSet('categories', DEFAULT.options.categories);
  if (!(await metaGet('statusProgress', null))) await metaSet('statusProgress', DEFAULT.options.statusProgress);
  await pool.query("UPDATE users SET companies=$1::jsonb WHERE companies='[]'::jsonb", [JSON.stringify(companies)]);
  if (companies.length) await pool.query("UPDATE issues SET company=$1 WHERE COALESCE(company,'')=''", [defaultCompany]);

  const users = (await pool.query('SELECT id,tabs FROM users')).rows;
  for (const u of users) {
    const tabs = u.tabs || {};
    const entries = Object.entries(tabs);
    if (entries.some(([key]) => !String(key).includes('::'))) {
      const scoped = {};
      for (const [key, value] of entries) scoped[String(key).includes('::') ? key : tabKey(defaultCompany, key)] = value;
      await pool.query('UPDATE users SET tabs=$1::jsonb WHERE id=$2', [JSON.stringify(scoped), u.id]);
    }
  }
}

async function recordTaskHistory({ taskId, company = '', tab = '', action, user = '', changedFields = [], oldValue = {}, newValue = {}, client = pool }) {
  await client.query(
    `INSERT INTO task_history(task_id,company,tab,action,user_name,changed_fields,old_value,new_value)
     VALUES($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb)`,
    [taskId, company, tab, action, user, JSON.stringify(changedFields), JSON.stringify(oldValue), JSON.stringify(newValue)],
  );
}

async function getTaskHistory(company, tab, taskId) {
  const r = await pool.query(
    `SELECT id,task_id AS "taskId",company,tab,action,user_name AS "user",changed_fields AS "changedFields",
            old_value AS "oldValue",new_value AS "newValue",created_at AS "timestamp"
     FROM task_history WHERE company=$1 AND tab=$2 AND task_id=$3 ORDER BY created_at DESC,id DESC`,
    [company, tab, taskId],
  );
  return r.rows;
}

function normalizeProgress(value, status = '') {
  if (['DONE', 'COMPLETE', 'COMPLETED'].includes(String(status || '').toUpperCase())) return 100;
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(99, n));
}

function statusDefaultProgress(status, statusProgress = DEFAULT.options.statusProgress) {
  const key = String(status || '').trim();
  const configured = statusProgress && Object.prototype.hasOwnProperty.call(statusProgress, key)
    ? statusProgress[key]
    : 0;
  return normalizeProgress(configured, key);
}

function parseTabParam(value) {
  const key = String(value || '');
  return { key, company: tabCompanyFromKey(key), name: tabNameFromKey(key) };
}

async function getTabs() {
  const r = await pool.query('SELECT company,name FROM tabs ORDER BY company, position, name');
  return r.rows.map((x) => tabKey(x.company, x.name));
}

async function nextIssueId(company, tab) {
  const r = await pool.query('SELECT COALESCE(MAX(id),0)+1 AS n FROM issues WHERE company=$1 AND tab=$2', [company, tab]);
  return r.rows[0].n;
}

async function getAggregateData() {
  const tabsRows = (await pool.query('SELECT company, name, parts FROM tabs ORDER BY company, position, name')).rows;
  const tabs = tabsRows.map((t) => tabKey(t.company, t.name));
  const tabMeta = {};
  const parts = {};
  tabsRows.forEach((t) => {
    const key = tabKey(t.company, t.name);
    tabMeta[key] = { company: t.company || '', name: t.name };
    parts[key] = t.parts || [];
  });

  const priorities = await metaGet('priorities', DEFAULT.options.priorities);
  const statuses = await metaGet('statuses', DEFAULT.options.statuses);
  const statusProgress = await metaGet('statusProgress', DEFAULT.options.statusProgress);
  const categories = await metaGet('categories', DEFAULT.options.categories);
  const companies = await metaGet('companies', DEFAULT.options.companies);

  const issues = {};
  tabs.forEach((t) => { issues[t] = []; });
  const irows = (await pool.query('SELECT * FROM issues ORDER BY company, tab, id')).rows;
  irows.forEach((r) => {
    const key = tabKey(r.company || '', r.tab);
    if (!issues[key]) issues[key] = [];
    issues[key].push(rowToApi(r));
  });

  const users = (await pool.query('SELECT id,name,email,role,password,tabs,companies,approval_roles FROM users ORDER BY id')).rows.map(safeUser);
  return { tabs, tabMeta, options: { parts, priorities, statuses, statusProgress, categories, companies }, issues, users };
}

module.exports = {
  DEFAULT,
  FIELD_MAP,
  pool,
  getAggregateData,
  getTabs,
  initDb,
  metaGet,
  metaSet,
  recordTaskHistory,
  getTaskHistory,
  nextIssueId,
  normalizeProgress,
  statusDefaultProgress,
  parseTabParam,
  renameTabInUserPerms,
  rowToApi,
  safeUser,
};
