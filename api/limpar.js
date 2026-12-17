// Temporário: remove usuário de teste. Removido após a execução.
const { neon } = require('@neondatabase/serverless');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const sql = neon(process.env.DATABASE_URL);
  const [u] = await sql`SELECT id FROM usuarios WHERE email = 'washingtonmessias67@gmail.com'`;
  if (u) { await sql`DELETE FROM codigos_verificacao WHERE usuario_id = ${u.id}`;
           await sql`DELETE FROM usuarios WHERE id = ${u.id}`; }
  res.status(200).json({ ok: true, removido: !!u });
};
