// Função serverless da Vercel: recebe o cadastro (request real), sem salvar nada por enquanto.
module.exports = (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, mensagem: 'Método não permitido' });
  const nome = (req.body && req.body.nome) || 'visitante';
  console.log('Cadastro recebido (provisório, não salvo):', nome);
  res.status(201).json({ ok: true, mensagem: `Cadastro recebido, ${nome}! (teste provisório — nada foi salvo)` });
};
