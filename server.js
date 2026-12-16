// Servidor Node.js simples (sem dependências): serve o front-end e a API de cadastro.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PUBLIC = __dirname;
const TYPES = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.jpg':'image/jpeg', '.png':'image/png', '.svg':'image/svg+xml' };

function handleCadastro(req, res) {
  let body = '';
  req.on('data', c => { body += c; if (body.length > 1e5) req.destroy(); });
  req.on('end', () => {
    let dados = {};
    try { dados = JSON.parse(body || '{}'); } catch { /* ignora */ }
    // Request real, mas provisório: nada é salvo nem enviado para lugar nenhum.
    console.log('Cadastro recebido (provisório, não salvo):', dados.nome || '(sem nome)');
    res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, mensagem: `Cadastro recebido, ${dados.nome || 'visitante'}! (teste provisório — nada foi salvo)` }));
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/cadastro' && req.method === 'POST') return handleCadastro(req, res);
  let file = url.pathname === '/' ? '/index.html' : url.pathname;
  if (!path.extname(file)) file += '.html';
  const full = path.join(PUBLIC, path.normalize(file));
  if (!full.startsWith(PUBLIC) || /server\.js|package\.json|vercel\.json/.test(full)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404, {'Content-Type':'text/html; charset=utf-8'}); return res.end('<h1>404</h1><p>Página não encontrada. <a href="/">Voltar</a></p>'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(full)] || 'application/octet-stream' });
    res.end(data);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Servidor no ar em http://localhost:${PORT}`));
module.exports = server;
