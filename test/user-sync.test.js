const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { normalizeEmployee } = require('../src/services/sqlServerSync');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const controller = fs.readFileSync(path.join(root, 'src', 'controllers', 'trackerController.js'), 'utf8');
const routes = fs.readFileSync(path.join(root, 'src', 'routes', 'apiRoutes.js'), 'utf8');

test('SQL employee rows map emp_no to username and password identity', () => {
  const employee = normalizeEmployee({ emp_no: ' E001 ', emp_nm: 'Snoh', co_cd: 'LOD', dept_nm: 'IT', stat_bc: 'Working', email: 'snoh@example.com' });
  assert.deepEqual(employee, { username: 'E001', name: 'Snoh', employeeName4: '', company: 'LOD', email: 'snoh@example.com', department: 'IT', position: '', status: 'Working' });
});

test('user synchronization exposes admin-only preview and sync routes', () => {
  assert.match(routes, /router\.get\('\/users\/sync\/preview', controller\.previewSyncUsers\)/);
  assert.match(routes, /router\.get\('\/users\/sync\/filter-options', controller\.syncFilterOptions\)/);
  assert.match(routes, /router\.post\('\/users\/sync', controller\.syncUsers\)/);
  assert.match(controller, /if \(!actor \|\| !actor\.full\) return res\.status\(403\)\.json\(\{ error: 'ADMIN_REQUIRED' \}\)/);
  assert.match(controller, /const password = employee\.username/);
  assert.match(controller, /const filters = body\.filters \|\| \{\}/);
  assert.match(controller, /lower\(username\)=ANY\(\$1::text\[\]\)/);
  assert.match(html, /body:JSON\.stringify\(\{usernames,filters/);
  assert.match(controller, /lower\(username\)=\$2/);
});

test('user management includes the synchronize popup and permission controls', () => {
  assert.match(html, /onclick="openSyncUsers\(\)"/);
  assert.match(html, /id="syncUsersModal"/);
  assert.match(html, /id="sync-company-toggle"/);
  assert.match(html, /id="sync-department-toggle"/);
  assert.match(html, /id="sync-position-toggle"/);
  assert.match(html, /id="sync-status-toggle"/);
  assert.match(html, /id="sync-filter-emp-no"/);
  assert.match(html, /id="sync-filter-emp-nm"/);
  assert.match(html, /sync-company-menu/);
  assert.match(html, /sync-department-menu/);
  assert.match(html, /function updateSyncDepartments\(companies\)/);
  assert.match(html, /departmentsByCompany/);
  assert.match(html, /function syncTabCompanyVisibility\(\)/);
  assert.match(html, /onchange="syncPermForm\(\)"/);
  assert.match(html, /id="sync_all_companies"/);
  assert.match(html, /function toggleAllSyncCompanies\(checked\)/);
  assert.match(html, /id="sync_all_read"/);
  assert.match(html, /id="sync_all_create"/);
  assert.match(html, /id="sync_all_write"/);
  assert.match(html, /id="sync_all_delete"/);
  assert.match(html, />Load from ERP<\/button>/);
  assert.match(html, /id="user-search"/);
  assert.match(html, /u\.username,u\.name,u\.email,u\.role/);
  assert.match(html, /sync-position-menu/);
  assert.match(html, /sync-status-menu/);
  assert.match(html, /id="sync_ar_submitter"/);
  assert.match(html, /id="syncPermBody"/);
  assert.match(html, /id="syncUserBody"/);
  assert.match(html, /<th>Company<\/th><th>Department<\/th><th>Position<\/th><th>emp_no<\/th><th>Name<\/th><th>Email<\/th><th>Status<\/th>/);
  assert.match(html, /esc\(u\.position\).*esc\(u\.username\).*esc\(u\.name\).*esc\(u\.email\).*esc\(u\.status\)/);
  assert.match(html, /if\(!syncEmployees\.length\)\{\s*await loadSyncUsers\(\);/);
  assert.match(html, /<th>User<\/th><th>Name<\/th><th>Email<\/th>/);
  assert.match(html, /esc\(u\.username\|\|u\.name\).*esc\(u\.name\)/);
  assert.match(html, /id="u-username"/);
  assert.match(html, /const payload=\{username,name,email/);
  assert.match(html, /values\.join\(', '\)/);
  assert.match(html, /setSyncFilterDefault\('status','Working'\)/);
  assert.match(html, /application\/pdf/);
});
