const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { readDb, writeDb, nextId, hashPassword } = require('./src/db');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, 'public');
const SESSION_SECRET = process.env.GREENLOOP_SESSION_SECRET || 'greenloop-dev-secret-change-in-production-32chars';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function createToken(user) {
  const payload = Buffer.from(
    JSON.stringify({ userId: user.id, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const signature = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest();
  let actual;
  try {
    actual = Buffer.from(signature, 'base64url');
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.userId || !data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function getAuthUser(req, db) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const session = verifyToken(token);
  if (!session) return null;
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return user;
}

function sanitizeUser(user) {
  const { password_hash, ...safe } = user;
  return safe;
}

async function handleApi(req, res, pathname) {
  const method = req.method.toUpperCase();
  const db = readDb();

  if (pathname === '/api/health' && method === 'GET') {
    return sendJson(res, 200, { ok: true, service: 'greenloop' });
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const body = await parseBody(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const phone = String(body.phone || '').trim();
    const address = String(body.address || '').trim();

    if (!name || !email || password.length < 6) {
      return sendJson(res, 400, { error: 'Nama, email, dan password (min. 6 karakter) wajib diisi.' });
    }
    if (db.users.some((u) => u.email === email)) {
      return sendJson(res, 409, { error: 'Email sudah terdaftar.' });
    }

    const user = {
      id: nextId(db.users),
      name,
      email,
      password_hash: hashPassword(password),
      phone,
      address,
      role: 'masyarakat',
      points: 40,
      created_at: new Date().toISOString()
    };
    db.users.push(user);
    db.point_histories.push({
      id: nextId(db.point_histories),
      user_id: user.id,
      points_change: 40,
      description: 'Bonus pengguna baru GreenLoop',
      created_at: user.created_at
    });
    writeDb(db);
    return sendJson(res, 201, { token: createToken(user), user: sanitizeUser(user) });
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await parseBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const user = db.users.find((u) => u.email === email);
    if (!user || user.password_hash !== hashPassword(password)) {
      return sendJson(res, 401, { error: 'Email atau password salah.' });
    }
    return sendJson(res, 200, { token: createToken(user), user: sanitizeUser(user) });
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    const user = getAuthUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Sesi tidak valid atau telah berakhir.' });
    return sendJson(res, 200, { user: sanitizeUser(user) });
  }

  if (pathname === '/api/stats' && method === 'GET') {
    const totalWeight = db.deposits.reduce((sum, d) => sum + Number(d.weight_kg || 0), 0);
    return sendJson(res, 200, {
      users_count: db.users.length,
      partners_count: db.partners.length,
      reports_count: db.reports.length,
      deposits_count: db.deposits.length,
      total_weight_kg: Number(totalWeight.toFixed(1))
    });
  }

  if (pathname === '/api/partners' && method === 'GET') {
    return sendJson(res, 200, { partners: db.partners });
  }

  if (pathname === '/api/categories' && method === 'GET') {
    return sendJson(res, 200, { categories: db.categories });
  }

  if (pathname === '/api/reports' && method === 'GET') {
    const user = getAuthUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Silakan masuk terlebih dahulu.' });
    const reports = db.reports.filter((r) => r.user_id === user.id);
    return sendJson(res, 200, { reports });
  }

  if (pathname === '/api/reports' && method === 'POST') {
    const user = getAuthUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Silakan masuk terlebih dahulu.' });
    const body = await parseBody(req);
    const title = String(body.title || '').trim();
    const location = String(body.location || '').trim();
    const category = String(body.category || 'Umum').trim();
    const description = String(body.description || '').trim();
    if (!title || !location) {
      return sendJson(res, 400, { error: 'Judul dan lokasi laporan wajib diisi.' });
    }
    const report = {
      id: nextId(db.reports),
      user_id: user.id,
      title,
      location,
      category,
      description,
      status: 'menunggu',
      created_at: new Date().toISOString()
    };
    db.reports.unshift(report);
    writeDb(db);
    return sendJson(res, 201, { report });
  }

  if (pathname.startsWith('/api/reports/') && method === 'GET') {
    const user = getAuthUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Silakan masuk terlebih dahulu.' });
    const id = Number(pathname.split('/').pop());
    const report = db.reports.find((r) => r.id === id && r.user_id === user.id);
    if (!report) return sendJson(res, 404, { error: 'Laporan tidak ditemukan.' });
    return sendJson(res, 200, { report });
  }

  if (pathname === '/api/deposits' && method === 'GET') {
    const user = getAuthUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Silakan masuk terlebih dahulu.' });
    const deposits = db.deposits.filter((d) => d.user_id === user.id);
    return sendJson(res, 200, { deposits });
  }

  if (pathname === '/api/deposits' && method === 'POST') {
    const user = getAuthUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Silakan masuk terlebih dahulu.' });
    const body = await parseBody(req);
    const partnerId = Number(body.partner_id || 1);
    const categoryId = Number(body.category_id || 1);
    const weightKg = Number(body.weight_kg || 0);
    if (!Number.isFinite(weightKg) || weightKg <= 0) {
      return sendJson(res, 400, { error: 'Berat sampah harus lebih dari 0 kg.' });
    }
    const partner = db.partners.find((p) => p.id === partnerId) || db.partners[0];
    const category = db.categories.find((c) => c.id === categoryId) || db.categories[0];
    const pointsEarned = Math.round(weightKg * category.point_rate);
    const deposit = {
      id: nextId(db.deposits),
      user_id: user.id,
      partner_id: partner.id,
      partner_name: partner.name,
      category_id: category.id,
      category_name: category.name,
      weight_kg: weightKg,
      points_earned: pointsEarned,
      status: 'verified',
      created_at: new Date().toISOString()
    };
    db.deposits.unshift(deposit);
    user.points = (user.points || 0) + pointsEarned;
    db.point_histories.unshift({
      id: nextId(db.point_histories),
      user_id: user.id,
      points_change: pointsEarned,
      description: `Setoran ${category.name} (${weightKg} kg) di ${partner.name}`,
      created_at: deposit.created_at
    });
    writeDb(db);
    return sendJson(res, 201, { deposit, user: sanitizeUser(user) });
  }

  if (pathname.startsWith('/api/deposits/') && method === 'GET') {
    const user = getAuthUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Silakan masuk terlebih dahulu.' });
    const id = Number(pathname.split('/').pop());
    const deposit = db.deposits.find((d) => d.id === id && d.user_id === user.id);
    if (!deposit) return sendJson(res, 404, { error: 'Setoran tidak ditemukan.' });
    return sendJson(res, 200, { deposit });
  }

  if (pathname === '/api/points' && method === 'GET') {
    const user = getAuthUser(req, db);
    if (!user) return sendJson(res, 401, { error: 'Silakan masuk terlebih dahulu.' });
    const histories = db.point_histories.filter((h) => h.user_id === user.id);
    return sendJson(res, 200, { points: user.points || 0, histories });
  }

  return sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' });
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const resolved = path.normalize(path.join(PUBLIC_DIR, safePath));
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.statusCode = 403;
    return res.end('Forbidden');
  }
  fs.readFile(resolved, (err, content) => {
    if (err) {
      res.statusCode = 404;
      return res.end('Not Found');
    }
    const ext = path.extname(resolved).toLowerCase();
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
    res.end(content);
  });
}

function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      if (url.pathname.startsWith('/api/')) {
        await handleApi(req, res, url.pathname);
        return;
      }
      serveStatic(req, res, url.pathname);
    } catch (error) {
      console.error('Server error:', error);
      sendJson(res, 500, { error: 'Terjadi kesalahan pada server.' });
    }
  });
}

if (require.main === module) {
  createServer().listen(PORT, () => {
    console.log(`GreenLoop server running at http://localhost:${PORT}`);
  });
}

module.exports = { handleApi, createServer, createToken, verifyToken };
