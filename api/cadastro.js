// Cadastro em duas etapas: dados ficam guardados por 5 minutos como pendentes;
// a conta só é criada após a confirmação do código enviado por e-mail.
const { neon } = require('@neondatabase/serverless');
const crypto = require('crypto');
const { hashSenha } = require('./auth');
const sql = neon(process.env.DATABASE_URL);
const REMETENTE = process.env.EMAIL_REMETENTE || 'Esquina Digital <onboarding@resend.dev>';
function cors(req, res) {
  const origem = req.headers.origin || '';
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origem)) {
    res.setHeader('Access-Control-Allow-Origin', origem);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  }
  if (req.method === 'OPTIONS') { res.status(204).end(); return true; }
  return false;
}
async function enviarCodigo(email, codigo) {
  // Remetente de teste: Brevo (e-mail verificado). Na implementação definitiva,
  // trocar pelo Resend com domínio próprio verificado.
  if (process.env.BREVO_API_KEY) {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY },
      body: JSON.stringify({
        sender: { name: 'Esquina Digital', email: process.env.EMAIL_REMETENTE_TESTE || 'washingtonmessias67@gmail.com' },
        to: [{ email }],
        subject: 'Seu código de verificação — Esquina Digital',
        textContent: `Seu código de verificação é ${codigo}. Ele vale por 5 minutos.`
      })
    });
    return { modo: r.ok ? 'real' : 'falha' };
  }
  if (!process.env.RESEND_API_KEY) return { modo: 'demonstracao' };
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
    body: JSON.stringify({ from: REMETENTE, to: [email],
      subject: 'Seu código de verificação — Esquina Digital',
      text: `Seu código de verificação é ${codigo}. Ele vale por 5 minutos.` })
  });
  return { modo: r.ok ? 'real' : 'falha' };
}
async function garantirTabela() {
  await sql`CREATE TABLE IF NOT EXISTS cadastros_pendentes (
    email TEXT PRIMARY KEY, nome TEXT, senha_hash TEXT, tipo TEXT,
    documento TEXT, celular TEXT, codigo_hash TEXT,
    expira_em TIMESTAMPTZ NOT NULL, criado_em TIMESTAMPTZ DEFAULT now())`;
}
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const acao = (req.query && req.query.acao) || 'cadastrar';
  try {
    await garantirTabela();
    await sql`DELETE FROM cadastros_pendentes WHERE expira_em < NOW()`;
    if (acao === 'verificar') {
      const emailNorm = String((req.body || {}).email || '').trim().toLowerCase();
      const hash = crypto.createHash('sha256').update(String((req.body || {}).codigo || '')).digest('hex');
      const [p] = await sql`SELECT * FROM cadastros_pendentes
        WHERE email = ${emailNorm} AND codigo_hash = ${hash} AND expira_em > NOW()`;
      if (!p) return res.status(400).json({ ok: false, mensagem: 'Código inválido ou expirado. Peça um novo código.' });
      const [existe] = await sql`SELECT id FROM usuarios WHERE email = ${emailNorm}`;
      if (existe) return res.status(409).json({ ok: false, mensagem: 'Este e-mail já tem uma conta.' });
      const [u] = await sql`INSERT INTO usuarios (nome, email, senha_hash, tipo, cpf, celular, email_verificado)
        VALUES (${p.nome}, ${emailNorm}, ${p.senha_hash}, ${p.tipo},
                ${p.tipo === 'comprador' ? p.documento : null}, ${p.celular}, TRUE) RETURNING id`;
      if (p.tipo === 'loja') {
        await sql`INSERT INTO lojas (dono_id, nome, cnpj) VALUES (${u.id}, ${p.nome}, ${p.documento})`;
      }
      await sql`DELETE FROM cadastros_pendentes WHERE email = ${emailNorm}`;
      return res.status(200).json({ ok: true, conta_id: u.id, mensagem: 'Código confirmado. Conta criada com segurança!' });
    }
    if (acao === 'reenviar') {
      const emailNorm = String((req.body || {}).email || '').trim().toLowerCase();
      const [p] = await sql`SELECT email FROM cadastros_pendentes WHERE email = ${emailNorm} AND expira_em > NOW()`;
      if (!p) return res.status(400).json({ ok: false, mensagem: 'Cadastro expirado. Faça o cadastro novamente.' });
      const codigo = String(crypto.randomInt(1000, 10000));
      const hash = crypto.createHash('sha256').update(codigo).digest('hex');
      await sql`UPDATE cadastros_pendentes SET codigo_hash = ${hash}, expira_em = NOW() + INTERVAL '5 minutes' WHERE email = ${emailNorm}`;
      const envio = await enviarCodigo(emailNorm, codigo);
      return res.status(200).json({ ok: envio.modo !== 'falha', envio: envio.modo,
        mensagem: envio.modo === 'real' ? 'Novo código enviado para o seu e-mail.'
          : envio.modo === 'demonstracao' ? 'Envio em demonstração.' : 'O serviço de e-mail recusou o envio.' });
    }
    const { nome, email, senha, tipo, documento, celular } = req.body || {};
    const emailNorm = String(email || '').trim().toLowerCase();
    if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailNorm) || String(senha || '').length < 8) {
      return res.status(400).json({ ok: false, mensagem: 'Preencha nome, e-mail válido e senha com pelo menos 8 caracteres.' });
    }
    const [existe] = await sql`SELECT id FROM usuarios WHERE email = ${emailNorm}`;
    if (existe) return res.status(409).json({ ok: false, mensagem: 'Este e-mail já tem uma conta.' });
    const codigo = String(crypto.randomInt(1000, 10000));
    const hash = crypto.createHash('sha256').update(codigo).digest('hex');
    await sql`INSERT INTO cadastros_pendentes (email, nome, senha_hash, tipo, documento, celular, codigo_hash, expira_em)
      VALUES (${emailNorm}, ${String(nome).slice(0, 120)}, ${hashSenha(String(senha))},
              ${tipo === 'loja' ? 'loja' : 'comprador'},
              ${String(documento || '').replace(/\D/g, '') || null},
              ${String(celular || '').replace(/\D/g, '') || null}, ${hash}, NOW() + INTERVAL '5 minutes')
      ON CONFLICT (email) DO UPDATE SET nome = EXCLUDED.nome, senha_hash = EXCLUDED.senha_hash,
        tipo = EXCLUDED.tipo, documento = EXCLUDED.documento, celular = EXCLUDED.celular,
        codigo_hash = EXCLUDED.codigo_hash, expira_em = EXCLUDED.expira_em`;
    const envio = await enviarCodigo(emailNorm, codigo);
    return res.status(200).json({ ok: envio.modo !== 'falha', envio: envio.modo,
      mensagem: envio.modo === 'real' ? 'Enviamos o código para o seu e-mail.'
        : envio.modo === 'demonstracao' ? 'Envio em demonstração.'
        : 'Não conseguimos enviar o e-mail agora. Tente reenviar.' });
  } catch (e) { console.error(e); return res.status(500).json({ ok: false, mensagem: 'Erro interno. Tente novamente.' }); }
};
