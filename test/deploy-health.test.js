const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('deploy exposes and checks an application health endpoint', () => {
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const routes = fs.readFileSync(path.join(root, 'src', 'routes', 'apiRoutes.js'), 'utf8');
  const controller = fs.readFileSync(path.join(root, 'src', 'controllers', 'trackerController.js'), 'utf8');
  const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
  const compose = fs.readFileSync(path.join(root, 'docker-compose.yml'), 'utf8');

  assert.match(server, /createApp/);
  assert.match(routes, /router\.get\('\/health'/);
  assert.match(controller, /SELECT 1/);
  assert.match(dockerfile, /HEALTHCHECK/);
  assert.match(dockerfile, /\/api\/health/);
  assert.match(dockerfile, /COPY src \.\/src/);
  assert.match(compose, /healthcheck:/);
  assert.match(compose, /\/api\/health/);
});

test('app serves browser dependencies locally for fast first load', () => {
  const app = fs.readFileSync(path.join(root, 'src', 'app.js'), 'utf8');

  assert.match(app, /\/vendor\/xlsx\.full\.min\.js/);
  assert.match(app, /xlsx\/dist\/xlsx\.full\.min\.js/);
});
