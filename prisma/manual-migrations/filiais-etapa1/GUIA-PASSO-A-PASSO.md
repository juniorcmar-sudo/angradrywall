# Guia: colocar Angra + Paraty no ar (passo a passo)

Você só mexe no **Supabase** (banco) e no **GitHub** (botão de merge). O resto é automático (Vercel).

> Regra de ouro: **banco primeiro, código depois.** O código novo lê colunas que ainda não existem no banco atual.

## 0. Antes de começar
- Escolha um horário com pouco movimento (~15 min). Avise a equipe: **todos terão que entrar de novo** (login novo com escolha de filial).
- Tenha à mão os arquivos desta pasta (`prisma/manual-migrations/filiais-etapa1/`): `01_enum.sql`, `02_migrate.sql`, `03_verify.sql`, `04_resync_angra.sql`. Abra cada um no GitHub (botão **Raw** → copiar tudo).

## 1. Backup (obrigatório)
Supabase → seu projeto → **Database → Backups**.
- Plano **Pro**: confira que existe backup de hoje (ou clique em *Create backup*/PITR se disponível).
- Plano **Free** (não tem backup automático): faça um dump no seu computador:
  ```bash
  pg_dump "postgresql://postgres:SUA_SENHA@db.uyixiqymawhomkowyjwp.supabase.co:5432/postgres" --no-owner -Fc -f backup-antes-filiais.dump
  ```
  (a senha está em *Project Settings → Database*). Sem terminal? Em **Table Editor**, exporte CSV pelo menos de: `products`, `quotes`, `quote_items`, `sales`, `sale_items`, `stock_movements`, `customers`, `settings`.

## 2. Rodar o SQL (Supabase → SQL Editor → New query)
Rode **um arquivo por vez**, na ordem:
1. **`01_enum.sql`** → cole → **Run**. (Resultado esperado: "Success".)
2. **`02_migrate.sql`** → cole → **Run**. É uma transação: se der erro, **nada** muda. Se der erro, copie a mensagem e me mande.
3. **`03_verify.sql`** → cole → **Run**. Todas as linhas devem mostrar `ok = true`. Se alguma der `false`, **pare** e me avise.

Neste ponto o site antigo continua funcionando normalmente (a migração só adiciona coisas).

## 3. Colocar o código novo no ar (GitHub)
Os PRs estão empilhados: #5 (banco) → #6 (login/sessão) → #7 (estoque) → #8 (módulos).
Jeito mais simples: abra o **PR #8**, clique em **Edit** (ao lado do título) e mude a **base** para `main`; depois **Ready for review → Merge**. Isso leva tudo de uma vez (#5, #6, #7 e #8 e também o rate limit do #3). Os PRs #5–#7 ficam como mesclados/fechados.
- **NÃO mescle o PR #4** (protótipo com dados falsos).
- A Vercel faz o deploy sozinha (~2 min). Acompanhe em vercel.com → projeto → Deployments até ficar **Ready**.

> ⚠️ Atenção: o *preview* da Vercel usa o mesmo banco de produção. Não abra previews antes do passo 2.

## 4. Logo depois do deploy: `04_resync_angra.sql`
SQL Editor → cole `04_resync_angra.sql` → Run.
- Serve para copiar para Angra qualquer estoque/preço que o sistema **antigo** tenha alterado entre o passo 2 e o deploy.
- ⚠️ Rode **uma única vez, imediatamente após o deploy e ANTES de qualquer venda/entrada no sistema novo.** Depois que o sistema novo for usado, **nunca mais rode** (ele sobrescreveria o estoque atual de Angra com o valor antigo congelado).
- Se ninguém mexeu em estoque/preço entre o passo 2 e o deploy, pode pular.

## 5. Primeiro acesso e configuração de Paraty
1. Abra o site → senha → **Angra**. (Todos precisam logar de novo.)
2. **Configurações** → card **Paraty**: endereço, telefone e meta mensal → Salvar.
3. **Produtos** → editar um produto → bloco **Preços Paraty** (começam iguais aos de Angra; ajuste os que diferem).
4. **Fretes** → visão **Paraty** (ou "Ambas" escolhendo Paraty) → cadastre os bairros de Paraty.
5. **Estoque** → *Registrar Entrada/Saída* → filial **Paraty** → dê entrada no estoque inicial (ou **Transferir** de Angra).
6. Teste: entre como **Paraty** (tela de login → "Paraty") e confira que só aparecem dados de Paraty; crie um orçamento: deve nascer **#P1**.

## 6. Conferência rápida (5 minutos)
- Angra: orçamentos antigos continuam com os mesmos números (#118…).
- Estoque de Angra igual ao de antes.
- Orçamento Angra → Confirmar Pago (PIX) → baixa estoque de Angra.
- Orçamento Paraty sem estoque em Paraty mas com em Angra → ao pagar aparece a **caixa de confirmação** para vender pelo estoque de Angra.
- PDF/cupom de Paraty: número `Nº P0001` e endereço/telefone de Paraty.

## Se algo der errado
- Erro no `02`: nada mudou. Me mande a mensagem.
- Problema depois do deploy: na Vercel → Deployments → deploy anterior → **Promote to Production** (volta o código antigo; o banco migrado continua compatível).
- Quer desfazer o banco (só se **ainda não usou Paraty**): rode `99_rollback.sql`. Na dúvida, restaure o backup do passo 1.
