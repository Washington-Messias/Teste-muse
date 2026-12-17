const { neon } = require('@neondatabase/serverless');
const crypto = require('crypto');
const sql = neon(process.env.DATABASE_URL);
const SEGREDO = process.env.SESSION_SECRET || crypto.createHash('sha256').update(process.env.DATABASE_URL || 'dev').digest('hex');
function lerSessao(req) {
  const cookie = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('sessao='));
  if (!cookie) return null;
  const [corpo, ass] = cookie.slice(7).split('.');
  if (!corpo || !ass) return null;
  if (ass !== crypto.createHmac('sha256', SEGREDO).update(corpo).digest('base64url')) return null;
  const d = JSON.parse(Buffer.from(corpo, 'base64url').toString());
  return d.exp > Date.now() ? d : null;
}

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
  const s = lerSessao(req);
  if (!s || s.tipo !== 'admin') return res.status(403).json({ ok: false, mensagem: 'Acesso restrito ao moderador.' });
  const q = String((req.query && req.query.q) || '').trim();
  if (q.length < 3) return res.status(200).json({ ok: true, resultados: [] });
  const digitos = q.replace(/\D/g, '');
  const like = '%' + q.toLowerCase() + '%';
  const usuarios = await sql`
    SELECT u.id, u.nome, u.email, u.tipo, u.celular, u.email_verificado, l.nome AS loja_nome, l.cnpj
    FROM usuarios u LEFT JOIN lojas l ON l.dono_id = u.id
    WHERE lower(u.email) LIKE ${like} OR lower(u.nome) LIKE ${like}
       OR (${digitos} <> '' AND (regexp_replace(COALESCE(u.cpf,''), '\\D', '', 'g') = ${digitos}
           OR regexp_replace(COALESCE(u.celular,''), '\\D', '', 'g') LIKE ${'%' + digitos}
           OR regexp_replace(COALESCE(l.cnpj,''), '\\D', '', 'g') = ${digitos}))
    ORDER BY u.id LIMIT 20`;
  return res.status(200).json({ ok: true, resultados: usuarios });
};
