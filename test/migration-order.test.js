const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const model = fs.readFileSync(path.join(__dirname, '..', 'src', 'models', 'trackerModel.js'), 'utf8');

test('company indexes are created only after legacy company columns exist', () => {
  const alterCompany = model.indexOf("ALTER TABLE issues ADD COLUMN IF NOT EXISTS company");
  const companyIndex = model.indexOf("CREATE INDEX IF NOT EXISTS idx_issues_company_tab");

  assert.ok(alterCompany >= 0, 'issues company migration should exist');
  assert.ok(companyIndex > alterCompany, 'company index should run after company column migration');
});
