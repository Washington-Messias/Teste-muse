// Checkout Mercado Pago com split 1:1 (marketplace_fee = comissão da plataforma).
// Requer MP_ACCESS_TOKEN nas variáveis de ambiente da Vercel (nunca no código).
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
  if (!s) return res.status(401).json({ ok: false, mensagem: 'Faça login para comprar.' });
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const { itens } = req.body || {};
  if (!Array.isArray(itens) || !itens.length) return res.status(400).json({ ok: false, mensagem: 'Carrinho vazio.' });
  // Regra da plataforma: carrinho de loja única
  const lojas = new Set(itens.map(i => i.loja_id));
  if (lojas.size > 1) return res.status(400).json({ ok: false, mensagem: 'O carrinho só pode ter produtos da mesma loja.' });
  const total = itens.reduce((acc, i) => acc + Number(i.preco) * Number(i.quantidade || 1), 0);
  const comissao = Math.round(total * 0.07 * 100) / 100; // 7% da plataforma
  if (!process.env.MP_ACCESS_TOKEN) {
    return res.status(200).json({ ok: true, modo: 'demonstracao', total, comissao,
      mensagem: 'Checkout em demonstração: conecte o Mercado Pago para pagamentos reais.' });
  }
  try {
    const r = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` },
      body: JSON.stringify({
        items: itens.map(i => ({ title: String(i.nome).slice(0, 120), quantity: Number(i.quantidade || 1), unit_price: Number(i.preco), currency_id: 'BRL' })),
        marketplace_fee: comissao,
        back_urls: { success: 'https://teste-muse.vercel.app/compras', failure: 'https://teste-muse.vercel.app/compras', pending: 'https://teste-muse.vercel.app/compras' },
        auto_return: 'approved'
      })
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ ok: false, mensagem: 'O provedor recusou a criação do checkout.' });
    return res.status(200).json({ ok: true, modo: 'real', total, comissao, checkout: j.init_point });
  } catch (e) { console.error(e); return res.status(500).json({ ok: false, mensagem: 'Erro ao criar checkout.' }); }
};
