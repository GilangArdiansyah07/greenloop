const { createApiHandler } = require('../../src/vercel-handler');
module.exports = createApiHandler('/api/auth/me');
