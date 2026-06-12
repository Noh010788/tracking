function tabIssueCount(issues, tab) {
  return ((issues || {})[tab] || []).length;
}

function canManageTab({ issues, tab }) {
  return tabIssueCount(issues, tab) === 0
    ? { ok: true }
    : { ok: false, reason: 'TAB_NOT_EMPTY' };
}

function tabKey(company, name) {
  return `${company || ''}::${name || ''}`;
}

function tabNameFromKey(key) {
  return String(key || '').split('::').slice(1).join('::') || String(key || '');
}

function tabCompanyFromKey(key) {
  return String(key || '').includes('::') ? String(key || '').split('::')[0] : '';
}

function tabsForCompany(tabs, company) {
  if (!company) return tabs || [];
  return (tabs || []).filter(tab => (tab.company || '') === company);
}

function renameTabInUserPerms(perms, oldName, newName) {
  const source = perms || {};
  const next = {};
  for (const [tab, value] of Object.entries(source)) {
    next[tab === oldName ? newName : tab] = value;
  }
  return next;
}

module.exports = {
  canManageTab,
  tabKey,
  tabNameFromKey,
  tabCompanyFromKey,
  tabsForCompany,
  renameTabInUserPerms,
};
