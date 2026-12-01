const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDb = path.join(os.tmpdir(), `greenloop-test-${Date.now()}.json`);
process.env.GREENLOOP_DB_PATH = tempDb;
process.env.GREENLOOP_SESSION_SECRET = 'test-secret-key-minimum-32-characters-long';

const { createServer } = require('../server');

test('GreenLoop API: health, register, login, report, deposit, points', async (t) => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  t.after(() => {
    server.close();
    if (fs.existsSync(tempDb)) fs.unlinkSync(tempDb);
  });

  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.ok, true);

  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Budi', email: 'budi@test.id', password: 'password123' })
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  assert.ok(regData.token);
  assert.equal(regData.user.points, 40);

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'budi@test.id', password: 'password123' })
  });
  assert.equal(loginRes.status, 200);
  const loginData = await loginRes.json();
  const token = loginData.token;

  const repRes = await fetch(`${baseUrl}/api/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ title: 'Sampah Menumpuk', location: 'Jl. Sudirman' })
  });
  assert.equal(repRes.status, 201);

  const depRes = await fetch(`${baseUrl}/api/deposits`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ partner_id: 1, category_id: 1, weight_kg: 5 })
  });
  assert.equal(depRes.status, 201);
  const depData = await depRes.json();
  assert.equal(depData.deposit.points_earned, 50);
  assert.equal(depData.user.points, 90);
});
