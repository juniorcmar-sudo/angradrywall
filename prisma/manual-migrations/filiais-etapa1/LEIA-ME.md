# Filiais (Angra + Paraty) — Etapa 1: banco de dados

Migração **aditiva**: nada existente é apagado nem alterado. Tudo o que existe hoje vira **Angra**;
**Paraty** nasce vazia (estoque zero). Testada em Postgres 16 local com dados parecidos com os de produção.

## O que muda no banco

| Item | Mudança |
|---|---|
| `branches` (nova) | Angra (`branch-angra`, prefixo vazio) e Paraty (`branch-paraty`, prefixo `P`), com contador de numeração, endereço, telefone e meta mensal |
| `product_stocks` (nova) | Saldo, estoque mínimo e "ativo na filial" por produto × filial |
| `product_prices` (nova) | Preço comum e gesseiro por produto × filial |
| `quotes` | `branch_id`, `branch_seq` (número exibido: `#121` em Angra, `#P1` em Paraty). Trigger no banco atribui o número sem repetir nem pular, mesmo com vários usuários ao mesmo tempo |
| `sales`, `stock_movements`, `pending_orders`, `freight_zones` | `branch_id` (existentes viram Angra). Frete: nome único por filial |
| `stock_movements` | `transfer_id` + tipos `TRANSFER_OUT` / `TRANSFER_IN` (transferência entre filiais) |
| `sessions`, `timeline_events` | `branch_id` opcional |
| `products.stock`, `base_price_*` | **Congelados** (legado). Serão removidos numa migração de limpeza futura |

Orçamentos antigos mantêm o número. `quotes.number` continua existindo como identificador interno.

## ⚠️ Ordem obrigatória

O código novo (`schema.prisma`) lê as colunas novas. Por isso:

1. **Aplicar o SQL no banco primeiro.**
2. **Só depois** mesclar/fazer deploy do PR.

O código antigo continua funcionando no banco migrado (as colunas novas têm `DEFAULT 'branch-angra'`).
O contrário não: código novo em banco não migrado dá erro de coluna inexistente.
**Atenção:** o preview da Vercel deste PR usa o mesmo `DATABASE_URL` de produção; não abra o preview antes de migrar
(ou use um banco de teste separado só para Preview).

## Passo a passo (Supabase → SQL Editor)

1. **Backup.** Supabase → Database → Backups (confira se há backup recente) **e** faça um dump:
   ```bash
   pg_dump "$DATABASE_URL" --no-owner -Fc -f backup-antes-filiais.dump
   ```
2. Rode `01_enum.sql` (sozinho, fora de transação).
3. Rode `02_migrate.sql` (uma transação: se der erro, nada muda).
4. Rode `03_verify.sql`: **todas as linhas devem dar `ok = t`**.
5. Faça o deploy do código novo.
6. Rode `04_resync_angra.sql` (copia para Angra qualquer saldo/preço alterado entre os passos 3 e 5; idempotente).
7. **Revise os preços de Paraty.** Eles começam **iguais aos de Angra** só como ponto de partida
   (`product_prices` com `branch_id = 'branch-paraty'`). Preencha endereço e telefone de Paraty em `branches`.

Enquanto o estoque de Paraty for zero, nada vende lá; os preços podem ser ajustados antes da primeira entrada.

## Rollback

`99_rollback.sql` remove tudo o que for das filiais e devolve Angra ao estado anterior (os dados legados em `products`
nunca foram alterados). Só use **antes** de usar Paraty. Os dois valores novos do enum permanecem (inofensivos).
Na dúvida, restaure o dump do passo 1.

## Como foi validado

- `prisma migrate diff` entre o banco migrado e o `schema.prisma`: **vazio** (idênticos).
- Migração sobre banco com orçamentos nº 118–120, venda, movimentação, pedido pendente, frete, meta e sessão: ok.
- Numeração: 30 inserções simultâneas por filial → Angra 118–152 e Paraty 1–32, sem repetição e sem buracos.
- Rollback e `prisma db push` em banco vazio: ok. Seed rodado duas vezes: ok.

## Guia completo

Veja `GUIA-PASSO-A-PASSO.md` (inclui backup, deploy e configuração de Paraty). O arquivo `05_trigger_numeracao.sql` só serve para bancos criados com `prisma db push`; em produção a trigger já vem no `02`.

## Próximas etapas (código)

2. Sessão com filial + visão (Angra / Paraty / Ambas) e validação de sessão no `proxy.ts`.
3. Nova tela de login e seletor de visão.
4. Módulos por filial: estoque, produtos, orçamentos, vendas, contas a receber, pedidos pendentes, dashboard, relatórios, fretes, configurações.
5. Transferência de estoque e regra da venda (filial que tem o estoque, com confirmação).
