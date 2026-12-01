process.env.GREENLOOP_DB_PATH = process.env.GREENLOOP_DB_PATH || '/tmp/greenloop-db.json';
const { handleApi } = require('../server');

module.exports = async function handler(req, res) {
  try {
    const url = new URL(req.url, `https://${req.headers.host || 'localhost'}`);
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.setHeader('Allow', 'GET,POST,PATCH,OPTIONS');
      return res.end();
    }
    await handleApi(req, res, url.pathname);
  } catch (error) {
    console.error('GreenLoop API error:', error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify({ error: 'Terjadi kesalahan pada server.' }));
  }
};
