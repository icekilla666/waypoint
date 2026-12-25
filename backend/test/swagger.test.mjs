import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { test } from 'node:test';

if (!process.env.TEST_DATABASE_URL)
  throw new Error(
    'Для интеграционных тестов нужна отдельная TEST_DATABASE_URL',
  );
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(32).toString('hex');

const require = createRequire(import.meta.url);
const { createApp } = require('../dist/create-app.js');
const { SESSION_COOKIE } = require('../dist/auth/session.constants.js');
const { operations } = require('../dist/swagger/operations.js');

test('Swagger описывает все операции Waypoint', async (context) => {
  const app = await createApp({ logger: false });
  context.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${app.getHttpServer().address().port}/api`;
  const page = await fetch(base + '/docs');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /swagger-ui-init\.js/);
  const response = await fetch(base + '/docs-json');
  assert.equal(response.status, 200);
  const { paths, components } = await response.json();
  const ids = [];
  for (const [path, methods] of Object.entries(paths)) {
    assert.ok(path.startsWith('/api/'));
    for (const operation of Object.values(methods)) {
      ids.push(operation.operationId);
      assert.ok(operation.summary, path);
      assert.deepEqual(
        operation.parameters
          .filter((p) => p.in === 'path' && p.required)
          .map((p) => p.name),
        [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1]),
      );
      for (const [status, result] of Object.entries(operation.responses)) {
        assert.ok(result.description, path);
        if (status === '204') assert.equal(result.content, undefined);
        else if (path.includes('/tiles/') && status === '200')
          assert.equal(result.content['image/png'].schema.format, 'binary');
        else {
          const ref = result.content['application/json'].schema.$ref;
          assert.ok(components.schemas[ref.split('/').at(-1)], ref);
        }
      }
    }
  }
  assert.deepEqual(ids.sort(), Object.keys(operations).sort());
  const session = components.securitySchemes.session;
  assert.equal(session.in, 'cookie');
  assert.equal(session.name, SESSION_COOKIE);
  const login = paths['/api/auth/login'].post;
  assert.deepEqual(login.security, []);
  assert.ok(login.responses[200].headers['Set-Cookie']);
  assert.deepEqual(paths['/api/places'].get.security, []);
  assert.deepEqual(paths['/api/auth/me'].get.security, [{ session: [] }]);
  const remove = paths['/api/trips/{id}'].delete;
  assert.deepEqual(
    remove.requestBody.content['application/json'].schema.required,
    ['updatedAt'],
  );
  assert.ok(remove.responses[409]);
  const route = paths['/api/trips/{tripId}/map/days/{date}/route'].get;
  assert.deepEqual(
    route.parameters
      .filter((p) => p.in === 'query' && p.required)
      .map((p) => p.name),
    ['mode', 'updatedAt'],
  );
});
