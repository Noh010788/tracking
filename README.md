# KöKKOK Issue Tracker — Odoo 18

Web app ສຳລັບ track issues ຂອງ Odoo 18 implementation.

## ຕິດຕັ້ງ & ລັນ

```bash
npm install
node server.js
```

ເປີດ browser: **http://localhost:3005**

## Features
- 4 Main Tabs: Supply Chain, Store, DC (WMS), Accounting
- ເພີ່ມ / ແກ້ໄຂ / ລຶບ issue ໄດ້
- Inline editing ໃນ table
- Dynamic Parts / Priorities / Statuses (⚙ Manage Options)
- ເພີ່ມ Tab ໃໝ່ໄດ້
- Import Excel (.xlsx / .xls)
- Download Template Excel

## ໂຄງສ້າງໄຟລ໌
```
issue-tracker/
├── server.js        ← Express API + static server
├── data.json        ← ຂໍ້ມູນ (auto-created)
├── package.json
└── public/
    └── index.html   ← Frontend
```

## API Endpoints
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/data | ດຶງທຸກຂໍ້ມູນ |
| GET | /api/issues/:tab | Issues ຂອງ tab |
| POST | /api/issues/:tab | ເພີ່ມ issue |
| PUT | /api/issues/:tab/:id | ແກ້ໄຂ issue |
| DELETE | /api/issues/:tab/:id | ລຶບ issue |
| PUT | /api/options | ອັບເດດ options |
| POST | /api/tabs | ເພີ່ມ tab |
| POST | /api/import/:tab | Import Excel |

## Deploy (PM2)
```bash
npm install -g pm2
pm2 start server.js --name issue-tracker
pm2 save
```
