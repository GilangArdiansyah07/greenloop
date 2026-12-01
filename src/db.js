const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DB_PATH = process.env.GREENLOOP_DB_PATH || path.join(__dirname, '..', 'data', 'db.json');
const DATA_DIR = path.dirname(DB_PATH);

function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password)).digest('hex');
}

function getInitialData() {
  const now = new Date().toISOString();
  return {
    users: [
      {
        id: 1,
        name: 'Siti Rahmawati',
        email: 'siti@greenloop.id',
        password_hash: hashPassword('123456'),
        phone: '081234567890',
        address: 'Jl. ZA Pagar Alam No. 12, Bandar Lampung',
        role: 'masyarakat',
        points: 145,
        created_at: now
      }
    ],
    partners: [
      {
        id: 1,
        name: 'Bank Sampah Melati Bersih',
        address: 'Jl. Teuku Umar No. 45, Bandar Lampung',
        phone: '081298765432',
        open_hours: '08:00 - 16:00 WIB',
        status: 'active'
      },
      {
        id: 2,
        name: 'Bank Sampah Hijau Lestari',
        address: 'Jl. Antasari No. 88, Bandar Lampung',
        phone: '081377889900',
        open_hours: '08:30 - 16:30 WIB',
        status: 'active'
      }
    ],
    categories: [
      { id: 1, name: 'Plastik', point_rate: 10, unit: 'kg' },
      { id: 2, name: 'Kertas & Kardus', point_rate: 8, unit: 'kg' },
      { id: 3, name: 'Logam & Kaleng', point_rate: 15, unit: 'kg' },
      { id: 4, name: 'Kaca', point_rate: 6, unit: 'kg' }
    ],
    reports: [
      {
        id: 1,
        user_id: 1,
        title: 'Tumpukan Sampah Plastik di Jalan Melati',
        location: 'Jl. Melati No. 5, Bandar Lampung',
        category: 'Plastik',
        description: 'Sampah menumpuk di dekat saluran air dan perlu segera diangkut.',
        status: 'selesai',
        created_at: now
      }
    ],
    deposits: [
      {
        id: 1,
        user_id: 1,
        partner_id: 1,
        partner_name: 'Bank Sampah Melati Bersih',
        category_id: 1,
        category_name: 'Plastik',
        weight_kg: 10.5,
        points_earned: 105,
        status: 'verified',
        created_at: now
      }
    ],
    point_histories: [
      {
        id: 1,
        user_id: 1,
        points_change: 105,
        description: 'Verifikasi setoran #1 di Bank Sampah Melati Bersih',
        created_at: now
      },
      {
        id: 2,
        user_id: 1,
        points_change: 40,
        description: 'Bonus pengguna baru GreenLoop',
        created_at: now
      }
    ]
  };
}

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(getInitialData(), null, 2), 'utf8');
  }
}

function readDb() {
  ensureDb();
  const raw = fs.readFileSync(DB_PATH, 'utf8');
  return JSON.parse(raw);
}

function writeDb(data) {
  ensureDb();
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function nextId(items) {
  if (!items || items.length === 0) return 1;
  return Math.max(...items.map((item) => item.id || 0)) + 1;
}

module.exports = {
  readDb,
  writeDb,
  nextId,
  hashPassword
};
