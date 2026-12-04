-- Filiais — Etapa 1 / passo 2: migração principal (Angra + Paraty).
-- Roda em UMA transação: se algo falhar, nada é alterado.
-- É ADITIVA: o código atual continua funcionando (colunas branch_id têm DEFAULT 'branch-angra'
-- e Product.stock / preços legados ficam intactos).
-- Gerado a partir de `prisma migrate diff` + preenchimento de dados manual.

BEGIN;

-- 1) Filiais -----------------------------------------------------------------
CREATE TABLE "branches" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quote_prefix" TEXT NOT NULL DEFAULT '',
    "next_quote_seq" INTEGER NOT NULL DEFAULT 1,
    "address" TEXT,
    "phone" TEXT,
    "monthly_goal" DECIMAL(10,2),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "branches_code_key" ON "branches"("code");

INSERT INTO "branches" ("id","code","name","quote_prefix","next_quote_seq","address","phone","monthly_goal","active","updated_at")
SELECT 'branch-angra','ANGRA','Angra dos Reis','',
       COALESCE((SELECT MAX("number") FROM "quotes"),0)+1,
       s."company_address", s."company_phone", s."monthly_goal", true, CURRENT_TIMESTAMP
FROM (SELECT 1) x
LEFT JOIN (SELECT * FROM "settings" ORDER BY "created_at" LIMIT 1) s ON true;

-- Endereço/telefone de Paraty: preencher depois, em Configurações (ou UPDATE manual).
INSERT INTO "branches" ("id","code","name","quote_prefix","next_quote_seq","active","updated_at")
VALUES ('branch-paraty','PARATY','Paraty','P',1,true,CURRENT_TIMESTAMP);

-- 2) Colunas novas nas tabelas existentes (tudo existente vira Angra) ---------
-- Em alguns bancos o nome único é uma CONSTRAINT (apagá-la remove o índice junto); em outros é só um índice.
ALTER TABLE "freight_zones" DROP CONSTRAINT IF EXISTS "freight_zones_name_key";
DROP INDEX IF EXISTS "freight_zones_name_key";

ALTER TABLE "sessions" ADD COLUMN     "branch_id" TEXT;

ALTER TABLE "stock_movements" ADD COLUMN     "branch_id" TEXT NOT NULL DEFAULT 'branch-angra',
ADD COLUMN     "transfer_id" TEXT;

ALTER TABLE "freight_zones" ADD COLUMN     "branch_id" TEXT NOT NULL DEFAULT 'branch-angra';

ALTER TABLE "quotes" ADD COLUMN     "branch_id" TEXT NOT NULL DEFAULT 'branch-angra',
ADD COLUMN     "branch_seq" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "sales" ADD COLUMN     "branch_id" TEXT NOT NULL DEFAULT 'branch-angra';

ALTER TABLE "pending_orders" ADD COLUMN     "branch_id" TEXT NOT NULL DEFAULT 'branch-angra';

ALTER TABLE "timeline_events" ADD COLUMN     "branch_id" TEXT;

-- Orçamentos existentes mantêm o número que já têm (branch_seq = number).
UPDATE "quotes" SET "branch_seq" = "number" WHERE "branch_seq" = 0;

-- 3) Estoque e preços por filial ----------------------------------------------
CREATE TABLE "product_stocks" (
    "product_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "minimum_stock" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "product_stocks_pkey" PRIMARY KEY ("product_id","branch_id")
);

CREATE TABLE "product_prices" (
    "product_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "price_common" DECIMAL(10,2) NOT NULL,
    "price_drywall" DECIMAL(10,2) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "product_prices_pkey" PRIMARY KEY ("product_id","branch_id")
);

-- Angra recebe exatamente o saldo e os preços de hoje.
INSERT INTO "product_stocks" ("product_id","branch_id","stock","minimum_stock","active","updated_at")
SELECT "id",'branch-angra',"stock","minimum_stock","active",CURRENT_TIMESTAMP FROM "products";

INSERT INTO "product_prices" ("product_id","branch_id","price_common","price_drywall","updated_at")
SELECT "id",'branch-angra',"base_price_common","base_price_drywall",CURRENT_TIMESTAMP FROM "products";

-- Paraty começa com estoque ZERO (nada vende até dar entrada).
-- ATENÇÃO: os preços de Paraty começam IGUAIS aos de Angra, só como ponto de partida.
-- Revise os preços de Paraty antes de liberar o uso (tela de produtos ou UPDATE em product_prices).
INSERT INTO "product_stocks" ("product_id","branch_id","stock","minimum_stock","active","updated_at")
SELECT "id",'branch-paraty',0,0,"active",CURRENT_TIMESTAMP FROM "products";

INSERT INTO "product_prices" ("product_id","branch_id","price_common","price_drywall","updated_at")
SELECT "id",'branch-paraty',"base_price_common","base_price_drywall",CURRENT_TIMESTAMP FROM "products";

-- 4) Índices e chaves estrangeiras --------------------------------------------
CREATE INDEX "product_stocks_branch_id_idx" ON "product_stocks"("branch_id");

CREATE INDEX "product_prices_branch_id_idx" ON "product_prices"("branch_id");

CREATE INDEX "stock_movements_branch_id_created_at_idx" ON "stock_movements"("branch_id", "created_at");

CREATE INDEX "stock_movements_transfer_id_idx" ON "stock_movements"("transfer_id");

CREATE UNIQUE INDEX "freight_zones_branch_id_name_key" ON "freight_zones"("branch_id", "name");

CREATE INDEX "quotes_branch_id_status_idx" ON "quotes"("branch_id", "status");

CREATE INDEX "sales_branch_id_created_at_idx" ON "sales"("branch_id", "created_at");

CREATE INDEX "pending_orders_branch_id_status_idx" ON "pending_orders"("branch_id", "status");

CREATE UNIQUE INDEX "quotes_branch_id_branch_seq_key" ON "quotes"("branch_id", "branch_seq");

ALTER TABLE "product_stocks" ADD CONSTRAINT "product_stocks_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "product_stocks" ADD CONSTRAINT "product_stocks_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "product_prices" ADD CONSTRAINT "product_prices_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "product_prices" ADD CONSTRAINT "product_prices_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "freight_zones" ADD CONSTRAINT "freight_zones_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "quotes" ADD CONSTRAINT "quotes_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "sales" ADD CONSTRAINT "sales_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "pending_orders" ADD CONSTRAINT "pending_orders_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "timeline_events" ADD CONSTRAINT "timeline_events_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 5) Numeração por filial (atômica, sem buracos) ------------------------------
-- Ao inserir um orçamento com branch_seq = 0, o banco pega o próximo número da filial.
-- O lock da linha da filial serializa inserções simultâneas.
CREATE OR REPLACE FUNCTION assign_quote_branch_seq() RETURNS trigger AS $fn$
BEGIN
  IF NEW."branch_seq" IS NULL OR NEW."branch_seq" = 0 THEN
    UPDATE "branches"
       SET "next_quote_seq" = "next_quote_seq" + 1, "updated_at" = CURRENT_TIMESTAMP
     WHERE "id" = NEW."branch_id"
    RETURNING "next_quote_seq" - 1 INTO NEW."branch_seq";
  END IF;
  RETURN NEW;
END
$fn$ LANGUAGE plpgsql;

CREATE TRIGGER quotes_assign_branch_seq
  BEFORE INSERT ON "quotes"
  FOR EACH ROW EXECUTE FUNCTION assign_quote_branch_seq();

COMMIT;
