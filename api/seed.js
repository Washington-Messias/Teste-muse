// Temporário: cria as contas de teste. Removido após a execução.
const { neon } = require('@neondatabase/serverless');
const { hashSenha } = require('./auth');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const sql = neon(process.env.DATABASE_URL);
  const senha = hashSenha('12345678');
  const contas = [
    ['Cliente Teste', 'washingtonmessias67@gmail.com', 'comprador'],
    ['Loja Teste', 'washingtonmmdasilva@outlook.com', 'loja'],
    ['Moderador', 'moderador@esquinadigital.local', 'admin']
  ];
  const ids = {};
  for (const [nome, email, tipo] of contas) {
    const [u] = await sql`INSERT INTO usuarios (nome, email, senha_hash, tipo, email_verificado)
      VALUES (${nome}, ${email}, ${senha}, ${tipo}, TRUE)
      ON CONFLICT (email) DO UPDATE SET senha_hash = EXCLUDED.senha_hash, tipo = EXCLUDED.tipo
      RETURNING id`;
    ids[tipo] = u.id;
  }
  await sql`INSERT INTO lojas (dono_id, nome, cnpj, cnpj_verificado)
    VALUES (${ids.loja}, 'Loja Teste', '58583077000111', TRUE)
    ON CONFLICT (cnpj) DO UPDATE SET dono_id = EXCLUDED.dono_id`;
  await sql`UPDATE usuarios SET cpf = '58583077000111' WHERE id = ${ids.admin}`;
  res.status(200).json({ ok: true, contas: Object.keys(ids) });
};
