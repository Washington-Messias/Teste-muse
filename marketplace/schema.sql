-- Schema inicial do marketplace (PostgreSQL)
CREATE TABLE usuarios (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  senha_hash TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('comprador','loja','admin')),
  totp_secret TEXT,               -- segredo do 2FA (criptografado na aplicação)
  totp_ativo BOOLEAN DEFAULT FALSE,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE lojas (
  id SERIAL PRIMARY KEY,
  dono_id INT REFERENCES usuarios(id),
  nome TEXT NOT NULL,
  descricao TEXT,
  documento TEXT,                 -- CNPJ/CPF da loja
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE produtos (
  id SERIAL PRIMARY KEY,
  loja_id INT REFERENCES lojas(id),
  titulo TEXT NOT NULL,
  descricao TEXT,
  preco_centavos INT NOT NULL,
  estoque INT DEFAULT 0,
  foto_url TEXT,
  ativo BOOLEAN DEFAULT TRUE,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE pedidos (
  id SERIAL PRIMARY KEY,
  comprador_id INT REFERENCES usuarios(id),
  status TEXT DEFAULT 'aguardando_pagamento',
  total_centavos INT NOT NULL,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE pedido_itens (
  pedido_id INT REFERENCES pedidos(id),
  produto_id INT REFERENCES produtos(id),
  quantidade INT NOT NULL,
  preco_centavos INT NOT NULL,
  PRIMARY KEY (pedido_id, produto_id)
);
CREATE TABLE pagamentos (
  id SERIAL PRIMARY KEY,
  pedido_id INT REFERENCES pedidos(id),
  provedor TEXT NOT NULL,         -- ex.: mercadopago, stripe
  provedor_id TEXT,
  metodo TEXT,                    -- pix, cartao
  status TEXT DEFAULT 'pendente',
  valor_centavos INT NOT NULL,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE agendamentos (
  id SERIAL PRIMARY KEY,
  pedido_id INT REFERENCES pedidos(id),
  tipo TEXT CHECK (tipo IN ('entrega','retirada')),
  data_hora TIMESTAMPTZ NOT NULL,
  status TEXT DEFAULT 'agendado'
);

-- Regras de negócio (16/12/2026)
ALTER TABLE lojas ADD COLUMN cnpj TEXT;
ALTER TABLE lojas ADD COLUMN cnpj_verificado BOOLEAN DEFAULT FALSE;
ALTER TABLE lojas ADD COLUMN conta_pagamento TEXT;  -- dados para crédito das vendas (via provedor)
ALTER TABLE pedidos ADD COLUMN enviado BOOLEAN DEFAULT FALSE;
ALTER TABLE pagamentos ADD COLUMN taxa_plataforma_centavos INT; -- 7% do produto, para o dono da plataforma
ALTER TABLE pagamentos ADD COLUMN taxa_transacao_centavos INT;  -- taxa da operação, a definir; entra no valor apresentado ao cliente
ALTER TABLE pagamentos ADD COLUMN valor_loja_centavos INT;      -- líquido a creditar na conta da loja

-- Cliente: carrinho de uma única loja + verificação de e-mail por código
ALTER TABLE usuarios ADD COLUMN email_verificado BOOLEAN DEFAULT FALSE;
CREATE TABLE codigos_verificacao (
  usuario_id INT REFERENCES usuarios(id),
  codigo_hash TEXT NOT NULL,      -- código de 4 dígitos guardado com hash
  expira_em TIMESTAMPTZ NOT NULL,
  tentativas INT DEFAULT 0,
  usado BOOLEAN DEFAULT FALSE,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE carrinhos (
  id SERIAL PRIMARY KEY,
  comprador_id INT REFERENCES usuarios(id),
  loja_id INT REFERENCES lojas(id),  -- carrinho só agrega itens desta loja
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE carrinho_itens (
  carrinho_id INT REFERENCES carrinhos(id),
  produto_id INT REFERENCES produtos(id),
  quantidade INT NOT NULL,
  PRIMARY KEY (carrinho_id, produto_id)
);

-- Moderador, identidade única e promoções da plataforma
-- usuarios.email já é UNIQUE: um e-mail = uma conta (loja OU cliente, nunca os dois).
ALTER TABLE usuarios ADD COLUMN celular TEXT UNIQUE;  -- ID secundário do usuário
ALTER TABLE usuarios ADD COLUMN cpf TEXT UNIQUE;      -- complemento do usuário
ALTER TABLE lojas ADD COLUMN celular TEXT;            -- complemento da loja (ID secundário = CNPJ)
ALTER TABLE lojas ADD CONSTRAINT lojas_cnpj_unico UNIQUE (cnpj);
CREATE TABLE promocoes (
  id SERIAL PRIMARY KEY,
  titulo TEXT NOT NULL,
  descricao TEXT,
  desconto_percentual NUMERIC(5,2),
  inicio TIMESTAMPTZ,
  fim TIMESTAMPTZ,
  ativa BOOLEAN DEFAULT TRUE,
  criada_por INT REFERENCES usuarios(id)  -- moderador
);
-- tipo 'admin' em usuarios = moderador (acesso exclusivo ao painel de moderação)
