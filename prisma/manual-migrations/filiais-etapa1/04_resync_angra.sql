-- Filiais — Etapa 1 / passo 4: rode logo DEPOIS do deploy do código novo.
-- Entre o passo 2 e o deploy, o código antigo ainda grava saldo/preço em products.
-- Isto copia esses valores de volta para Angra (idempotente; só Angra, nunca Paraty).
UPDATE product_stocks ps
   SET stock = p.stock, minimum_stock = p.minimum_stock, active = p.active, updated_at = CURRENT_TIMESTAMP
  FROM products p WHERE p.id = ps.product_id AND ps.branch_id = 'branch-angra';

UPDATE product_prices pp
   SET price_common = p.base_price_common, price_drywall = p.base_price_drywall, updated_at = CURRENT_TIMESTAMP
  FROM products p WHERE p.id = pp.product_id AND pp.branch_id = 'branch-angra';

-- Produtos criados nesse intervalo ainda não têm linhas por filial:
INSERT INTO product_stocks (product_id, branch_id, stock, minimum_stock, active, updated_at)
SELECT p.id, b.id, CASE WHEN b.id='branch-angra' THEN p.stock ELSE 0 END,
       CASE WHEN b.id='branch-angra' THEN p.minimum_stock ELSE 0 END, p.active, CURRENT_TIMESTAMP
  FROM products p CROSS JOIN branches b
ON CONFLICT (product_id, branch_id) DO NOTHING;

INSERT INTO product_prices (product_id, branch_id, price_common, price_drywall, updated_at)
SELECT p.id, b.id, p.base_price_common, p.base_price_drywall, CURRENT_TIMESTAMP
  FROM products p CROSS JOIN branches b
ON CONFLICT (product_id, branch_id) DO NOTHING;
