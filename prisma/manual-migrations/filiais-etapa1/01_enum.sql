-- Filiais — Etapa 1 / passo 1: novos valores do enum de movimentação de estoque.
-- Rode ANTES do 02_migrate.sql, FORA de transação (é só colar e executar no SQL Editor do Supabase).
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'TRANSFER_OUT';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'TRANSFER_IN';
