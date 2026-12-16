# Marketplace (fase 2) — base do projeto

Marketplace de produtos gerais, estilo Mercado Livre/Amazon:
- Cadastro de lojas (vendedores) com painel personalizado
- Cadastro/login de compradores com painel personalizado
- Produtos, pedidos, pagamentos (Pix/cartão via provedor), agendamentos de entrega/retirada
- Verificação em duas etapas (2FA) e monitoramento

## Fases
1. Base + banco de dados PostgreSQL (schema em `schema.sql`)
2. Contas: cadastro/login de comprador e loja, senhas com hash, 2FA (TOTP)
3. Catálogo: lojas cadastram produtos; compradores buscam e compram
4. Pedidos + pagamentos via provedor (sem tocar em dados de cartão)
5. Agendamentos (entrega/retirada), monitoramento e página de status

O site pessoal provisório continua no ar enquanto o marketplace é construído nesta pasta.

## Regras de negócio
- Painel da loja: produtos, quantidades/estoque e marcação de produto enviado ou não.
- Loja cadastra CNPJ (com verificação) e conta de pagamento para receber as vendas.
- Comissão da plataforma: 7% do valor do produto (ex.: R$ 50 → R$ 3,50), mais a taxa da operação de transação (a definir), que entra no valor apresentado ao cliente.
- Após a compra: cliente paga o total apresentado; a loja recebe o líquido na conta cadastrada; a comissão de 7% é devida à plataforma.

## Regras do cliente
- Carrinho de compras só agrega itens da mesma loja (trocar de loja esvazia/avisa).
- Para efetivar a compra: login obrigatório com e-mail e senha.
- Após o cadastro, o sistema envia ao e-mail um código aleatório de 4 dígitos junto do ID da conta; o usuário insere o código na plataforma para verificar a conta.

## Moderador e identidade
- Painel exclusivo do moderador: promoções da plataforma e supervisão de todos os cadastros de lojas e usuários.
- E-mail é o ID único: e-mail de loja não pode ser e-mail de cliente e vice-versa; sem e-mails duplicados.
- ID secundário do usuário: celular, com CPF como complemento.
- ID secundário da loja: CNPJ, com celular como complemento.

## Login do moderador
1. Washington insere o CNPJ dele; o sistema identifica e abre o painel de login personalizado.
2. Painel pede CPF e senha.
3. Após autenticar, o sistema envia código de verificação ao e-mail dele; só com o código o acesso ao painel de moderador é liberado.
