process.env.GREENLOOP_DB_PATH = process.env.GREENLOOP_DB_PATH || '/tmp/greenloop-db.json';
const { handleApi } = require('../server');

function createApiHandler(pathname) {
  return async function handler(req, res) {
    try {
      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.setHeader('Allow', 'GET,POST,PATCH,OPTIONS');
        return res.end();
      }
      await handleApi(req, res, pathname);
    } catch (error) {
      console.error(`GreenLoop API error (${pathname}):`, error);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      return res.end(JSON.stringify({ error: 'Terjadi kesalahan pada server.' }));
    }
  };
}

module.exports = { createApiHandler };
