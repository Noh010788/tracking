const test = require('node:test');
const assert = require('node:assert/strict');

const {
  buildDashboardStats,
  createDashboardWorkbookBuffer,
} = require('../export-dashboard');

const sampleData = {
  tabs: ['Supply Chain', 'Store'],
  options: {
    parts: {
      'Supply Chain': ['PR PO'],
      Store: ['POS'],
    },
    priorities: ['Urgent', 'Normal', 'Low'],
    statuses: ['PENDING', 'IN PROGRESS', 'DONE', 'CANCELLED'],
  },
  users: [],
  issues: {
    'Supply Chain': [
      {
        id: 1,
        company: 'LOD',
        category: 'Production Issue',
        part: 'PR PO',
        priority: 'Urgent',
        status: 'DONE',
        progress: 100,
        issueEN: 'Completed issue',
        start: '2026-06-01',
        doneDate: '2026-06-02',
        devBy: 'ALEX',
        fixedBy: 'PATOU',
        remark: 'Done',
      },
      {
        id: 2,
        company: 'Kokkok',
        category: 'Change Request',
        part: 'PR PO',
        priority: 'Urgent',
        status: 'PENDING',
        progress: 40,
        issueEN: 'Open issue',
        devBy: 'ALEX',
      },
    ],
    Store: [
      {
        id: 1,
        company: 'LOD',
        category: 'Staging Issue',
        part: 'POS',
        priority: 'Normal',
        status: 'IN PROGRESS',
        issueLA: 'ທົດສອບ',
        fixedBy: 'PATOU',
      },
    ],
  },
};

const scopedCompanyData = {
  tabs: ['LOD::Supply Chain', 'IT HQ::Supply Chain'],
  tabMeta: {
    'LOD::Supply Chain': { company: 'LOD', name: 'Supply Chain' },
    'IT HQ::Supply Chain': { company: 'IT HQ', name: 'Supply Chain' },
  },
  options: sampleData.options,
  users: [],
  issues: {
    'LOD::Supply Chain': [
      { id: 1, company: 'LOD', status: 'DONE', priority: 'Urgent', issueEN: 'LOD issue' },
    ],
    'IT HQ::Supply Chain': [
      { id: 1, company: 'IT HQ', status: 'PENDING', priority: 'Normal', issueEN: 'IT issue' },
    ],
  },
};

test('buildDashboardStats summarizes dashboard metrics', () => {
  const stats = buildDashboardStats(sampleData);

  assert.equal(stats.total, 3);
  assert.equal(stats.open, 2);
  assert.equal(stats.donePct, 33);
  assert.deepEqual(stats.status, {
    PENDING: 1,
    'IN PROGRESS': 1,
    DONE: 1,
    CANCELLED: 0,
  });
  assert.equal(stats.perTab[0].total, 2);
  assert.equal(stats.topDev[0].name, 'ALEX');
  assert.equal(stats.topFixed[0].count, 2);
});

test('buildDashboardStats respects allowed companies for named users', () => {
  const stats = buildDashboardStats(sampleData, { allowedCompanies: ['LOD'] });

  assert.equal(stats.total, 2);
  assert.equal(stats.open, 1);
  assert.equal(stats.perTab[0].total, 1);
  assert.equal(stats.perTab[1].total, 1);
  assert.equal(stats.topDev[0].name, 'ALEX');
});

test('createDashboardWorkbookBuffer creates a styled dashboard workbook', async () => {
  const buffer = await createDashboardWorkbookBuffer(sampleData);
  assert.ok(Buffer.isBuffer(buffer));
  assert.ok(buffer.length > 5000);

  const ExcelJS = require('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const dashboard = workbook.getWorksheet('Dashboard');
  assert.ok(dashboard, 'Dashboard sheet exists');
  assert.equal(dashboard.getCell('A1').value, 'Issue Tracker Dashboard');
  assert.equal(dashboard.getCell('A3').value, 'Total Issues');
  assert.equal(dashboard.getCell('A4').value, 3);
  assert.equal(dashboard.getCell('A13').value, 'Tab');
  assert.equal(dashboard.getCell('A14').value, 'Supply Chain');
  assert.equal(workbook.getWorksheet('Supply Chain').getCell('A1').value, 'No');
  assert.equal(workbook.getWorksheet('Supply Chain').getCell('B1').value, 'Company');
  assert.equal(workbook.getWorksheet('Supply Chain').getCell('G1').value, 'Progress %');
  assert.equal(workbook.getWorksheet('Supply Chain').getCell('P1').value, 'Work By');
  assert.equal(workbook.getWorksheet('Supply Chain').getCell('Q1').value, 'Confirm By');
  assert.equal(workbook.getWorksheet('Supply Chain').getCell('B2').value, 'LOD');
  assert.equal(workbook.getWorksheet('Supply Chain').getCell('G3').value, 40);
});

test('createDashboardWorkbookBuffer filters issue sheets by allowed company', async () => {
  const buffer = await createDashboardWorkbookBuffer(sampleData, { allowedCompanies: ['LOD'] });

  const ExcelJS = require('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const supplyChain = workbook.getWorksheet('Supply Chain');
  assert.equal(workbook.getWorksheet('Dashboard').getCell('A4').value, 2);
  assert.equal(supplyChain.getCell('B2').value, 'LOD');
  assert.equal(supplyChain.getCell('B3').value, null);
});

test('buildDashboardStats filters company-scoped tabs by allowed company', () => {
  const stats = buildDashboardStats(scopedCompanyData, { allowedCompanies: ['LOD'] });

  assert.deepEqual(stats.tabs, ['LOD::Supply Chain']);
  assert.equal(stats.total, 1);
  assert.equal(stats.perTab.length, 1);
});

test('createDashboardWorkbookBuffer uses readable sheet names for company-scoped tabs', async () => {
  const buffer = await createDashboardWorkbookBuffer(scopedCompanyData, { allowedCompanies: ['LOD'] });

  const ExcelJS = require('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  assert.ok(workbook.getWorksheet('LOD - Supply Chain'));
  assert.equal(workbook.getWorksheet('IT HQ - Supply Chain'), undefined);
  assert.equal(workbook.getWorksheet('Dashboard').getCell('A14').value, 'LOD / Supply Chain');
});
