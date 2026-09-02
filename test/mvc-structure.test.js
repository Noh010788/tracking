const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('server is organized into MVC-style modules', () => {
  const expectedFiles = [
    'src/app.js',
    'src/config/database.js',
    'src/config/paths.js',
    'src/config/session.js',
    'src/config/uploads.js',
    'src/controllers/trackerController.js',
    'src/models/trackerModel.js',
    'src/routes/apiRoutes.js',
    'src/services/telegramService.js',
    'src/services/sqlServerSync.js',
  ];

  for (const file of expectedFiles) {
    assert.equal(fs.existsSync(path.join(root, file)), true, `${file} should exist`);
  }

  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  assert.match(server, /require\('\.\/src\/app'\)/);
  assert.doesNotMatch(server, /app\.(get|post|put|delete)\('/);
});

test('task history is persisted and exposed through the issue history endpoint', () => {
  const model = fs.readFileSync(path.join(root, 'src', 'models', 'trackerModel.js'), 'utf8');
  const controller = fs.readFileSync(path.join(root, 'src', 'controllers', 'trackerController.js'), 'utf8');
  const routes = fs.readFileSync(path.join(root, 'src', 'routes', 'apiRoutes.js'), 'utf8');

  assert.match(model, /CREATE TABLE IF NOT EXISTS task_history/);
  assert.match(model, /changed_fields JSONB/);
  assert.match(model, /old_value JSONB/);
  assert.match(model, /new_value JSONB/);
  assert.match(model, /created_at TIMESTAMPTZ/);
  assert.match(controller, /recordTaskHistory/);
  assert.match(controller, /getTaskHistory/);
  assert.match(routes, /router\.get\('\/issues\/:tab\/:id\/history', controller\.getTaskHistory\)/);
});
