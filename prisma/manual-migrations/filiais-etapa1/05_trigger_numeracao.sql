-- Numeração de orçamentos por filial (trigger). IDEMPOTENTE.
-- O Prisma NÃO cria triggers: bancos criados por `prisma db push` precisam deste arquivo
-- (o seed já o aplica). Em produção a mesma trigger já é criada pelo 02_migrate.sql.
-- Mantenha o conteúdo igual ao passo 5 do 02_migrate.sql.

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

DROP TRIGGER IF EXISTS quotes_assign_branch_seq ON "quotes";
CREATE TRIGGER quotes_assign_branch_seq
  BEFORE INSERT ON "quotes"
  FOR EACH ROW EXECUTE FUNCTION assign_quote_branch_seq();
