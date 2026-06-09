const express = require('express');
const multer  = require('multer');
const XLSX    = require('xlsx');
const cors    = require('cors');
const fs      = require('fs');
const path    = require('path');
const { Pool } = require('pg');

const app      = express();
const PORT     = process.env.PORT || 3005;
const DATA_FILE= path.join(__dirname, 'data.json');   // legacy — used once for migration
const UPLOADS  = path.join(__dirname, 'uploads');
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
    categories: ['Change Request','Staging Issue','Production Issue']
  },
  users: [
    { id:1, name:'Admin', email:'admin@cr.local', role:'admin', tabs: defaultTabPerms(TABS_DEFAULT) },
    { id:2, name:'Viewer', email:'viewer@cr.local', role:'viewer', tabs: viewerTabPerms(TABS_DEFAULT) }
  ],
  issues: { 'Supply Chain':[],'Store':[],'DC (WMS)':[],'Accounting':[],'Other':[] },
  adminCreds: { username:'admin', password:'123' }
};

// ── Issue field mapping (API camelCase ↔ DB snake_case) ─────────────────────────
const FIELD_MAP = {
  part:'part', priority:'priority', status:'status',
  issueEN:'issue_en', issueTH:'issue_th', issueLA:'issue_la',
  start:'start_date', end:'end_date', doneDate:'done_date', testDate:'test_date',
  category:'category', requester:'requester',
  devBy:'dev_by', fixedBy:'fixed_by', remark:'remark', images:'images'
};
function rowToApi(r){
  return {
    id:r.id, part:r.part, priority:r.priority, status:r.status,
    issueEN:r.issue_en, issueTH:r.issue_th, issueLA:r.issue_la,
    start:r.start_date, end:r.end_date, doneDate:r.done_date, testDate:r.test_date,
    category:r.category, requester:r.requester,
    devBy:r.dev_by, fixedBy:r.fixed_by, remark:r.remark,
    images:r.images||[]
  };
}
function safeUser(u){ const {password,...rest}=u; return {...rest, hasPassword: !!password}; }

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
const TG_LABELS={part:'Part',priority:'Priority',status:'Status',issueEN:'Issue(EN)',issueTH:'Issue(TH)',issueLA:'Issue(LA)',start:'Start',end:'End',doneDate:'Done',testDate:'Test',category:'Category',requester:'Requester',devBy:'Dev By',fixedBy:'Fixed By',remark:'Remark',images:'Media'};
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
  name TEXT PRIMARY KEY,
  position INT NOT NULL DEFAULT 0,
  parts JSONB NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  role TEXT DEFAULT 'viewer',
  password TEXT DEFAULT '',
  tabs JSONB NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS issues (
  pk BIGSERIAL PRIMARY KEY,
  tab TEXT NOT NULL,
  id INT NOT NULL,
  part TEXT DEFAULT '', priority TEXT DEFAULT '', status TEXT DEFAULT '',
  issue_en TEXT DEFAULT '', issue_th TEXT DEFAULT '', issue_la TEXT DEFAULT '',
  start_date TEXT DEFAULT '', end_date TEXT DEFAULT '', done_date TEXT DEFAULT '', test_date TEXT DEFAULT '',
  category TEXT DEFAULT '', requester TEXT DEFAULT '',
  dev_by TEXT DEFAULT '', fixed_by TEXT DEFAULT '', remark TEXT DEFAULT '',
  images JSONB NOT NULL DEFAULT '[]',
  UNIQUE(tab, id)
);
CREATE INDEX IF NOT EXISTS idx_issues_tab ON issues(tab);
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
    await client.query("INSERT INTO app_meta(key,value) VALUES('adminCreds',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[JSON.stringify(d.adminCreds||DEFAULT.adminCreds)]);
    await client.query("INSERT INTO app_meta(key,value) VALUES('priorities',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[JSON.stringify((d.options&&d.options.priorities)||DEFAULT.options.priorities)]);
    await client.query("INSERT INTO app_meta(key,value) VALUES('statuses',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[JSON.stringify((d.options&&d.options.statuses)||DEFAULT.options.statuses)]);

    const tabList = d.tabs || DEFAULT.tabs;
    for (let i=0;i<tabList.length;i++){
      const t=tabList[i];
      const parts=(d.options&&d.options.parts&&d.options.parts[t])||[];
      await client.query('INSERT INTO tabs(name,position,parts) VALUES($1,$2,$3) ON CONFLICT(name) DO NOTHING',[t,i,JSON.stringify(parts)]);
    }

    for (const u of (d.users||[])){
      await client.query(
        'INSERT INTO users(id,name,email,role,password,tabs) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO NOTHING',
        [u.id, u.name, u.email||'', u.role||'viewer', u.password||'', JSON.stringify(u.tabs||{})]
      );
    }
    await client.query("SELECT setval('users_id_seq', GREATEST((SELECT COALESCE(MAX(id),1) FROM users),1))");

    const cols=['part','priority','status','issue_en','issue_th','issue_la','start_date','end_date','done_date','test_date','category','requester','dev_by','fixed_by','remark'];
    for (const t of Object.keys(d.issues||{})){
      for (const r of (d.issues[t]||[])){
        const vals=[t, r.id,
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
  await pool.query("ALTER TABLE issues ADD COLUMN IF NOT EXISTS test_date TEXT DEFAULT ''");
  await pool.query("ALTER TABLE issues ADD COLUMN IF NOT EXISTS category TEXT DEFAULT ''");
  await pool.query("ALTER TABLE issues ADD COLUMN IF NOT EXISTS requester TEXT DEFAULT ''");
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
}

// ── Helpers ─────────────────────────────────────────────────────────────────────
async function getTabs(){ const r=await pool.query('SELECT name FROM tabs ORDER BY position, name'); return r.rows.map(x=>x.name); }
async function nextIssueId(tab){ const r=await pool.query('SELECT COALESCE(MAX(id),0)+1 AS n FROM issues WHERE tab=$1',[tab]); return r.rows[0].n; }

// ── Aggregate document (back-compat with old GET /api/data) ──────────────────────
app.get('/api/data', async (req,res)=>{
  try{
    const tabsRows=(await pool.query('SELECT name, parts FROM tabs ORDER BY position, name')).rows;
    const tabs=tabsRows.map(t=>t.name);
    const parts={}; tabsRows.forEach(t=>{ parts[t.name]=t.parts||[]; });
    const priorities=await metaGet('priorities', DEFAULT.options.priorities);
    const statuses=await metaGet('statuses', DEFAULT.options.statuses);
    const categories=await metaGet('categories', DEFAULT.options.categories);

    const issues={}; tabs.forEach(t=>issues[t]=[]);
    const irows=(await pool.query('SELECT * FROM issues ORDER BY tab, id')).rows;
    irows.forEach(r=>{ if(!issues[r.tab])issues[r.tab]=[]; issues[r.tab].push(rowToApi(r)); });

    const users=(await pool.query('SELECT id,name,email,role,password,tabs FROM users ORDER BY id')).rows.map(safeUser);

    res.json({ tabs, options:{ parts, priorities, statuses, categories }, issues, users });
  }catch(e){ console.error(e); res.status(500).json({error:e.message}); }
});

// ── Options ─────────────────────────────────────────────────────────────────────
app.put('/api/options', async (req,res)=>{
  try{
    const { type, tab, values } = req.body;
    if (type==='parts' && tab){ await pool.query('UPDATE tabs SET parts=$1 WHERE name=$2',[JSON.stringify(values||[]), tab]); }
    else if (type==='priorities'){ await metaSet('priorities', values||[]); }
    else if (type==='statuses'){ await metaSet('statuses', values||[]); }
    else if (type==='categories'){ await metaSet('categories', values||[]); }
    res.json({ ok:true });
  }catch(e){ res.status(500).json({error:e.message}); }
});

// ── Tabs ────────────────────────────────────────────────────────────────────────
app.post('/api/tabs', async (req,res)=>{
  try{
    const { name } = req.body;
    if (!name) return res.status(400).json({error:'Invalid'});
    const exists=await pool.query('SELECT 1 FROM tabs WHERE name=$1',[name]);
    if (exists.rows.length) return res.status(400).json({error:'Invalid or duplicate'});
    const pos=(await pool.query('SELECT COALESCE(MAX(position),-1)+1 AS p FROM tabs')).rows[0].p;
    await pool.query('INSERT INTO tabs(name,position,parts) VALUES($1,$2,$3)',[name,pos,'[]']);
    // give every user a default permission entry for the new tab
    await pool.query(
      `UPDATE users SET tabs = tabs || $1::jsonb WHERE NOT (tabs ? $2)`,
      [JSON.stringify({[name]:{read:true,create:false,write:false,delete:false}}), name]
    );
    res.json({ ok:true });
  }catch(e){ res.status(500).json({error:e.message}); }
});

// ── Issues ──────────────────────────────────────────────────────────────────────
app.get('/api/issues/:tab', async (req,res)=>{
  try{
    const tab=decodeURIComponent(req.params.tab);
    const rows=(await pool.query('SELECT * FROM issues WHERE tab=$1 ORDER BY id',[tab])).rows;
    res.json(rows.map(rowToApi));
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/issues/:tab', async (req,res)=>{
  try{
    const tab=decodeURIComponent(req.params.tab);
    const id=await nextIssueId(tab);
    const b=req.body||{};
    const cols=['tab','id'], vals=[tab,id];
    for (const [apiKey,col] of Object.entries(FIELD_MAP)){
      if (col==='images') continue;
      cols.push(col); vals.push((b[apiKey]||'').toString());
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
    const tab=decodeURIComponent(req.params.tab); const id=parseInt(req.params.id);
    const b=req.body||{};
    const cur=await pool.query('SELECT * FROM issues WHERE tab=$1 AND id=$2',[tab,id]);
    if (!cur.rows.length) return res.status(404).json({error:'Not found'});
    const before=cur.rows[0];
    const sets=[], vals=[];
    for (const [apiKey,col] of Object.entries(FIELD_MAP)){
      if (!(apiKey in b)) continue;
      if (col==='images'){ vals.push(JSON.stringify(b.images||[])); sets.push(`images=$${vals.length}::jsonb`); }
      else { vals.push((b[apiKey]||'').toString()); sets.push(`${col}=$${vals.length}`); }
    }
    if (!sets.length) return res.json(rowToApi(before));
    vals.push(tab); vals.push(id);
    const r=await pool.query(`UPDATE issues SET ${sets.join(',')} WHERE tab=$${vals.length-1} AND id=$${vals.length} RETURNING *`, vals);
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
    const tab=decodeURIComponent(req.params.tab); const id=parseInt(req.params.id);
    const r=await pool.query('SELECT * FROM issues WHERE tab=$1 AND id=$2',[tab,id]);
    if (r.rows.length && r.rows[0].images){ r.rows[0].images.forEach(f=>{try{fs.unlinkSync(path.join(UPLOADS,f));}catch{}}); }
    await pool.query('DELETE FROM issues WHERE tab=$1 AND id=$2',[tab,id]);
    const actor=(req.query.by||'').toString();
    if (r.rows.length) notifyTelegram(`🗑️ <b>Issue deleted</b> #${id} · ${tgEsc(tab)}\n${tgEsc(issueTitle(r.rows[0]).slice(0,160))}${actor?'\n<i>by:</i> '+tgEsc(actor):''}`);
    res.json({ ok:true });
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/issues/:tab/:id/images', imgUpload.array('images',20), async (req,res)=>{
  try{
    const tab=decodeURIComponent(req.params.tab); const id=parseInt(req.params.id);
    const r=await pool.query('SELECT images FROM issues WHERE tab=$1 AND id=$2',[tab,id]);
    if (!r.rows.length) return res.status(404).json({error:'Not found'});
    const images=(r.rows[0].images||[]).concat(req.files.map(f=>f.filename));
    await pool.query('UPDATE issues SET images=$1::jsonb WHERE tab=$2 AND id=$3',[JSON.stringify(images),tab,id]);
    res.json({ ok:true, images });
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.delete('/api/issues/:tab/:id/images/:filename', async (req,res)=>{
  try{
    const tab=decodeURIComponent(req.params.tab); const id=parseInt(req.params.id);
    const r=await pool.query('SELECT images FROM issues WHERE tab=$1 AND id=$2',[tab,id]);
    if (!r.rows.length) return res.status(404).json({error:'Not found'});
    const images=(r.rows[0].images||[]).filter(f=>f!==req.params.filename);
    try{ fs.unlinkSync(path.join(UPLOADS,req.params.filename)); }catch{}
    await pool.query('UPDATE issues SET images=$1::jsonb WHERE tab=$2 AND id=$3',[JSON.stringify(images),tab,id]);
    res.json({ ok:true });
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/import/:tab', xlsUpload.single('file'), async (req,res)=>{
  const tab=decodeURIComponent(req.params.tab);
  const client=await pool.connect();
  try{
    const wb=XLSX.read(req.file.buffer,{type:'buffer',cellDates:true});
    const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});
    const fmt=v=>{if(!v)return'';if(v instanceof Date)return v.toISOString().slice(0,10);const s=String(v).trim();const m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:s;};
    await client.query('BEGIN');
    let id=(await client.query('SELECT COALESCE(MAX(id),0) AS n FROM issues WHERE tab=$1',[tab])).rows[0].n;
    let added=0;
    const cols=['tab','id','part','priority','status','issue_en','issue_th','issue_la','start_date','end_date','done_date','test_date','category','requester','dev_by','fixed_by','remark','images'];
    for (const row of rows){
      id++;
      const vals=[tab, id,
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
    if (username===creds.username && password===creds.password)
      return res.json({ ok:true, role:'admin', name:creds.username, tabs:null });
    const r=await pool.query(
      `SELECT * FROM users WHERE password<>'' AND password=$1 AND (lower(email)=$2 OR lower(name)=$2) LIMIT 1`,
      [String(password), uid]
    );
    if (r.rows.length){ const u=r.rows[0]; return res.json({ ok:true, id:u.id, role:u.role||'viewer', name:u.name, tabs:u.tabs||{} }); }
    res.status(401).json({ ok:false, error:'ຊື່ຜູ້ໃຊ້ ຫຼື ລະຫັດຜ່ານຜິດ' });
  }catch(e){ res.status(500).json({error:e.message}); }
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
  try{ const r=await pool.query('SELECT id,name,email,role,password,tabs FROM users ORDER BY id'); res.json(r.rows.map(safeUser)); }
  catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/users', async (req,res)=>{
  try{
    const { name, email, role, tabs, password } = req.body;
    if (!name||!email) return res.status(400).json({error:'name and email required'});
    const isAdmin=role==='admin';
    const tabPerms=tabs||{};
    (await getTabs()).forEach(t=>{ if(!tabPerms[t]) tabPerms[t]={read:true,create:isAdmin,write:isAdmin,delete:isAdmin}; });
    const r=await pool.query(
      'INSERT INTO users(name,email,role,password,tabs) VALUES($1,$2,$3,$4,$5) RETURNING id,name,email,role,password,tabs',
      [name, email, role||'viewer', password||'', JSON.stringify(tabPerms)]
    );
    res.json(safeUser(r.rows[0]));
  }catch(e){ res.status(500).json({error:e.message}); }
});

app.put('/api/users/:id', async (req,res)=>{
  try{
    const id=parseInt(req.params.id);
    const cur=await pool.query('SELECT id,name,email,role,password,tabs FROM users WHERE id=$1',[id]);
    if (!cur.rows.length) return res.status(404).json({error:'Not found'});
    const b=req.body||{};
    const sets=[], vals=[];
    if ('name' in b){ vals.push(b.name); sets.push(`name=$${vals.length}`); }
    if ('email' in b){ vals.push(b.email); sets.push(`email=$${vals.length}`); }
    if ('role' in b){ vals.push(b.role); sets.push(`role=$${vals.length}`); }
    if ('tabs' in b){ vals.push(JSON.stringify(b.tabs||{})); sets.push(`tabs=$${vals.length}::jsonb`); }
    if (b.password!==undefined && b.password!==''){ vals.push(b.password); sets.push(`password=$${vals.length}`); }
    if (sets.length){
      vals.push(id);
      await pool.query(`UPDATE users SET ${sets.join(',')} WHERE id=$${vals.length}`, vals);
    }
    const r=await pool.query('SELECT id,name,email,role,password,tabs FROM users WHERE id=$1',[id]);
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
