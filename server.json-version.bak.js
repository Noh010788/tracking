const express = require('express');
const multer  = require('multer');
const XLSX    = require('xlsx');
const cors    = require('cors');
const fs      = require('fs');
const path    = require('path');

const app      = express();
const PORT     = process.env.PORT || 3005;
const DATA_FILE= path.join(__dirname, 'data.json');
const UPLOADS  = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS)) fs.mkdirSync(UPLOADS, { recursive: true });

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

// ── Default data ──────────────────────────────────────────────────────────────
const TABS_DEFAULT = ['Supply Chain','Store','DC (WMS)','Accounting','Other'];
function defaultTabPerms(tabs) {
  const p={};
  tabs.forEach(t=>{ p[t]={read:true,create:true,write:true,delete:true}; });
  return p;
}
function viewerTabPerms(tabs) {
  const p={};
  tabs.forEach(t=>{ p[t]={read:true,create:false,write:false,delete:false}; });
  return p;
}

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
    statuses:   ['PENDING','IN PROGRESS','DONE','CANCELLED']
  },
  users: [
    { id:1, name:'Admin', email:'admin@cr.local', role:'admin', tabs: defaultTabPerms(TABS_DEFAULT) },
    { id:2, name:'Viewer', email:'viewer@cr.local', role:'viewer', tabs: viewerTabPerms(TABS_DEFAULT) }
  ],
  nextUserId: 3,
  issues: {
    'Supply Chain': [
      {id:1,part:"PR PO",priority:"Urgent",status:"DONE",issueEN:"New POs are expiring, and stores cannot receive goods.",issueTH:"PO ใหม่หมดอายุ สาขารับสินค้าไม่ได้",issueLA:"PO ໃໝ່ໝົດອາຍຸ ສາຂາຮັບສິນຄ້າບໍ່ໄດ້",start:"2026-03-31",end:"",fixedBy:"",remark:"",images:[]},
      {id:2,part:"PR PO",priority:"Urgent",status:"PENDING",issueEN:"Packsize in PR/PO has been reset to 1, causing ordering issues and supplier confusion.",issueTH:"Packsize ใน PR/PO ถูกรีเซ็ตเป็น 1 ทำให้สั่งสินค้าไม่ได้",issueLA:"Packsize ໃນ PR/PO ຖືກ reset ເປັນ 1 ເຮັດໃຫ້ສັ່ງສິນຄ້າບໍ່ໄດ້",start:"2026-03-31",end:"",fixedBy:"",remark:"",images:[]},
      {id:3,part:"PR PO",priority:"Normal",status:"DONE",issueEN:"Unable to import PR. No support since 11 AM until end of working day.",issueTH:"Import PR ไม่ได้ ไม่มีคน support ตั้งแต่ 11 โมง",issueLA:"Import PR ບໍ່ໄດ້ ບໍ່ມີຄົນ support ຕັ້ງແຕ່ 11 ໂມງ",start:"2026-04-01",end:"2026-04-01",fixedBy:"MI",remark:"",images:[]},
      {id:4,part:"PR PO",priority:"Urgent",status:"DONE",issueEN:"Supply chain team does not have proper access, cannot view stores or create PR/PO.",issueTH:"สิทธิ์ Supply Chain ไม่ครบ มองไม่เห็นสาขา เปิด PR-PO ไม่ได้",issueLA:"ສິດ Supply Chain ບໍ່ຄົບ ມອງບໍ່ເຫັນສາຂາ ເປີດ PR-PO ບໍ່ໄດ້",start:"2026-03-31",end:"2026-04-01",fixedBy:"HIPPE",remark:"",images:[]},
      {id:5,part:"SALE ORDER",priority:"Urgent",status:"PENDING",issueEN:"SO created but items are missing or not visible in the pick list.",issueTH:"เปิด SO แล้ว แต่ใน Pick list แสดงไม่ครบ หรือไม่ขึ้นเลย",issueLA:"ເປີດ SO ແລ້ວ ແຕ່ໃນ Pick list ສະແດງບໍ່ຄົບ ຫຼື ບໍ່ຂຶ້ນເລີຍ",start:"2026-03-30",end:"",fixedBy:"",remark:"",images:[]},
      {id:6,part:"SALE ORDER",priority:"Urgent",status:"DONE",issueEN:"Unable to check stock in the system.",issueTH:"ตรวจสอบ stock ในระบบไม่ได้",issueLA:"ກວດສອບ stock ໃນລະບົບບໍ່ໄດ້",start:"2026-03-30",end:"2026-04-01",fixedBy:"YAI",remark:"",images:[]},
      {id:7,part:"PR PO",priority:"Urgent",status:"DONE",issueEN:"D2S process: stores cannot search PO (Bplus), causing delivery delays.",issueTH:"Process D2S สาขาค้นหา PO ไม่ได้ รับสินค้าล่าช้า",issueLA:"Process D2S ສາຂາຄົ້ນຫາ PO ບໍ່ໄດ້ ຮັບສິນຄ້າຊ້າ",start:"2026-03-30",end:"2026-04-01",fixedBy:"YAI",remark:"",images:[]},
      {id:8,part:"SALE ORDER",priority:"Normal",status:"PENDING",issueEN:"Cannot deliver to Vangxaiy warehouse due to setup issues and unclear process.",issueTH:"ไม่สามารถส่งสินค้าไป Vangxaiy เพราะคลังตั้งค่าไม่เสร็จ",issueLA:"ສົ່ງສິນຄ້າໄປ Vangxaiy ບໍ່ໄດ້ ເພາະຄັງຕັ້ງຄ່າບໍ່ຈົບ",start:"2026-03-30",end:"",fixedBy:"",remark:"",images:[]},
      {id:9,part:"TRANSFER DC",priority:"Urgent",status:"IN PROGRESS",issueEN:"Pending deliveries from Excel need to be recreated in Odoo.",issueTH:"มีรายการค้างส่งจากสาง ที่ทำใน Excel ต้องเปิดใหม่ใน Odoo",issueLA:"ມີລາຍການຄ້າງສົ່ງຈາກ Excel ຕ້ອງເປີດໃໝ່ໃນ Odoo",start:"2026-03-30",end:"2026-03-31",fixedBy:"SPC",remark:"",images:[]},
      {id:10,part:"GRN",priority:"Urgent",status:"PENDING",issueEN:"Pending inbound from Odoo15/BPLUS not recorded. Invoice posting issues affecting payments.",issueTH:"รายการรับเข้าจาก Odoo15 ยังไม่บันทึก มีปัญหาการตั้งหนี้",issueLA:"ລາຍການຮັບເຂົ້າຈາກ Odoo15 ຍັງບໍ່ບັນທຶກ ມີບັນຫາການຕັ້ງໜີ້",start:"2026-03-31",end:"",fixedBy:"",remark:"ງານ SPC Store Finance",images:[]},
      {id:11,part:"PR PO",priority:"Urgent",status:"DONE",issueEN:"JOAH product process is still unclear from MIS/Odoo.",issueTH:"เครื่อง JOAH ยังไม่มี process ชัดเจนจาก MIS/Odoo",issueLA:"ເຄື່ອງ JOAH ຍັງບໍ່ມີ process ຊັດເຈນຈາກ MIS/Odoo",start:"2026-03-31",end:"2026-04-02",fixedBy:"YAI",remark:"MR Yai Said Spc Create Po For Receive",images:[]},
      {id:12,part:"PR PO",priority:"Normal",status:"PENDING",issueEN:"PO approval/signature is missing, affecting payment process.",issueTH:"PO ยังไม่มีลายเซ็น ทำให้จ่ายเงินไม่ได้",issueLA:"PO ຍັງບໍ່ມີລາຍເຊັນ ເຮັດໃຫ້ຈ່າຍເງິນບໍ່ໄດ້",start:"2026-03-31",end:"",fixedBy:"",remark:"",images:[]},
      {id:13,part:"SALE ORDER",priority:"Urgent",status:"IN PROGRESS",issueEN:"Stock location mismatch (WA vs Pick), causing visibility issues.",issueTH:"Stock อยู่ WA แต่เครื่องถูกย้ายไป Pick ทำให้สางไม่เห็น SO",issueLA:"Stock ຢູ່ WA ແຕ່ສາງບໍ່ເຫັນ SO",start:"2026-02-12",end:"",fixedBy:"",remark:"ປັນຫາດີຊີ",images:[]},
      {id:14,part:"ALL",priority:"Urgent",status:"PENDING",issueEN:"System stock does not match actual stock due to manual Excel usage since Feb 12.",issueTH:"Stock ในระบบไม่ตรงกับของจริงเพราะใช้ Excel Manual ตั้งแต่ 12/02",issueLA:"Stock ໃນລະບົບບໍ່ຕົງກັບຂອງຈິງ ເພາະໃຊ້ Excel Manual ຕັ້ງແຕ່ 12/02",start:"2026-02-12",end:"",fixedBy:"",remark:"ປັນຫາດີຊີ",images:[]},
      {id:15,part:"ALL",priority:"Urgent",status:"PENDING",issueEN:"System frequently freezes during the day.",issueTH:"ระบบค้างบ่อยระหว่างวัน",issueLA:"ລະບົບຄ້າງເລື້ອຍຕອນກາງວັນ",start:"2026-03-30",end:"",fixedBy:"",remark:"",images:[]},
      {id:16,part:"SALE ORDER",priority:"Normal",status:"PENDING",issueEN:"SO prices are wrong.",issueTH:"ราคาใน SO ผิด",issueLA:"ລາຄາໃນ SO ຜິດ",start:"2026-03-02",end:"",fixedBy:"",remark:"",images:[]},
      {id:17,part:"PR PO",priority:"Normal",status:"PENDING",issueEN:"Cannot print multiple PO/PR at once.",issueTH:"ไม่สามารถปริ้น PO/PR หลายเอกสารในครั้งเดียวได้",issueLA:"ບໍ່ສາມາດປ຺ິ້ນ PO/PR ຫຼາຍເອກະສານໃນຄັ້ງດຽວໄດ້",start:"2026-03-31",end:"",fixedBy:"",remark:"",images:[]},
      {id:18,part:"SALE ORDER",priority:"Urgent",status:"PENDING",issueEN:"SO not showing when assigning full pick.",issueTH:"SO ไม่โชว์ในหน้ากด Assign fully qty Pick",issueLA:"SO ບໍ່ສະແດງໃນໜ້າ Assign fully qty Pick",start:"2026-04-02",end:"",fixedBy:"",remark:"",images:[]},
      {id:19,part:"PR PO",priority:"Urgent",status:"PENDING",issueEN:"Cannot approve PO.",issueTH:"Approve PO ไม่ได้",issueLA:"Approve PO ບໍ່ໄດ້",start:"2026-04-02",end:"",fixedBy:"",remark:"",images:[]},
      {id:20,part:"TRANSFER DC",priority:"Urgent",status:"PENDING",issueEN:"Pending deliveries — no one confirmed the process to move goods to stores.",issueTH:"มีรายการค้างส่งจากสาง เพราะไม่มีผู้คอนเฟิมขั้นตอนการส่งสินค้า",issueLA:"ມີລາຍການຄ້າງສົ່ງ ເພາະບໍ່ມີຜູ້ confirm ຂັ້ນຕອນສົ່ງສິນຄ້າ",start:"2026-04-02",end:"",fixedBy:"",remark:"",images:[]},
      {id:21,part:"PR PO",priority:"Urgent",status:"PENDING",issueEN:"Cannot approve PR.",issueTH:"Approve PR ไม่ได้",issueLA:"Approve PR ບໍ່ໄດ້",start:"2026-04-02",end:"",fixedBy:"",remark:"",images:[]},
      {id:22,part:"DATA",priority:"Urgent",status:"PENDING",issueEN:"26,843 SKUs have wrong vendor (set as LGP), so cannot order.",issueTH:"26,843 SKUs มี vendor ผิด (ตั้งเป็น LGP) ทำให้สั่งสินค้าไม่ได้",issueLA:"26,843 SKUs ມີ vendor ຜິດ (ຕັ້ງເປັນ LGP) ສັ່ງສິນຄ້າບໍ່ໄດ້",start:"2026-04-02",end:"",fixedBy:"",remark:"",images:[]},
      {id:23,part:"SALE ORDER",priority:"Urgent",status:"PENDING",issueEN:"SO orders cannot be received by stores. Using RO requires manual cost input per store.",issueTH:"Order ที่เปิดผ่าน SO สาขาไม่สามารถรับของได้ ต้องเปิด RO ทีละสาขา",issueLA:"Order ຜ່ານ SO ສາຂາຮັບຂອງບໍ່ໄດ້ ຕ້ອງເປີດ RO ທີລະສາຂາ",start:"2026-04-03",end:"",fixedBy:"",remark:"",images:[]}
    ],
    'Store':[],'DC (WMS)':[],'Accounting':[],'Other':[]
  },
  nextId: { 'Supply Chain':24,'Store':1,'DC (WMS)':1,'Accounting':1,'Other':1 }
};

function loadData() {
  try { if (fs.existsSync(DATA_FILE)) return JSON.parse(fs.readFileSync(DATA_FILE,'utf8')); } catch {}
  return JSON.parse(JSON.stringify(DEFAULT));
}
function saveData(d) { fs.writeFileSync(DATA_FILE, JSON.stringify(d,null,2)); }
let db = loadData();

// Patch missing users field on existing data
if (!db.users) { db.users = DEFAULT.users; db.nextUserId = 3; saveData(db); }

// ── Issue APIs ────────────────────────────────────────────────────────────────
app.get('/api/data', (req, res) => res.json(db));

app.put('/api/options', (req, res) => {
  const { type, tab, values } = req.body;
  if (type==='parts'&&tab) db.options.parts[tab]=values;
  else if (type==='priorities') db.options.priorities=values;
  else if (type==='statuses')   db.options.statuses=values;
  saveData(db); res.json({ok:true});
});

app.post('/api/tabs', (req, res) => {
  const { name } = req.body;
  if (!name||db.tabs.includes(name)) return res.status(400).json({error:'Invalid or duplicate'});
  db.tabs.push(name);
  db.options.parts[name]=[];
  db.issues[name]=[];
  db.nextId[name]=1;
  // patch all users
  db.users.forEach(u => { if(!u.tabs[name]) u.tabs[name]={read:true,create:false,write:false,delete:false}; });
  saveData(db); res.json({ok:true});
});

app.get('/api/issues/:tab', (req, res) => res.json(db.issues[decodeURIComponent(req.params.tab)]||[]));

app.post('/api/issues/:tab', (req, res) => {
  const tab=decodeURIComponent(req.params.tab);
  if (!db.issues[tab]) db.issues[tab]=[];
  const id=db.nextId[tab]||1;
  const row={id,images:[],...req.body};
  db.issues[tab].push(row); db.nextId[tab]=id+1;
  saveData(db); res.json(row);
});

app.put('/api/issues/:tab/:id', (req, res) => {
  const tab=decodeURIComponent(req.params.tab); const id=parseInt(req.params.id);
  const arr=db.issues[tab]||[]; const idx=arr.findIndex(r=>r.id===id);
  if (idx===-1) return res.status(404).json({error:'Not found'});
  arr[idx]={...arr[idx],...req.body,id};
  saveData(db); res.json(arr[idx]);
});

app.delete('/api/issues/:tab/:id', (req, res) => {
  const tab=decodeURIComponent(req.params.tab); const id=parseInt(req.params.id);
  const row=(db.issues[tab]||[]).find(r=>r.id===id);
  if (row&&row.images) row.images.forEach(f=>{try{fs.unlinkSync(path.join(UPLOADS,f));}catch{}});
  db.issues[tab]=(db.issues[tab]||[]).filter(r=>r.id!==id);
  saveData(db); res.json({ok:true});
});

app.post('/api/issues/:tab/:id/images', imgUpload.array('images',20), (req, res) => {
  const tab=decodeURIComponent(req.params.tab); const id=parseInt(req.params.id);
  const row=(db.issues[tab]||[]).find(r=>r.id===id);
  if (!row) return res.status(404).json({error:'Not found'});
  if (!row.images) row.images=[];
  row.images.push(...req.files.map(f=>f.filename));
  saveData(db); res.json({ok:true,images:row.images});
});

app.delete('/api/issues/:tab/:id/images/:filename', (req, res) => {
  const tab=decodeURIComponent(req.params.tab); const id=parseInt(req.params.id);
  const row=(db.issues[tab]||[]).find(r=>r.id===id);
  if (!row) return res.status(404).json({error:'Not found'});
  row.images=(row.images||[]).filter(f=>f!==req.params.filename);
  try{fs.unlinkSync(path.join(UPLOADS,req.params.filename));}catch{}
  saveData(db); res.json({ok:true});
});

app.post('/api/import/:tab', xlsUpload.single('file'), (req, res) => {
  const tab=decodeURIComponent(req.params.tab);
  try {
    const wb=XLSX.read(req.file.buffer,{type:'buffer',cellDates:true});
    const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});
    if (!db.issues[tab]) db.issues[tab]=[];
    let added=0;
    const fmt=v=>{if(!v)return'';if(v instanceof Date)return v.toISOString().slice(0,10);const s=String(v).trim();const m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:s;};
    for (const row of rows) {
      const id=db.nextId[tab]||1;
      db.issues[tab].push({id,part:String(row['Part']||'').trim(),priority:String(row['Priority']||'Normal').trim(),status:String(row['Status']||'PENDING').trim(),issueEN:String(row['Issue (EN)']||row['Issue']||'').trim(),issueTH:String(row['Issue (TH)']||'').trim(),issueLA:String(row['Issue (LA)']||'').trim(),start:fmt(row['Start Date']),end:fmt(row['End Date']),doneDate:fmt(row['Done Date']),devBy:String(row['Dev By']||'').trim(),fixedBy:String(row['Fixed By']||'').trim(),remark:String(row['Remark']||'').trim(),images:[]});
      db.nextId[tab]=id+1; added++;
    }
    saveData(db); res.json({ok:true,added});
  } catch(e){res.status(400).json({error:e.message});}
});

// ── Auth API ──────────────────────────────────────────────────────────────────
if (!db.adminCreds) { db.adminCreds={username:'admin',password:'123'}; saveData(db); }

app.post('/api/auth/login', (req,res) => {
  const {username,password}=req.body;
  const uid=String(username||'').trim().toLowerCase();
  // 1) master admin (legacy adminCreds)
  if(username===db.adminCreds.username&&password===db.adminCreds.password)
    return res.json({ok:true,role:'admin',name:db.adminCreds.username,tabs:null});
  // 2) per-user login — match by email OR name, with password set
  const u=(db.users||[]).find(u=>
    u.password && String(u.password)===String(password) &&
    ((u.email&&u.email.toLowerCase()===uid)||(u.name&&u.name.toLowerCase()===uid))
  );
  if(u) return res.json({ok:true,id:u.id,role:u.role||'viewer',name:u.name,tabs:u.tabs||{}});
  res.status(401).json({ok:false,error:'ຊື່ຜູ້ໃຊ້ ຫຼື ລະຫັດຜ່ານຜິດ'});
});

app.put('/api/auth/password', (req,res) => {
  const {username,password}=req.body;
  if(!username||!password) return res.status(400).json({error:'Missing fields'});
  db.adminCreds={username,password}; saveData(db); res.json({ok:true});
});

app.get('/api/auth/credentials', (req,res) => res.json({username:db.adminCreds.username}));

// ── User APIs ─────────────────────────────────────────────────────────────────
// Never leak passwords to the client — expose a hasPassword flag instead.
function safeUser(u){ const {password,...rest}=u; return {...rest,hasPassword:!!password}; }

app.get('/api/users', (req, res) => res.json((db.users||[]).map(safeUser)));

app.post('/api/users', (req, res) => {
  const { name, email, role, tabs, password } = req.body;
  if (!name||!email) return res.status(400).json({error:'name and email required'});
  const isAdmin = role==='admin';
  const tabPerms = tabs || {};
  (db.tabs||[]).forEach(t => { if(!tabPerms[t]) tabPerms[t]={read:true,create:isAdmin,write:isAdmin,delete:isAdmin}; });
  const user={id:db.nextUserId||1,name,email,role:role||'viewer',tabs:tabPerms,password:password||''};
  db.nextUserId=(db.nextUserId||1)+1;
  db.users.push(user);
  saveData(db); res.json(safeUser(user));
});

app.put('/api/users/:id', (req, res) => {
  const id=parseInt(req.params.id);
  const idx=db.users.findIndex(u=>u.id===id);
  if (idx===-1) return res.status(404).json({error:'Not found'});
  const body={...req.body};
  // empty/undefined password on update = keep existing password
  if(body.password===undefined||body.password==='') delete body.password;
  db.users[idx]={...db.users[idx],...body,id};
  saveData(db); res.json(safeUser(db.users[idx]));
});

app.delete('/api/users/:id', (req, res) => {
  db.users=db.users.filter(u=>u.id!==parseInt(req.params.id));
  saveData(db); res.json({ok:true});
});

app.listen(PORT, ()=>console.log(`Centralize Retail Issue Tracker → http://localhost:${PORT}`));
