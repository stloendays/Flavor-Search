'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createApp, createPool } = require('../app');

async function serve(t, pool) {
  const server = createApp(pool).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  return 'http://127.0.0.1:' + server.address().port;
}

const flavor = { name_en: 'Loquat', name_cn: '枇杷', description: 'Example', image_url: '/images/loquat.jpg' };
function fakePool(options = {}) {
  const calls = [];
  const pool = {
    calls,
    async query(sql) {
      calls.push([sql, []]);
      if (options.offline) throw Object.assign(new Error('private connection info'), { code: 'ECONNREFUSED' });
      return [[{ one: 1 }]];
    },
    async execute(sql, params) {
      calls.push([sql, params]);
      if (options.offline) throw new Error('private database info');
      if (sql.includes('FROM flavors ')) return [options.notFound ? [] : [flavor]];
      if (sql.includes('flavor_sql_fields')) return [[{ field_name: 'name', field_type: 'VARCHAR', description: 'Name' }]];
      if (sql.includes('flavor_properties')) return [[{ property_name: 'Aroma', property_value: 'Medium' }]];
      throw new Error('Unexpected SQL: ' + sql);
    }
  };
  return pool;
}

test('health remains live when database is offline; readiness returns 503', async t => {
  const url = await serve(t, fakePool({ offline: true }));
  const health = await fetch(url + '/api/health');
  assert.equal(health.status, 200);
  assert.equal((await health.json()).status, 'ok');
  const ready = await fetch(url + '/api/ready');
  assert.equal(ready.status, 503);
  assert.deepEqual(await ready.json(), { status: 'unavailable', error: 'Database unavailable' });
});

test('ready checks the pool and flavor response preserves frontend contract', async t => {
  const pool = fakePool();
  const url = await serve(t, pool);
  assert.equal((await fetch(url + '/api/ready')).status, 200);
  const result = await fetch(url + '/api/flavors/loquat');
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), {
    nameEn: 'Loquat', nameCn: '枇杷', description: 'Example',
    image: '/images/loquat.jpg',
    sqlInfo: [{ field: 'name', type: 'VARCHAR', description: 'Name' }],
    flavorData: [{ name: 'Aroma', value: 'Medium' }]
  });
  assert.equal(pool.calls.length, 4);
  assert.ok(pool.calls.slice(1).every(([sql, params]) => sql.includes('?') && params[0] === 'loquat'));
});

test('missing flavor, invalid parameter and unknown API route return appropriate errors', async t => {
  const pool = fakePool({ notFound: true });
  const url = await serve(t, pool);
  assert.equal((await fetch(url + '/api/flavors/missing')).status, 404);
  assert.equal((await fetch(url + '/api/flavors/' + 'a'.repeat(51))).status, 400);
  assert.equal((await fetch(url + '/api/not-a-route')).status, 404);
  assert.equal(pool.calls.length, 1);
});

test('database errors do not leak internal details to clients', async t => {
  const url = await serve(t, fakePool({ offline: true }));
  const response = await fetch(url + '/api/flavors/loquat');
  assert.equal(response.status, 500);
  const body = await response.json();
  assert.deepEqual(body, { error: '数据库查询失败' });
});

test('real MySQL schema, idempotent seed and API', { skip: process.env.RUN_DB_INTEGRATION !== '1' }, async t => {
  const pool = createPool();
  t.after(() => pool.end());
  for (const [table, expected] of Object.entries({ flavors: 3, flavor_sql_fields: 15, flavor_properties: 12 })) {
    const [rows] = await pool.query('SELECT COUNT(*) AS total FROM ' + table);
    assert.equal(Number(rows[0].total), expected, table);
  }
  const url = await serve(t, pool);
  assert.equal((await fetch(url + '/api/ready')).status, 200);
  const response = await fetch(url + '/api/flavors/loquat');
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.nameEn, 'Loquat');
  assert.equal(data.sqlInfo.length, 5);
  assert.equal(data.flavorData.length, 4);
});
