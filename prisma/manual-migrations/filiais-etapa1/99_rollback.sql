-- Filiais — Etapa 1: ROLLBACK. Só use ANTES de começar a usar Paraty:
-- apaga tudo o que for de Paraty e as tabelas por filial. Angra volta ao estado anterior
-- (os dados legados em products nunca foram alterados). Faça o backup antes, de qualquer forma.
-- Os valores TRANSFER_OUT/TRANSFER_IN do enum permanecem (inofensivos; o Postgres não remove valores de enum).
BEGIN;
DROP TRIGGER IF EXISTS quotes_assign_branch_seq ON "quotes";
DROP FUNCTION IF EXISTS assign_quote_branch_seq();

DROP TABLE IF EXISTS "product_stocks";
DROP TABLE IF EXISTS "product_prices";

ALTER TABLE "timeline_events" DROP COLUMN "branch_id";
ALTER TABLE "pending_orders"  DROP COLUMN "branch_id";
ALTER TABLE "sales"           DROP COLUMN "branch_id";
ALTER TABLE "quotes"          DROP COLUMN "branch_seq", DROP COLUMN "branch_id";
ALTER TABLE "freight_zones"   DROP COLUMN "branch_id";
ALTER TABLE "stock_movements" DROP COLUMN "transfer_id", DROP COLUMN "branch_id";
ALTER TABLE "sessions"        DROP COLUMN "branch_id";

CREATE UNIQUE INDEX "freight_zones_name_key" ON "freight_zones"("name");
DROP TABLE "branches";
COMMIT;
