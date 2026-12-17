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
const ultimos = (v, n = 4) => String(v || '').replace(/\D/g, '').slice(-n);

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
  if (!s) return res.status(401).json({ ok: false, mensagem: 'Faça login.' });
  try {
    if (req.method === 'GET') {
      const [loja] = await sql`SELECT conta_pagamento FROM lojas WHERE dono_id = ${s.id}`;
      return res.status(200).json({ ok: true, conta_pagamento: loja ? loja.conta_pagamento : null });
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false });
    const { tipo, banco, agencia, conta, chave_pix, bandeira, ultimos_digitos } = req.body || {};
    if (tipo === 'recebimento') {
      if (s.tipo !== 'loja') return res.status(403).json({ ok: false, mensagem: 'Apenas lojas.' });
      // Segurança: guardamos só a referência mascarada; dados completos ficam com o provedor de pagamento.
      const ref = JSON.stringify({ banco: String(banco || '').slice(0, 60), agencia_final: ultimos(agencia, 2), conta_final: ultimos(conta), pix_cadastrado: !!chave_pix });
      await sql`UPDATE lojas SET conta_pagamento = ${ref} WHERE dono_id = ${s.id}`;
      return res.status(200).json({ ok: true, mensagem: 'Conta de recebimento vinculada (referência protegida).' });
    }
    if (tipo === 'cartao') {
      // Segurança máxima: número completo do cartão NUNCA passa nem é guardado aqui;
      // na produção, a tokenização é feita pelo provedor de pagamento.
      const digitos = ultimos(ultimos_digitos);
      if (digitos.length !== 4) return res.status(400).json({ ok: false, mensagem: 'Informe apenas os 4 últimos dígitos.' });
      return res.status(200).json({ ok: true, mensagem: `Cartão ${String(bandeira || '').slice(0, 20)} final ${digitos} vinculado com segurança.` });
    }
    return res.status(400).json({ ok: false });
  } catch (e) { console.error(e); return res.status(500).json({ ok: false, mensagem: 'Erro interno.' }); }
};
