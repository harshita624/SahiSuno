const { createVercelHandler } = require('../server/vercel-adapter');

module.exports = createVercelHandler('/health');
