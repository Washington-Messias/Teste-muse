// Cadastro com verificação em duas etapas por e-mail.
// Remetente de teste: sem RESEND_API_KEY, o envio é simulado (modo demonstração)
// e o código aparece na resposta apenas para teste. Com a chave e domínio
// verificado, envia de verdade de nao-responda@<dominio>.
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
async function enviarCodigo(email, codigo, contaId) {
  const assunto = 'Seu código de verificação — Esquina Digital';
  const texto = `Seu código de verificação é ${codigo}. ID da conta: ${contaId}. O código vale por 10 minutos.`;
  if (!process.env.RESEND_API_KEY) return { modo: 'demonstracao', remetente: REMETENTE };
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
    body: JSON.stringify({ from: REMETENTE, to: [email], subject: assunto, text: texto })
  });
  return { modo: r.ok ? 'real' : 'falha', remetente: REMETENTE };
}
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const acao = (req.query && req.query.acao) || 'cadastrar';
  try {
    if (acao === 'verificar') {
      const { email, codigo } = req.body || {};
      const [u] = await sql`SELECT id FROM usuarios WHERE email = ${String(email || '').toLowerCase()}`;
      if (!u) return res.status(400).json({ ok: false, mensagem: 'Conta não encontrada.' });
      const hash = crypto.createHash('sha256').update(String(codigo || '')).digest('hex');
      const [c] = await sql`SELECT usuario_id FROM codigos_verificacao
        WHERE usuario_id = ${u.id} AND codigo_hash = ${hash} AND usado = FALSE AND expira_em > NOW()
        ORDER BY criado_em DESC LIMIT 1`;
      if (!c) return res.status(400).json({ ok: false, mensagem: 'Código inválido ou expirado.' });
      await sql`UPDATE codigos_verificacao SET usado = TRUE WHERE usuario_id = ${u.id} AND codigo_hash = ${hash}`;
      await sql`UPDATE usuarios SET email_verificado = TRUE WHERE id = ${u.id}`;
      return res.status(200).json({ ok: true, mensagem: 'E-mail verificado. Conta ativada!' });
    }
    if (acao === 'reenviar') {
      const emailNorm = String((req.body || {}).email || '').trim().toLowerCase();
      const [u] = await sql`SELECT id, email_verificado FROM usuarios WHERE email = ${emailNorm}`;
      if (!u) return res.status(400).json({ ok: false, mensagem: 'Conta não encontrada.' });
      if (u.email_verificado) return res.status(200).json({ ok: true, mensagem: 'E-mail já verificado.' });
      const codigo = String(crypto.randomInt(1000, 10000));
      const hash = crypto.createHash('sha256').update(codigo).digest('hex');
      await sql`INSERT INTO codigos_verificacao (usuario_id, codigo_hash, expira_em)
        VALUES (${u.id}, ${hash}, NOW() + INTERVAL '10 minutes')`;
      const envio = await enviarCodigo(emailNorm, codigo, u.id);
      return res.status(200).json({ ok: envio.modo !== 'falha', envio: envio.modo,
        mensagem: envio.modo === 'real' ? 'Código enviado para o seu e-mail.'
          : envio.modo === 'demonstracao' ? 'Envio em demonstração.' : 'O serviço de e-mail recusou o envio.' });
    }
    const { nome, email, senha, tipo, documento, celular } = req.body || {};
    const emailNorm = String(email || '').trim().toLowerCase();
    if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailNorm) || String(senha || '').length < 8) {
      return res.status(400).json({ ok: false, mensagem: 'Preencha nome, e-mail válido e senha com pelo menos 8 caracteres.' });
    }
    const tipoConta = tipo === 'loja' ? 'loja' : 'comprador';
    const doc = String(documento || '').replace(/\D/g, '');
    const [existe] = await sql`SELECT id FROM usuarios WHERE email = ${emailNorm}`;
    if (existe) return res.status(409).json({ ok: false, mensagem: 'Este e-mail já tem uma conta.' });
    const [u] = await sql`INSERT INTO usuarios (nome, email, senha_hash, tipo, cpf, celular)
      VALUES (${String(nome).slice(0, 120)}, ${emailNorm}, ${hashSenha(String(senha))}, ${tipoConta},
              ${tipoConta === 'comprador' ? doc || null : null}, ${String(celular || '').replace(/\D/g, '') || null})
      RETURNING id`;
    if (tipoConta === 'loja') {
      await sql`INSERT INTO lojas (dono_id, nome, cnpj) VALUES (${u.id}, ${String(nome).slice(0, 120)}, ${doc})`;
    }
    const codigo = String(crypto.randomInt(1000, 10000));
    const hash = crypto.createHash('sha256').update(codigo).digest('hex');
    await sql`INSERT INTO codigos_verificacao (usuario_id, codigo_hash, expira_em)
      VALUES (${u.id}, ${hash}, NOW() + INTERVAL '10 minutes')`;
    const envio = await enviarCodigo(emailNorm, codigo, u.id);
    return res.status(200).json({ ok: true, conta_id: u.id, envio: envio.modo, remetente: envio.remetente,
      ...(envio.modo === 'demonstracao' ? { codigo_teste: codigo } : {}),
      mensagem: envio.modo === 'demonstracao'
        ? 'Conta criada. Envio em demonstração: use o código de teste exibido.'
        : 'Conta criada. Enviamos o código de verificação para o seu e-mail.' });
  } catch (e) { console.error(e); return res.status(500).json({ ok: false, mensagem: 'Erro interno. Tente novamente.' }); }
};
