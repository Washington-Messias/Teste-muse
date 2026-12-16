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
