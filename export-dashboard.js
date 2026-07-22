const ExcelJS = require('exceljs');

const STATUS_KEYS = ['PENDING', 'IN PROGRESS', 'DONE', 'CANCELLED'];
const PRIORITY_KEYS = ['Urgent', 'Normal', 'Low'];
const ISSUE_HEADERS = [
  'No',
  'Company',
  'Category',
  'Part',
  'Priority',
  'Status',
  'Progress %',
  'Issue (EN)',
  'Issue (TH)',
  'Issue (LA)',
  'Start Date',
  'End Date',
  'Done Date',
  'Test Date',
  'Requester',
  'Work By',
  'Confirm By',
  'Remark',
];

function companyAllowed(issue, options = {}) {
  const allowed = options.allowedCompanies;
  if (!allowed || !allowed.length) return true;
  return allowed.includes(issue.company || '');
}

function tabCompany(data, tab) {
  return data.tabMeta && data.tabMeta[tab] ? data.tabMeta[tab].company || '' : '';
}

function tabName(data, tab) {
  if (data.tabMeta && data.tabMeta[tab]) return data.tabMeta[tab].name || tab;
  return String(tab || '').split('::').slice(1).join('::') || tab;
}

function tabAllowed(data, tab, options = {}) {
  const allowed = options.allowedCompanies;
  if (!allowed || !allowed.length) return true;
  const company = tabCompany(data, tab);
  if (company) return allowed.includes(company);
  const rows = (data.issues && data.issues[tab]) || [];
  return rows.some((issue) => companyAllowed(issue, options));
}

function tabDisplayName(data, tab) {
  const company = tabCompany(data, tab);
  const name = tabName(data, tab);
  return company ? `${company} / ${name}` : name;
}

function tabSheetName(data, tab) {
  const company = tabCompany(data, tab);
  const name = tabName(data, tab);
  return company ? `${company} - ${name}` : name;
}

function emptyCounts(keys) {
  return Object.fromEntries(keys.map((key) => [key, 0]));
}

function inc(obj, key) {
  if (!key) return;
  obj[key] = (obj[key] || 0) + 1;
}

function ranked(obj) {
  return Object.entries(obj)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function buildDashboardStats(data, options = {}) {
  const tabs = (data.tabs || Object.keys(data.issues || {})).filter((tab) => tabAllowed(data, tab, options));
  const status = emptyCounts(STATUS_KEYS);
  const priority = emptyCounts(PRIORITY_KEYS);
  const dev = {};
  const fixed = {};
  let total = 0;

  const perTab = tabs.map((tab) => {
    const rows = ((data.issues && data.issues[tab]) || []).filter((issue) => companyAllowed(issue, options));
    const row = { tab, displayTab: tabDisplayName(data, tab), total: rows.length, ...emptyCounts(STATUS_KEYS), Urgent: 0 };
    rows.forEach((issue) => {
      total += 1;
      if (status[issue.status] !== undefined) status[issue.status] += 1;
      if (priority[issue.priority] !== undefined) priority[issue.priority] += 1;
      if (row[issue.status] !== undefined) row[issue.status] += 1;
      if (issue.priority === 'Urgent') row.Urgent += 1;
      inc(dev, issue.devBy);
      inc(fixed, issue.fixedBy);
    });
    return row;
  });

  const open = status.PENDING + status['IN PROGRESS'];
  const donePct = total ? Math.round((status.DONE / total) * 100) : 0;
  return {
    tabs,
    total,
    open,
    donePct,
    status,
    priority,
    perTab,
    topDev: ranked(dev).slice(0, 8),
    topFixed: ranked(fixed).slice(0, 8),
  };
}

function argb(hex) {
  return `FF${hex.replace('#', '').toUpperCase()}`;
}

function fill(cell, color) {
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(color) } };
}

function border(cell, color = 'DAD6CE') {
  const line = { style: 'thin', color: { argb: argb(color) } };
  cell.border = { top: line, left: line, bottom: line, right: line };
}

function styleTitle(cell) {
  cell.font = { bold: true, size: 18, color: { argb: argb('#202124') } };
  cell.alignment = { vertical: 'middle' };
}

function styleLabel(cell) {
  cell.font = { bold: true, size: 9, color: { argb: argb('#8E8A83') } };
  cell.alignment = { horizontal: 'center', vertical: 'middle' };
}

function styleNumber(cell, color = '#202124') {
  cell.font = { bold: true, size: 18, color: { argb: argb(color) } };
  cell.alignment = { horizontal: 'center', vertical: 'middle' };
}

function styleHeaderRow(row) {
  row.eachCell((cell) => {
    fill(cell, '#EEEDE9');
    cell.font = { bold: true, size: 10, color: { argb: argb('#8E8A83') } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    border(cell);
  });
}

function addMetric(ws, col, title, value, bg, color) {
  const label = ws.getCell(3, col);
  const number = ws.getCell(4, col);
  label.value = title;
  number.value = value;
  fill(label, bg);
  fill(number, bg);
  styleLabel(label);
  styleNumber(number, color);
  border(label, bg);
  border(number, bg);
}

function addTopList(ws, startRow, startCol, title, rows, color) {
  ws.mergeCells(startRow, startCol, startRow, startCol + 2);
  const titleCell = ws.getCell(startRow, startCol);
  titleCell.value = title;
  titleCell.font = { bold: true, size: 10, color: { argb: argb('#8E8A83') } };
  titleCell.alignment = { vertical: 'middle' };

  const max = rows.length ? rows[0].count : 1;
  for (let i = 0; i < Math.max(rows.length, 1); i += 1) {
    const excelRow = startRow + 2 + i;
    const item = rows[i];
    ws.getCell(excelRow, startCol).value = item ? item.name : 'No data';
    ws.getCell(excelRow, startCol + 1).value = item ? item.count : '';
    ws.getCell(excelRow, startCol + 2).value = item ? item.count / max : '';
    ws.getCell(excelRow, startCol + 2).numFmt = '0%';
    ws.getCell(excelRow, startCol + 2).font = { color: { argb: argb(color) } };
  }
}

function safeSheetName(name, used) {
  const base = String(name || 'Sheet').replace(/[\[\]*?:/\\]/g, ' ').slice(0, 31).trim() || 'Sheet';
  let candidate = base;
  let i = 2;
  while (used.has(candidate)) {
    const suffix = ` ${i}`;
    candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    i += 1;
  }
  used.add(candidate);
  return candidate;
}

function addDashboardSheet(workbook, stats) {
  const ws = workbook.addWorksheet('Dashboard', {
    views: [{ showGridLines: false }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  ws.columns = [
    { width: 18 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
  ];

  ws.mergeCells('A1:G1');
  ws.getCell('A1').value = 'Issue Tracker Dashboard';
  styleTitle(ws.getCell('A1'));
  ws.getRow(1).height = 28;

  addMetric(ws, 1, 'Total Issues', stats.total, '#EEEDE9', '#202124');
  addMetric(ws, 2, 'Open', stats.open, '#FFF3C4', '#9A4A12');
  addMetric(ws, 3, 'Done', stats.status.DONE, '#C8F3DC', '#0B6E57');
  addMetric(ws, 4, 'Completion', `${stats.donePct}%`, '#D7E6FA', '#2451C7');

  const statusRow = ws.getRow(7);
  statusRow.values = [
    'Status',
    stats.status.PENDING,
    stats.status['IN PROGRESS'],
    stats.status.DONE,
    stats.status.CANCELLED,
  ];
  ['A7', 'B7', 'C7', 'D7', 'E7'].forEach((addr) => {
    const cell = ws.getCell(addr);
    cell.font = { bold: true, color: { argb: argb('#202124') } };
    cell.alignment = { horizontal: 'center' };
  });
  fill(ws.getCell('B7'), '#FFF3C4');
  fill(ws.getCell('C7'), '#D7E6FA');
  fill(ws.getCell('D7'), '#C8F3DC');
  fill(ws.getCell('E7'), '#E9EAEE');

  const priorityRow = ws.getRow(9);
  priorityRow.values = ['Priority', stats.priority.Urgent, stats.priority.Normal, stats.priority.Low];
  ['A9', 'B9', 'C9', 'D9'].forEach((addr) => {
    const cell = ws.getCell(addr);
    cell.font = { bold: true, color: { argb: argb('#202124') } };
    cell.alignment = { horizontal: 'center' };
  });
  fill(ws.getCell('B9'), '#F8DCDC');
  fill(ws.getCell('C9'), '#E7F3FA');
  fill(ws.getCell('D9'), '#E7F6EC');

  ws.getRow(13).values = ['Tab', 'Total', 'Pending', 'In Progress', 'Done', 'Cancelled', 'Urgent'];
  styleHeaderRow(ws.getRow(13));
  stats.perTab.forEach((row, idx) => {
    const r = ws.getRow(14 + idx);
    r.values = [row.displayTab || row.tab, row.total, row.PENDING, row['IN PROGRESS'], row.DONE, row.CANCELLED, row.Urgent];
    r.eachCell((cell, col) => {
      cell.alignment = { horizontal: col === 1 ? 'left' : 'center', vertical: 'middle' };
      if (col === 1 || col === 2) cell.font = { bold: true };
      border(cell, 'E5E1D9');
    });
  });

  const topStart = 16 + stats.perTab.length;
  addTopList(ws, topStart, 1, 'Top Work By', stats.topDev, '#2F60E8');
  addTopList(ws, topStart, 5, 'Top Confirm By', stats.topFixed, '#2F60E8');
  ws.views = [{ state: 'frozen', ySplit: 1, showGridLines: false }];
  return ws;
}

function addIssueSheet(workbook, tab, issues, usedNames) {
  const ws = workbook.addWorksheet(safeSheetName(tab, usedNames), {
    views: [{ state: 'frozen', ySplit: 1 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.columns = [
    { width: 8 },
    { width: 16 },
    { width: 18 },
    { width: 18 },
    { width: 12 },
    { width: 14 },
    { width: 12 },
    { width: 42 },
    { width: 42 },
    { width: 42 },
    { width: 13 },
    { width: 13 },
    { width: 13 },
    { width: 13 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 45 },
  ];
  ws.addRow(ISSUE_HEADERS);
  styleHeaderRow(ws.getRow(1));

  issues.forEach((issue, index) => {
    const row = ws.addRow([
      issue.id || index + 1,
      issue.company || '',
      issue.category || '',
      issue.part || '',
      issue.priority || '',
      issue.status || '',
      issue.progress || 0,
      issue.issueEN || '',
      issue.issueTH || '',
      issue.issueLA || '',
      issue.start || '',
      issue.end || '',
      issue.doneDate || '',
      issue.testDate || '',
      issue.requester || '',
      issue.devBy || '',
      issue.fixedBy || '',
      issue.remark || '',
    ]);
    row.eachCell((cell, col) => {
      cell.alignment = { vertical: 'top', wrapText: col >= 6 };
      border(cell, 'E5E1D9');
    });
  });
  ws.autoFilter = { from: 'A1', to: 'R1' };
  return ws;
}

async function createDashboardWorkbookBuffer(data, options = {}) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Issue Tracker';
  workbook.created = new Date();
  const stats = buildDashboardStats(data, options);
  addDashboardSheet(workbook, stats);

  const usedNames = new Set(['Dashboard']);
  stats.tabs.forEach((tab) => {
    const issues = ((data.issues && data.issues[tab]) || []).filter((issue) => companyAllowed(issue, options));
    addIssueSheet(workbook, tabSheetName(data, tab), issues, usedNames);
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

module.exports = {
  buildDashboardStats,
  createDashboardWorkbookBuffer,
};
