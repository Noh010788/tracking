const express = require('express');
const multer  = require('multer');
const XLSX    = require('xlsx');
const cors    = require('cors');
const fs      = require('fs');
const path    = require('path');
const { Pool } = require('pg');
const { createDashboardWorkbookBuffer } = require('./export-dashboard');
const { tabKey, tabNameFromKey, tabCompanyFromKey, renameTabInUserPerms } = require('./tab-management');
const {
  COOKIE_NAME,
  createSessionToken,
  verifySessionToken,
  parseCookies,
  sessionCookie,
  clearSessionCookie,
} = require('./auth-session');

const app      = express();
const PORT     = process.env.PORT || 3005;
const DATA_FILE= path.join(__dirname, 'data.json');   // legacy — used once for migration
const UPLOADS  = path.join(__dirname, 'uploads');
const SESSION_SECRET = process.env.SESSION_SECRET || process.env.TELEGRAM_BOT_TOKEN || 'issue-tracker-session-secret';
const SESSION_TTL_SECONDS = parseInt(process.env.SESSION_TTL_SECONDS || `${60 * 60 * 12}`, 10) || 60 * 60 * 12;
if (!fs.existsSync(UPLOADS)) fs.mkdirSync(UPLOADS, { recursive: true });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://issuetracker:issuetracker_pw@db:5432/issue_tracker'
});

app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOADS));

const xlsUpload = multer({ storage: multer.memoryStorage() });
const imgStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS),
  filename:    (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `img_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`);
  }
});
const imgUpload = multer({
  storage: imgStorage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    /image\/(jpeg|jpg|png|gif|webp)|video\/(mp4|webm|ogg|quicktime|x-msvideo)/.test(file.mimetype) ? cb(null,true) : cb(new Error('Images and videos only'));
  }
});

// ── Default data (only used if DB empty and no data.json to migrate) ────────────
const TABS_DEFAULT = ['Supply Chain','Store','DC (WMS)','Accounting','Other'];
function defaultTabPerms(tabs){ const p={}; tabs.forEach(t=>{p[t]={read:true,create:true,write:true,delete:true};}); return p; }
function viewerTabPerms(tabs){ const p={}; tabs.forEach(t=>{p[t]={read:true,create:false,write:false,delete:false};}); return p; }

const DEFAULT = {
  tabs: TABS_DEFAULT,
  options: {
    parts: {
      'Supply Chain': ['PR PO','SALE ORDER','GRN','TRANSFER DC','ALL','DATA'],
      'Store':        ['POS','INVENTORY','CASH','ALL'],
      'DC (WMS)':     ['WAVE ORDER','ASSIGN PICK','PICKING','PACK','SHIP','DELIVERY'],
      'Accounting':   ['AP','AR','GL','COSTING','ALL']
    },
    priorities: ['Urgent','Normal','Low'],
    statuses:   ['PENDING','IN PROGRESS','DONE','CANCELLED'],
    categories: ['Change Request','Staging Issue','Production Issue'],
    companies: ['LOD']
  },
  users: [
    { id:1, name:'Admin', email:'admin@cr.local', role:'admin', tabs: defaultTabPerms(TABS_DEFAULT), companies: ['LOD'] },
    { id:2, name:'Viewer', email:'viewer@cr.local', role:'viewer', tabs: viewerTabPerms(TABS_DEFAULT), companies: ['LOD'] }
  ],
  issues: { 'Supply Chain':[],'Store':[],'DC (WMS)':[],'Accounting':[],'Other':[] },
  adminCreds: { username:'admin', password:'123' }
};

// ── Issue field mapping (API camelCase ↔ DB snake_case) ─────────────────────────
const FIELD_MAP = {
  company:'company', part:'part', priority:'priority', status:'status',
  issueEN:'issue_en', issueTH:'issue_th', issueLA:'issue_la',
  start:'start_date', end:'end_date', doneDate:'done_date', testDate:'test_date',
  category:'category', requester:'requester',
  devBy:'dev_by', fixedBy:'fixed_by', remark:'remark', images:'images'
};
function rowToApi(r){
  return {
    id:r.id, part:r.part, priority:r.priority, status:r.status,
    company:r.company || '',
    issueEN:r.issue_en, issueTH:r.issue_th, issueLA:r.issue_la,
    start:r.start_date, end:r.end_date, doneDate:r.done_date, testDate:r.test_date,
    category:r.category, requester:r.requester,
    devBy:r.dev_by, fixedBy:r.fixed_by, remark:r.remark,
    images:r.images||[]
  };
}
function safeUser(u){ const {password,...rest}=u; return {...rest, companies:u.companies||[], hasPassword: !!password}; }
function setLoginSession(res, user){
  const token=createSessionToken(user, SESSION_SECRET, SESSION_TTL_SECONDS);
  res.setHeader('Set-Cookie', sessionCookie(token, SESSION_TTL_SECONDS));
}
function clearLoginSession(res){
  res.setHeader('Set-Cookie', clearSessionCookie());
}
async function sessionUserFromRequest(req){
  const cookies=parseCookies(req.headers.cookie||'');
  const payload=verifySessionToken(cookies[COOKIE_NAME], SESSION_SECRET);
  if(!payload) return null;
  if(payload.full) return { ok:true, role:'admin', name:payload.name||'admin', tabs:null };
  if(!payload.id) return null;
  const r=await pool.query('SELECT id,name,email,role,password,tabs,companies FROM users WHERE id=$1',[payload.id]);
  if(!r.rows.length) return null;
  const u=safeUser(r.rows[0]);
  return { ok:true, id:u.id, role:u.role||'viewer', name:u.name, tabs:u.tabs||{}, companies:u.companies||[] };
}

// ── Telegram notifications ──────────────────────────────────────────────────────
const TG_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TG_CHAT  = process.env.TELEGRAM_CHAT_ID || '';
const TG_EDIT_DEBOUNCE_MS = (parseInt(process.env.TELEGRAM_EDIT_DEBOUNCE_SEC||'30',10)||30)*1000;
function tgEsc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function issueTitle(r){ return r.issue_en||r.issue_th||r.issue_la||'(no title)'; }
async function notifyTelegram(text){
  if(!TG_TOKEN||!TG_CHAT) return;
  try{
    const res=await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`,{
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({chat_id:TG_CHAT,text,parse_mode:'HTML',disable_web_page_preview:true})
    });
    if(!res.ok){ const t=await res.text().catch(()=>''); console.error('telegram HTTP',res.status,t.slice(0,180)); }
  }catch(e){ console.error('telegram notify failed:',e.message); }
}
// debounce rapid inline edits → one summary message per issue
const TG_LABELS={company:'Company',part:'Part',priority:'Priority',status:'Status',issueEN:'Issue(EN)',issueTH:'Issue(TH)',issueLA:'Issue(LA)',start:'Start',end:'End',doneDate:'Done',testDate:'Test',category:'Category',requester:'Requester',devBy:'Dev By',fixedBy:'Fixed By',remark:'Remark',images:'Media'};
const _editBuf=new Map();
function scheduleEditNotify(tab,id,title,changed,actor){
  const key=tab+'|'+id;
  let e=_editBuf.get(key);
  if(!e){ e={fields:new Set(),title,actor:'',timer:null}; _editBuf.set(key,e); }
  e.title=title; if(actor)e.actor=actor; changed.forEach(f=>e.fields.add(f));
  if(e.timer) clearTimeout(e.timer);
  e.timer=setTimeout(()=>{
    _editBuf.delete(key);
    const fields=[...e.fields]; if(!fields.length) return;
    notifyTelegram(`✏️ <b>Issue edited</b> #${id} · ${tgEsc(tab)}\n${tgEsc(String(e.title||'').slice(0,160))}\n<i>Changed:</i> ${tgEsc(fields.join(', '))}${e.actor?'\n<i>by:</i> '+tgEsc(e.actor):''}`);
  }, TG_EDIT_DEBOUNCE_MS);
}

// ── Schema ──────────────────────────────────────────────────────────────────────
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
  name TEXT NOT NULL,
  email TEXT,
  role TEXT DEFAULT 'viewer',
  password TEXT DEFAULT '',
  tabs JSONB NOT NULL DEFAULT '{}',
  companies JSONB NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS issues (
  pk BIGSERIAL PRIMARY KEY,
  tab TEXT NOT NULL,
  id INT NOT NULL,
  company TEXT DEFAULT '',
  part TEXT DEFAULT '', priority TEXT DEFAULT '', status TEXT DEFAULT '',
  issue_en TEXT DEFAULT '', issue_th TEXT DEFAULT '', issue_la TEXT DEFAULT '',
  start_date TEXT DEFAULT '', end_date TEXT DEFAULT '', done_date TEXT DEFAULT '', test_date TEXT DEFAULT '',
  category TEXT DEFAULT '', requester TEXT DEFAULT '',
  dev_by TEXT DEFAULT '', fixed_by TEXT DEFAULT '', remark TEXT DEFAULT '',
  images JSONB NOT NULL DEFAULT '[]',
  UNIQUE(tab, id)
);
CREATE INDEX IF NOT EXISTS idx_issues_tab ON issues(tab);
CREATE INDEX IF NOT EXISTS idx_issues_company_tab ON issues(company, tab);
`;

async function metaGet(key, def){
  const r = await pool.query('SELECT value FROM app_meta WHERE key=$1', [key]);
  return r.rows.length ? r.rows[0].value : def;
}
async function metaSet(key, value){
  await pool.query(
    'INSERT INTO app_meta(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value',
    [key, JSON.stringify(value)]
  );
}

// ── One-time import (migration from data.json, or seed defaults) ─────────────────
async function importDocument(d){
  const client = await pool.connect();
  try{
    await client.query('BEGIN');
    const companies=(d.options&&d.options.companies)||DEFAULT.options.companies;
    const defaultCompany=companies[0]||'';
    await client.query("INSERT INTO app_meta(key,value) VALUES('adminCreds',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[JSON.stringify(d.adminCreds||DEFAULT.adminCreds)]);
    await client.query("INSERT INTO app_meta(key,value) VALUES('priorities',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[JSON.stringify((d.options&&d.options.priorities)||DEFAULT.options.priorities)]);
    await client.query("INSERT INTO app_meta(key,value) VALUES('statuses',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[JSON.stringify((d.options&&d.options.statuses)||DEFAULT.options.statuses)]);
    await client.query("INSERT INTO app_meta(key,value) VALUES('companies',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[JSON.stringify(companies)]);

    const tabList = d.tabs || DEFAULT.tabs;
    for (let i=0;i<tabList.length;i++){
      const t=tabList[i];
      const parts=(d.options&&d.options.parts&&d.options.parts[t])||[];
      await client.query('INSERT INTO tabs(name,company,position,parts) VALUES($1,$2,$3,$4) ON CONFLICT(company,name) DO NOTHING',[t,defaultCompany,i,JSON.stringify(parts)]);
    }

    for (const u of (d.users||[])){
      const originalTabs=u.tabs||{};
      const scopedTabs={};
      for(const [name, perms] of Object.entries(originalTabs)) scopedTabs[tabKey(defaultCompany,name)]=perms;
      await client.query(
        'INSERT INTO users(id,name,email,role,password,tabs,companies) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO NOTHING',
        [u.id, u.name, u.email||'', u.role||'viewer', u.password||'', JSON.stringify(scopedTabs), JSON.stringify(u.companies||companies)]
      );
    }
    await client.query("SELECT setval('users_id_seq', GREATEST((SELECT COALESCE(MAX(id),1) FROM users),1))");

    const cols=['company','part','priority','status','issue_en','issue_th','issue_la','start_date','end_date','done_date','test_date','category','requester','dev_by','fixed_by','remark'];
    for (const t of Object.keys(d.issues||{})){
      for (const r of (d.issues[t]||[])){
        const company=r.company||defaultCompany;
        const vals=[t, r.id,
          company,
          r.part||'', r.priority||'', r.status||'',
          r.issueEN||'', r.issueTH||'', r.issueLA||'',
          r.start||'', r.end||'', r.doneDate||'', r.testDate||'', r.category||'', r.requester||'',
          r.devBy||'', r.fixedBy||'', r.remark||'',
          JSON.stringify(r.images||[])
        ];
        const ph=vals.map((_,i)=>'$'+(i+1)).join(',');
        await client.query(`INSERT INTO issues(tab,id,${cols.join(',')},images) VALUES(${ph}) ON CONFLICT(tab,id) DO NOTHING`, vals);
      }
    }
    await client.query('COMMIT');
  }catch(e){
    await client.query('ROLLBACK');
    throw e;
  }finally{
    client.release();
  }
}

async function initDb(){
  // wait for postgres to accept connections
  for (let i=0;i<30;i++){
    try{ await pool.query('SELECT 1'); break; }
    catch(e){ if(i===29) throw e; console.log('waiting for postgres...'); await new Promise(r=>setTimeout(r,2000)); }
  }
  await pool.query(SCHEMA);
  // additive migrations for pre-existing installs (idempotent)
  if (!(await metaGet('companies', null))) await metaSet('companies', DEFAULT.options.companies);
  const companies=await metaGet('companies', DEFAULT.options.companies);
  const defaultCompany=companies[0]||'';
  await pool.query("ALTER TABLE tabs ADD COLUMN IF NOT EXISTS company TEXT NOT NULL DEFAULT ''");
  await pool.query('UPDATE tabs SET company=$1 WHERE COALESCE(company,\'\')=\'\'',[defaultCompany]);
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
  await pool.query("ALTER TABLE issues ADD COLUMN IF NOT EXISTS category TEXT DEFAULT ''");
  await pool.query("ALTER TABLE issues ADD COLUMN IF NOT EXISTS requester TEXT DEFAULT ''");
  await pool.query("ALTER TABLE issues ADD COLUMN IF NOT EXISTS company TEXT DEFAULT ''");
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
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM tabs');
  if (rows[0].n === 0){
    if (fs.existsSync(DATA_FILE)){
      console.log('Empty DB → migrating from data.json ...');
      await importDocument(JSON.parse(fs.readFileSync(DATA_FILE,'utf8')));
      console.log('Migration complete.');
    }else{
      console.log('Empty DB → seeding defaults ...');
      await importDocument(DEFAULT);
    }
  }
  // ensure adminCreds + categories option exist
  if (!(await metaGet('adminCreds', null))) await metaSet('adminCreds', DEFAULT.adminCreds);
  if (!(await metaGet('categories', null))) await metaSet('categories', DEFAULT.options.categories);
  await pool.query("UPDATE users SET companies=$1::jsonb WHERE companies='[]'::jsonb",[JSON.stringify(companies)]);
  if (companies.length) await pool.query("UPDATE issues SET company=$1 WHERE COALESCE(company,'')=''",[defaultCompany]);
  const users=(await pool.query('SELECT id,tabs FROM users')).rows;
  for(const u of users){
    const tabs=u.tabs||{};
    const entries=Object.entries(tabs);
    if(entries.some(([key])=>!String(key).includes('::'))){
      const scoped={};
      for(const [key,value] of entries) scoped[String(key).includes('::')?key:tabKey(defaultCompany,key)]=value;
      await pool.query('UPDATE users SET tabs=$1::jsonb WHERE id=$2',[JSON.stringify(scoped),u.id]);
    }
  }
}

// ── Helpers ─────────────────────────────────────────────────────────────────────
function parseTabParam(value){
  const key=String(value||'');
  return { key, company: tabCompanyFromKey(key), name: tabNameFromKey(key) };
}
async function getTabs(){
  const r=await pool.query('SELECT company,name FROM tabs ORDER BY company, position, name');
  return r.rows.map(x=>tabKey(x.company,x.name));
}
async function nextIssueId(company, tab){
  const r=await pool.query('SELECT COALESCE(MAX(id),0)+1 AS n FROM issues WHERE company=$1 AND tab=$2',[company,tab]);
  return r.rows[0].n;
}

// ── Aggregate document (back-compat with old GET /api/data) ──────────────────────
async function getAggregateData(){
  const tabsRows=(await pool.query('SELECT company, name, parts FROM tabs ORDER BY company, position, name')).rows;
  const tabs=tabsRows.map(t=>tabKey(t.company,t.name));
  const tabMeta={};
  const parts={};
  tabsRows.forEach(t=>{
    const key=tabKey(t.company,t.name);
    tabMeta[key]={ company:t.company||'', name:t.name };
    parts[key]=t.parts||[];
  });
  const priorities=await metaGet('priorities', DEFAULT.options.priorities);
  const statuses=await metaGet('statuses', DEFAULT.options.statuses);
  const categories=await metaGet('categories', DEFAULT.options.categories);
  const companies=await metaGet('companies', DEFAULT.options.companies);

  const issues={}; tabs.forEach(t=>issues[t]=[]);
  const irows=(await pool.query('SELECT * FROM issues ORDER BY company, tab, id')).rows;
  irows.forEach(r=>{
    const key=tabKey(r.company||'',r.tab);
    if(!issues[key])issues[key]=[];
    issues[key].push(rowToApi(r));
  });

  const users=(await pool.query('SELECT id,name,email,role,password,tabs,companies FROM users ORDER BY id')).rows.map(safeUser);
  return { tabs, tabMeta, options:{ parts, priorities, statuses, categories, companies }, issues, users };
}

app.get('/api/health', async (req,res)=>{
  try{
    await pool.query('SELECT 1');
    res.json({ ok:true, db:true });
  }catch(e){
    res.status(503).json({ ok:false, db:false, error:e.message });
  }
});

app.get('/api/data', async (req,res)=>{
  try{
    res.json(await getAggregateData());
  }catch(e){ console.error(e); res.status(500).json({error:e.message}); }
});

app.get('/api/export/dashboard.xlsx', async (req,res)=>{
  try{
    const company=String(req.query.company||'').trim();
    const options=company?{allowedCompanies:[company]}:{};
    const buffer=await createDashboardWorkbookBuffer(await getAggregateData(),options);
    const stamp=new Date().toISOString().slice(0,10);
    const companyPart=company?`_${company.replace(/[^a-z0-9_-]+/gi,'-')}`:'';
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition',`attachment; filename="issue-tracker-dashboard${companyPart}_${stamp}.xlsx"`);
    res.send(buffer);
  }catch(e){ console.error(e); res.status(500).json({error:e.message}); }
});

// ── Options ─────────────────────────────────────────────────────────────────────
app.put('/api/options', async (req,res)=>{
  try{
    const { type, tab, values } = req.body;
    if (type==='parts' && tab){
      const parsed=parseTabParam(tab);
      await pool.query('UPDATE tabs SET parts=$1 WHERE company=$2 AND name=$3',[JSON.stringify(values||[]), parsed.company, parsed.name]);
    }
    else if (type==='priorities'){ await metaSet('priorities', values||[]); }
    else if (type==='statuses'){ await metaSet('statuses', values||[]); }
    else if (type==='categories'){ await metaSet('categories', values||[]); }
    else if (type==='companies'){ await metaSet('companies', values||[]); }
    res.json({ ok:true });
  }catch(e){ res.status(500).json({error:e.message}); }
});

// ── Tabs ────────────────────────────────────────────────────────────────────────
app.post('/api/tabs', async (req,res)=>{
  try{
    const { name } = req.body;
    const company=String(req.body.company||'').trim();
    if (!name||!company) return res.status(400).json({error:'Invalid'});
    const exists=await pool.query('SELECT 1 FROM tabs WHERE company=$1 AND name=$2',[company,name]);
    if (exists.rows.length) return res.status(400).json({error:'Invalid or duplicate'});
    const pos=(await pool.query('SELECT COALESCE(MAX(position),-1)+1 AS p FROM tabs WHERE company=$1',[company])).rows[0].p;
    const key=tabKey(company,name);
    await pool.query('INSERT INTO tabs(name,company,position,parts) VALUES($1,$2,$3,$4)',[name,company,pos,'[]']);
    // give every user a default permission entry for the new tab
    await pool.query(
      `UPDATE users SET tabs = tabs || $1::jsonb WHERE NOT (tabs ? $2)`,
      [JSON.stringify({[key]:{read:true,create:false,write:false,delete:false}}), key]
    );
    res.json({ ok:true, key, name, company });
  }catch(e){ res.status(500).json({error:e.message}); }
});

// ── Issues ──────────────────────────────────────────────────────────────────────
app.put('/api/tabs/:name', async (req,res)=>{
  const oldKey=decodeURIComponent(req.params.name);
  const oldTab=parseTabParam(oldKey);
  const newName=String((req.body&&req.body.name)||'').trim();
  if(!newName) return res.status(400).json({error:'Invalid'});
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const tab=await client.query('SELECT company,name,position,parts FROM tabs WHERE company=$1 AND name=$2',[oldTab.company,oldTab.name]);
    if(!tab.rows.length){ await client.query('ROLLBACK'); return res.status(404).json({error:'Not found'}); }
    const issueCount=(await client.query('SELECT COUNT(*)::int AS n FROM issues WHERE company=$1 AND tab=$2',[oldTab.company,oldTab.name])).rows[0].n;
    if(issueCount>0){ await client.query('ROLLBACK'); return res.status(409).json({error:'TAB_NOT_EMPTY',message:'ມີ issue ແລ້ວ ແກ້ໄຂ ຫລື ລົບບໍໄດ້ !'}); }
    const dup=await client.query('SELECT 1 FROM tabs WHERE company=$1 AND name=$2 AND name<>$3',[oldTab.company,newName,oldTab.name]);
    if(dup.rows.length){ await client.query('ROLLBACK'); return res.status(400).json({error:'Invalid or duplicate'}); }
    await client.query('UPDATE tabs SET name=$1 WHERE company=$2 AND name=$3',[newName,oldTab.company,oldTab.name]);
    const newKey=tabKey(oldTab.company,newName);
    const users=(await client.query('SELECT id,tabs FROM users')).rows;
    for(const u of users){
      await client.query('UPDATE users SET tabs=$1::jsonb WHERE id=$2',[JSON.stringify(renameTabInUserPerms(u.tabs||{},oldKey,newKey)),u.id]);
    }
    await client.query('COMMIT');
    res.json({ok:true,key:newKey,name:newName,company:oldTab.company});
  }catch(e){ await client.query('ROLLBACK'); res.status(500).json({error:e.message}); }
  finally{ client.release(); }
});

app.delete('/api/tabs/:name', async (req,res)=>{
  const key=decodeURIComponent(req.params.name);
  const parsed=parseTabParam(key);
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const tab=await client.query('SELECT name FROM tabs WHERE company=$1 AND name=$2',[parsed.company,parsed.name]);
    if(!tab.rows.length){ await client.query('ROLLBACK'); return res.status(404).json({error:'Not found'}); }
    const issueCount=(await client.query('SELECT COUNT(*)::int AS n FROM issues WHERE company=$1 AND tab=$2',[parsed.company,parsed.name])).rows[0].n;
    if(issueCount>0){ await client.query('ROLLBACK'); return res.status(409).json({error:'TAB_NOT_EMPTY',message:'ມີ issue ແລ້ວ ແກ້ໄຂ ຫລື ລົບບໍໄດ້ !'}); }
    await client.query('DELETE FROM tabs WHERE company=$1 AND name=$2',[parsed.company,parsed.name]);
    await client.query('UPDATE users SET tabs = tabs - $1',[key]);
    await client.query('COMMIT');
    res.json({ok:true});
  }catch(e){ await client.query('ROLLBACK'); res.status(500).json({error:e.message}); }
  finally{ client.release(); }
});
app.get('/api/issues/:tab', async (req,res)=>{
  try{
    const parsed=parseTabParam(decodeURIComponent(req.params.tab));
    const rows=(await pool.query('SELECT * FROM issues WHERE company=$1 AND tab=$2 ORDER BY id',[parsed.company,parsed.name])).rows;
    res.json(rows.map(rowToApi));
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/issues/:tab', async (req,res)=>{
  try{
    const parsed=parseTabParam(decodeURIComponent(req.params.tab));
    const tab=parsed.name;
    const id=await nextIssueId(parsed.company,tab);
    const b=req.body||{};
    const cols=['tab','id'], vals=[tab,id];
    for (const [apiKey,col] of Object.entries(FIELD_MAP)){
      if (col==='images') continue;
      cols.push(col); vals.push(col==='company'?parsed.company:(b[apiKey]||'').toString());
    }
    cols.push('images'); vals.push(JSON.stringify(b.images||[]));
    const ph=vals.map((_,i)=>'$'+(i+1)).join(',');
    const r=await pool.query(`INSERT INTO issues(${cols.join(',')}) VALUES(${ph}) RETURNING *`, vals);
    const row=r.rows[0];
    const actor=(req.query.by||'').toString();
    notifyTelegram(`🆕 <b>New Issue</b> #${row.id} · ${tgEsc(tab)}\n${tgEsc(issueTitle(row).slice(0,160))}\n<i>Status:</i> ${tgEsc(row.status)} · <i>Priority:</i> ${tgEsc(row.priority)}${row.category?' · '+tgEsc(row.category):''}${row.requester?'\n<i>Requester:</i> '+tgEsc(row.requester):''}${actor?'\n<i>by:</i> '+tgEsc(actor):''}`);
    res.json(rowToApi(row));
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.put('/api/issues/:tab/:id', async (req,res)=>{
  try{
    const parsed=parseTabParam(decodeURIComponent(req.params.tab)); const tab=parsed.name; const id=parseInt(req.params.id);
    const b=req.body||{};
    const cur=await pool.query('SELECT * FROM issues WHERE company=$1 AND tab=$2 AND id=$3',[parsed.company,tab,id]);
    if (!cur.rows.length) return res.status(404).json({error:'Not found'});
    const before=cur.rows[0];
    const sets=[], vals=[];
    for (const [apiKey,col] of Object.entries(FIELD_MAP)){
      if (!(apiKey in b)) continue;
      if (col==='images'){ vals.push(JSON.stringify(b.images||[])); sets.push(`images=$${vals.length}::jsonb`); }
      else { vals.push(col==='company'?parsed.company:(b[apiKey]||'').toString()); sets.push(`${col}=$${vals.length}`); }
    }
    if (!sets.length) return res.json(rowToApi(before));
    vals.push(parsed.company); vals.push(tab); vals.push(id);
    const r=await pool.query(`UPDATE issues SET ${sets.join(',')} WHERE company=$${vals.length-2} AND tab=$${vals.length-1} AND id=$${vals.length} RETURNING *`, vals);
    const after=r.rows[0];
    // diff for notification (skip no-op edits)
    const changed=[];
    for (const [apiKey,col] of Object.entries(FIELD_MAP)){
      if (col==='images'){ if(JSON.stringify(before.images||[])!==JSON.stringify(after.images||[])) changed.push(TG_LABELS.images); }
      else if ((before[col]||'')!==(after[col]||'')) changed.push(TG_LABELS[apiKey]||apiKey);
    }
    if (changed.length) scheduleEditNotify(tab,id,issueTitle(after),changed,(req.query.by||'').toString());
    res.json(rowToApi(after));
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.delete('/api/issues/:tab/:id', async (req,res)=>{
  try{
    const parsed=parseTabParam(decodeURIComponent(req.params.tab)); const tab=parsed.name; const id=parseInt(req.params.id);
    const r=await pool.query('SELECT * FROM issues WHERE company=$1 AND tab=$2 AND id=$3',[parsed.company,tab,id]);
    if (r.rows.length && r.rows[0].images){ r.rows[0].images.forEach(f=>{try{fs.unlinkSync(path.join(UPLOADS,f));}catch{}}); }
    await pool.query('DELETE FROM issues WHERE company=$1 AND tab=$2 AND id=$3',[parsed.company,tab,id]);
    const actor=(req.query.by||'').toString();
    if (r.rows.length) notifyTelegram(`🗑️ <b>Issue deleted</b> #${id} · ${tgEsc(tab)}\n${tgEsc(issueTitle(r.rows[0]).slice(0,160))}${actor?'\n<i>by:</i> '+tgEsc(actor):''}`);
    res.json({ ok:true });
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/issues/:tab/:id/images', imgUpload.array('images',20), async (req,res)=>{
  try{
    const parsed=parseTabParam(decodeURIComponent(req.params.tab)); const tab=parsed.name; const id=parseInt(req.params.id);
    const r=await pool.query('SELECT images FROM issues WHERE company=$1 AND tab=$2 AND id=$3',[parsed.company,tab,id]);
    if (!r.rows.length) return res.status(404).json({error:'Not found'});
    const images=(r.rows[0].images||[]).concat(req.files.map(f=>f.filename));
    await pool.query('UPDATE issues SET images=$1::jsonb WHERE company=$2 AND tab=$3 AND id=$4',[JSON.stringify(images),parsed.company,tab,id]);
    res.json({ ok:true, images });
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.delete('/api/issues/:tab/:id/images/:filename', async (req,res)=>{
  try{
    const parsed=parseTabParam(decodeURIComponent(req.params.tab)); const tab=parsed.name; const id=parseInt(req.params.id);
    const r=await pool.query('SELECT images FROM issues WHERE company=$1 AND tab=$2 AND id=$3',[parsed.company,tab,id]);
    if (!r.rows.length) return res.status(404).json({error:'Not found'});
    const images=(r.rows[0].images||[]).filter(f=>f!==req.params.filename);
    try{ fs.unlinkSync(path.join(UPLOADS,req.params.filename)); }catch{}
    await pool.query('UPDATE issues SET images=$1::jsonb WHERE company=$2 AND tab=$3 AND id=$4',[JSON.stringify(images),parsed.company,tab,id]);
    res.json({ ok:true });
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/import/:tab', xlsUpload.single('file'), async (req,res)=>{
  const parsed=parseTabParam(decodeURIComponent(req.params.tab));
  const tab=parsed.name;
  const client=await pool.connect();
  try{
    const wb=XLSX.read(req.file.buffer,{type:'buffer',cellDates:true});
    const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});
    const fmt=v=>{if(!v)return'';if(v instanceof Date)return v.toISOString().slice(0,10);const s=String(v).trim();const m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:s;};
    await client.query('BEGIN');
    let id=(await client.query('SELECT COALESCE(MAX(id),0) AS n FROM issues WHERE company=$1 AND tab=$2',[parsed.company,tab])).rows[0].n;
    let added=0;
    const cols=['tab','id','company','part','priority','status','issue_en','issue_th','issue_la','start_date','end_date','done_date','test_date','category','requester','dev_by','fixed_by','remark','images'];
    for (const row of rows){
      id++;
      const vals=[tab, id,
        parsed.company,
        String(row['Part']||'').trim(), String(row['Priority']||'Normal').trim(), String(row['Status']||'PENDING').trim(),
        String(row['Issue (EN)']||row['Issue']||'').trim(), String(row['Issue (TH)']||'').trim(), String(row['Issue (LA)']||'').trim(),
        fmt(row['Start Date']), fmt(row['End Date']), fmt(row['Done Date']), fmt(row['Test Date']), String(row['Category']||'').trim(), String(row['Requester']||'').trim(),
        String(row['Dev By']||'').trim(), String(row['Fixed By']||'').trim(), String(row['Remark']||'').trim(),
        '[]'
      ];
      const ph=vals.map((_,i)=>'$'+(i+1)).join(',');
      await client.query(`INSERT INTO issues(${cols.join(',')}) VALUES(${ph})`, vals);
      added++;
    }
    await client.query('COMMIT');
    res.json({ ok:true, added });
  }catch(e){ await client.query('ROLLBACK'); res.status(400).json({error:e.message}); }
  finally{ client.release(); }
});

// ── Auth ────────────────────────────────────────────────────────────────────────
app.post('/api/auth/login', async (req,res)=>{
  try{
    const { username, password } = req.body;
    const uid=String(username||'').trim().toLowerCase();
    const creds=await metaGet('adminCreds', DEFAULT.adminCreds);
    if (username===creds.username && password===creds.password){
      const user={ ok:true, role:'admin', name:creds.username, tabs:null };
      setLoginSession(res, { name:creds.username, role:'admin', full:true });
      return res.json(user);
    }
    const r=await pool.query(
      `SELECT * FROM users WHERE password<>'' AND password=$1 AND (lower(email)=$2 OR lower(name)=$2) LIMIT 1`,
      [String(password), uid]
    );
    if (r.rows.length){
      const u=r.rows[0];
      const user={ ok:true, id:u.id, role:u.role||'viewer', name:u.name, tabs:u.tabs||{}, companies:u.companies||[] };
      setLoginSession(res, { id:u.id, name:u.name, role:u.role||'viewer' });
      return res.json(user);
    }
    res.status(401).json({ ok:false, error:'ຊື່ຜູ້ໃຊ້ ຫຼື ລະຫັດຜ່ານຜິດ' });
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.get('/api/auth/session', async (req,res)=>{
  try{
    const user=await sessionUserFromRequest(req);
    if(!user){ clearLoginSession(res); return res.json({ ok:false }); }
    res.json(user);
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/auth/logout', async (req,res)=>{
  clearLoginSession(res);
  res.json({ ok:true });
});

app.put('/api/auth/password', async (req,res)=>{
  try{
    const { username, password } = req.body;
    if (!username||!password) return res.status(400).json({error:'Missing fields'});
    await metaSet('adminCreds', { username, password });
    res.json({ ok:true });
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.get('/api/auth/credentials', async (req,res)=>{
  try{ const c=await metaGet('adminCreds', DEFAULT.adminCreds); res.json({ username:c.username }); }
  catch(e){ res.status(500).json({error:e.message}); }
});

// ── Users ───────────────────────────────────────────────────────────────────────
app.get('/api/users', async (req,res)=>{
  try{ const r=await pool.query('SELECT id,name,email,role,password,tabs,companies FROM users ORDER BY id'); res.json(r.rows.map(safeUser)); }
  catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/users', async (req,res)=>{
  try{
    const { name, email, role, tabs, password, companies } = req.body;
    if (!name||!email) return res.status(400).json({error:'name and email required'});
    const isAdmin=role==='admin';
    const tabPerms=tabs||{};
    (await getTabs()).forEach(t=>{ if(!tabPerms[t]) tabPerms[t]={read:true,create:isAdmin,write:isAdmin,delete:isAdmin}; });
    const r=await pool.query(
      'INSERT INTO users(name,email,role,password,tabs,companies) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,name,email,role,password,tabs,companies',
      [name, email, role||'viewer', password||'', JSON.stringify(tabPerms), JSON.stringify(companies||[])]
    );
    res.json(safeUser(r.rows[0]));
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.put('/api/users/:id', async (req,res)=>{
  try{
    const id=parseInt(req.params.id);
    const cur=await pool.query('SELECT id,name,email,role,password,tabs,companies FROM users WHERE id=$1',[id]);
    if (!cur.rows.length) return res.status(404).json({error:'Not found'});
    const b=req.body||{};
    const sets=[], vals=[];
    if ('name' in b){ vals.push(b.name); sets.push(`name=$${vals.length}`); }
    if ('email' in b){ vals.push(b.email); sets.push(`email=$${vals.length}`); }
    if ('role' in b){ vals.push(b.role); sets.push(`role=$${vals.length}`); }
    if ('tabs' in b){ vals.push(JSON.stringify(b.tabs||{})); sets.push(`tabs=$${vals.length}::jsonb`); }
    if ('companies' in b){ vals.push(JSON.stringify(b.companies||[])); sets.push(`companies=$${vals.length}::jsonb`); }
    if (b.password!==undefined && b.password!==''){ vals.push(b.password); sets.push(`password=$${vals.length}`); }
    if (sets.length){
      vals.push(id);
      await pool.query(`UPDATE users SET ${sets.join(',')} WHERE id=$${vals.length}`, vals);
    }
    const r=await pool.query('SELECT id,name,email,role,password,tabs,companies FROM users WHERE id=$1',[id]);
    res.json(safeUser(r.rows[0]));
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.delete('/api/users/:id', async (req,res)=>{
  try{ await pool.query('DELETE FROM users WHERE id=$1',[parseInt(req.params.id)]); res.json({ ok:true }); }
  catch(e){ res.status(500).json({error:e.message}); }
});

// ── Telegram test ────────────────────────────────────────────────────────────────
app.get('/api/telegram/test', async (req,res)=>{
  if(!TG_TOKEN||!TG_CHAT) return res.status(400).json({ok:false,enabled:false,error:'TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set'});
  await notifyTelegram('✅ <b>Issue Tracker</b> — Telegram notifications connected.');
  res.json({ok:true,enabled:true});
});

// ── Boot ────────────────────────────────────────────────────────────────────────
initDb()
  .then(()=>app.listen(PORT, ()=>console.log(`Centralize Retail Issue Tracker (Postgres) → http://localhost:${PORT}  [Telegram: ${TG_TOKEN&&TG_CHAT?'ON':'off'}]`)))
  .catch(e=>{ console.error('DB init failed:', e); process.exit(1); });
