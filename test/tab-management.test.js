const test = require('node:test');
const assert = require('node:assert/strict');

const {
  canManageTab,
  tabKey,
  tabNameFromKey,
  tabsForCompany,
  renameTabInUserPerms,
} = require('../tab-management');

test('canManageTab only allows empty tabs', () => {
  assert.equal(canManageTab({ issues: { Store: [] }, tab: 'Store' }).ok, true);
  assert.equal(canManageTab({ issues: { Store: [{ id: 1 }] }, tab: 'Store' }).ok, false);
  assert.equal(canManageTab({ issues: { Store: [{ id: 1 }] }, tab: 'Store' }).reason, 'TAB_NOT_EMPTY');
});

test('renameTabInUserPerms moves permissions from old tab to new tab', () => {
  const perms = {
    Store: { read: true, create: false, write: false, delete: false },
    Other: { read: true, create: true, write: true, delete: false },
  };

  assert.deepEqual(renameTabInUserPerms(perms, 'Store', 'Retail'), {
    Retail: { read: true, create: false, write: false, delete: false },
    Other: { read: true, create: true, write: true, delete: false },
  });
});

test('tabsForCompany returns only tabs for the selected company', () => {
  const tabs = [
    { name: 'Supply Chain', company: 'LOD' },
    { name: 'Store', company: 'LOD' },
    { name: 'IT', company: 'CR' },
  ];

  assert.deepEqual(tabsForCompany(tabs, 'LOD').map(t => t.name), ['Supply Chain', 'Store']);
  assert.deepEqual(tabsForCompany(tabs, 'CR').map(t => t.name), ['IT']);
});

test('tabKey scopes same tab names by company', () => {
  assert.equal(tabKey('LOD', 'Store'), 'LOD::Store');
  assert.equal(tabNameFromKey('LOD::Store'), 'Store');
});
