const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..');
const envFile = path.join(projectRoot, '.env');
if (fs.existsSync(envFile)) {
  const { parseEnv } = require('node:util');
  const localConfig = parseEnv(fs.readFileSync(envFile, 'utf8'));
  for (const [name, value] of Object.entries(localConfig)) {
    if (process.env[name] == null || process.env[name] === '') process.env[name] = value;
  }
}
const handleAssistantRequest = require('../server/assistant-server.js');

const root = path.join(projectRoot, 'demo');
const firstPort = Number(process.env.DEMO_PORT || process.env.PORT || 4176);
const lastPort = Math.min(firstPort + 30, 65535);
const defaultHost = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1';
const host = process.env.DEMO_HOST || process.env.HOST || defaultHost;
const openBrowser = process.argv.includes('--open');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname;
  if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  if (pathname === '/api/health' || pathname === '/api/screen/answer') {
    req.url = pathname.slice(4);
    handleAssistantRequest(req, res);
    return;
  }
  const requested = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '');
  const file = path.resolve(root, requested);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(file, (error, content) => {
    if (error) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(content);
  });
});

function listen(port) {
  const onListening = () => {
    server.off('error', onError);
    const actualPort = server.address().port;
    const url = `http://${host}:${actualPort}`;
    console.log(`SahiSuno demo ready at ${url}`);
    if (openBrowser && process.platform === 'win32') {
      const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { detached: true, stdio: 'ignore' });
      browser.unref();
    }
  };
  const onError = (error) => {
    server.off('error', onError);
    server.off('listening', onListening);
    if (error.code === 'EADDRINUSE' && port < lastPort) {
      console.warn(`Port ${port} is busy; trying ${port + 1}.`);
      listen(port + 1);
      return;
    }
    console.error(`Could not start the SahiSuno demo: ${error.message}`);
    process.exitCode = 1;
  };
  server.once('error', onError);
  server.once('listening', onListening);
  server.listen(port, host);
}

listen(firstPort);
