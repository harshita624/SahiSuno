const { Readable } = require('node:stream');
const handleAssistantRequest = require('./assistant-server');

function createVercelHandler(route) {
  return async function vercelHandler(req, res) {
    let body = '';
    if (req.body != null) {
      body = typeof req.body === 'string'
        ? req.body
        : Buffer.isBuffer(req.body)
          ? req.body.toString('utf8')
          : JSON.stringify(req.body);
    }

    const forwardedRequest = Readable.from(body ? [body] : []);
    forwardedRequest.method = req.method;
    forwardedRequest.url = route;
    forwardedRequest.headers = req.headers;
    return handleAssistantRequest(forwardedRequest, res);
  };
}

module.exports = { createVercelHandler };
