// Temporário: cria as tabelas iniciais. Removido após a primeira execução.
const { neon } = require('@neondatabase/serverless');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const sql = neon(process.env.DATABASE_URL);
  const stmts = [
    `CREATE TABLE IF NOT EXISTS usuarios (id SERIAL PRIMARY KEY, nome TEXT NOT NULL, email TEXT UNIQUE NOT NULL, senha_hash TEXT NOT NULL, tipo TEXT NOT NULL CHECK (tipo IN ('comprador','loja','admin')), celular TEXT UNIQUE, cpf TEXT UNIQUE, email_verificado BOOLEAN DEFAULT FALSE, totp_secret TEXT, totp_ativo BOOLEAN DEFAULT FALSE, criado_em TIMESTAMPTZ DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS lojas (id SERIAL PRIMARY KEY, dono_id INT REFERENCES usuarios(id), nome TEXT NOT NULL, descricao TEXT, cnpj TEXT UNIQUE, cnpj_verificado BOOLEAN DEFAULT FALSE, celular TEXT, conta_pagamento TEXT, criado_em TIMESTAMPTZ DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS produtos (id SERIAL PRIMARY KEY, loja_id INT REFERENCES lojas(id), titulo TEXT NOT NULL, descricao TEXT, preco_centavos INT NOT NULL, estoque INT DEFAULT 0, foto_url TEXT, ativo BOOLEAN DEFAULT TRUE, criado_em TIMESTAMPTZ DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS pedidos (id SERIAL PRIMARY KEY, comprador_id INT REFERENCES usuarios(id), status TEXT DEFAULT 'aguardando_pagamento', enviado BOOLEAN DEFAULT FALSE, total_centavos INT NOT NULL, criado_em TIMESTAMPTZ DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS pedido_itens (pedido_id INT REFERENCES pedidos(id), produto_id INT REFERENCES produtos(id), quantidade INT NOT NULL, preco_centavos INT NOT NULL, PRIMARY KEY (pedido_id, produto_id))`,
    `CREATE TABLE IF NOT EXISTS pagamentos (id SERIAL PRIMARY KEY, pedido_id INT REFERENCES pedidos(id), provedor TEXT NOT NULL, provedor_id TEXT, metodo TEXT, status TEXT DEFAULT 'pendente', valor_centavos INT NOT NULL, taxa_plataforma_centavos INT, taxa_transacao_centavos INT, valor_loja_centavos INT, criado_em TIMESTAMPTZ DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS agendamentos (id SERIAL PRIMARY KEY, pedido_id INT REFERENCES pedidos(id), tipo TEXT CHECK (tipo IN ('entrega','retirada')), data_hora TIMESTAMPTZ NOT NULL, status TEXT DEFAULT 'agendado')`,
    `CREATE TABLE IF NOT EXISTS codigos_verificacao (usuario_id INT REFERENCES usuarios(id), codigo_hash TEXT NOT NULL, expira_em TIMESTAMPTZ NOT NULL, tentativas INT DEFAULT 0, usado BOOLEAN DEFAULT FALSE, criado_em TIMESTAMPTZ DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS carrinhos (id SERIAL PRIMARY KEY, comprador_id INT REFERENCES usuarios(id), loja_id INT REFERENCES lojas(id), criado_em TIMESTAMPTZ DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS carrinho_itens (carrinho_id INT REFERENCES carrinhos(id), produto_id INT REFERENCES produtos(id), quantidade INT NOT NULL, PRIMARY KEY (carrinho_id, produto_id))`,
    `CREATE TABLE IF NOT EXISTS promocoes (id SERIAL PRIMARY KEY, titulo TEXT NOT NULL, descricao TEXT, desconto_percentual NUMERIC(5,2), inicio TIMESTAMPTZ, fim TIMESTAMPTZ, ativa BOOLEAN DEFAULT TRUE, criada_por INT REFERENCES usuarios(id))`
  ];
  for (const s of stmts) await sql.query(s);
  const tabelas = await sql`SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name`;
  res.status(200).json({ ok: true, tabelas: tabelas.map(t => t.table_name) });
};
