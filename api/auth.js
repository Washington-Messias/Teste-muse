const { neon } = require('@neondatabase/serverless');
const crypto = require('crypto');
const sql = neon(process.env.DATABASE_URL);
const SEGREDO = process.env.SESSION_SECRET || crypto.createHash('sha256').update(process.env.DATABASE_URL || 'dev').digest('hex');
function hashSenha(senha, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(senha, salt, 64).toString('hex');
}
function confereSenha(senha, guardado) {
  const [salt, hash] = String(guardado || '').split(':');
  if (!salt || !hash) return false;
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), crypto.scryptSync(senha, salt, 64));
}
function sessao(usuario) {
  const corpo = Buffer.from(JSON.stringify({ id: usuario.id, tipo: usuario.tipo, exp: Date.now() + 7 * 864e5 })).toString('base64url');
  const ass = crypto.createHmac('sha256', SEGREDO).update(corpo).digest('base64url');
  return corpo + '.' + ass;
}
function lerSessao(req) {
  const cookie = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('sessao='));
  if (!cookie) return null;
  const [corpo, ass] = cookie.slice(7).split('.');
  if (!corpo || !ass) return null;
  const esperado = crypto.createHmac('sha256', SEGREDO).update(corpo).digest('base64url');
  if (ass !== esperado) return null;
  const dados = JSON.parse(Buffer.from(corpo, 'base64url').toString());
  return dados.exp > Date.now() ? dados : null;
}
const soDigitos = v => String(v || '').replace(/\D/g, '');

function cors(req,res){
  const origem=req.headers.origin||'';
  if(/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origem)){
    res.setHeader('Access-Control-Allow-Origin',origem);
    res.setHeader('Access-Control-Allow-Credentials','true');
    res.setHeader('Access-Control-Allow-Headers','Content-Type');
    res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
  }
  if(req.method==='OPTIONS'){res.status(204).end();return true;}
  return false;
}
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  const acao = (req.query && req.query.acao) || '';
  try {
    if (acao === 'me') {
      const s = lerSessao(req);
      if (!s) return res.status(401).json({ ok: false });
      const [u] = await sql`SELECT id, nome, email, tipo FROM usuarios WHERE id = ${s.id}`;
      if (!u) return res.status(401).json({ ok: false });
      let loja = null, resumo = null;
      if (u.tipo === 'loja') [loja] = await sql`SELECT id, nome, cnpj, cnpj_verificado FROM lojas WHERE dono_id = ${u.id}`;
      if (u.tipo === 'admin') {
        const [r] = await sql`SELECT (SELECT COUNT(*)::int FROM usuarios) AS usuarios, (SELECT COUNT(*)::int FROM lojas) AS lojas, (SELECT COUNT(*)::int FROM produtos) AS produtos, (SELECT COUNT(*)::int FROM pedidos) AS pedidos`;
        resumo = r;
      }
      return res.status(200).json({ ok: true, usuario: u, loja, resumo });
    }
    if (acao === 'sair') {
      res.setHeader('Set-Cookie', 'sessao=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0');
      return res.status(200).json({ ok: true });
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false });
    const { documento, email, senha, tipo } = req.body || {};
    if (acao === 'login') {
      let u = null;
      const doc = soDigitos(documento);
      if (tipo === 'admin') {
        [u] = await sql`SELECT * FROM usuarios WHERE tipo = 'admin' AND cpf = ${doc}`;
      } else if (tipo === 'loja') {
        const [loja] = await sql`SELECT dono_id FROM lojas WHERE regexp_replace(cnpj, '\\D', '', 'g') = ${doc}`;
        if (loja) [u] = await sql`SELECT * FROM usuarios WHERE id = ${loja.dono_id}`;
      } else {
        [u] = await sql`SELECT * FROM usuarios WHERE email = ${String(email || documento || '').toLowerCase()} OR cpf = ${doc}`;
      }
      if (!u || !confereSenha(String(senha || ''), u.senha_hash)) {
        return res.status(401).json({ ok: false, mensagem: 'Documento ou senha incorretos.' });
      }
      res.setHeader('Set-Cookie', `sessao=${sessao(u)}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${7 * 86400}`);
      const destino = u.tipo === 'admin' ? '/admin' : u.tipo === 'loja' ? '/loja' : '/cliente';
      return res.status(200).json({ ok: true, destino, nome: u.nome, tipo: u.tipo });
    }
    return res.status(400).json({ ok: false, mensagem: 'Ação inválida.' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ ok: false, mensagem: 'Erro interno. Tente novamente.' });
  }
};
module.exports.hashSenha = hashSenha;
