-- Filiais — Etapa 1 / passo 3: conferência. Todas as linhas devem mostrar ok = true.
-- IMPORTANTE: rode logo depois do 02 (antes de usar Paraty). Depois de criar orçamentos em Paraty, "preservaram o número" deixa de valer (esperado).
SELECT 'filiais criadas' AS check, (SELECT count(*) FROM branches) = 2 AS ok;
SELECT 'orçamentos sem filial/número' AS check,
       (SELECT count(*) FROM quotes WHERE branch_id IS NULL OR branch_seq = 0) = 0 AS ok;
SELECT 'orçamentos preservaram o número' AS check,
       (SELECT count(*) FROM quotes WHERE branch_seq <> number) = 0 AS ok;
SELECT 'contador de Angra > maior número' AS check,
       (SELECT next_quote_seq FROM branches WHERE id='branch-angra') > COALESCE((SELECT max(branch_seq) FROM quotes WHERE branch_id='branch-angra'),0) AS ok;
SELECT 'estoque de Angra = estoque legado' AS check,
       (SELECT count(*) FROM product_stocks ps JOIN products p ON p.id=ps.product_id
         WHERE ps.branch_id='branch-angra' AND (ps.stock<>p.stock OR ps.minimum_stock<>p.minimum_stock)) = 0 AS ok;
SELECT 'preços de Angra = preços legados' AS check,
       (SELECT count(*) FROM product_prices pp JOIN products p ON p.id=pp.product_id
         WHERE pp.branch_id='branch-angra' AND (pp.price_common<>p.base_price_common OR pp.price_drywall<>p.base_price_drywall)) = 0 AS ok;
SELECT 'todo produto tem 2 filiais (estoque e preço)' AS check,
       (SELECT count(*) FROM products p WHERE
         (SELECT count(*) FROM product_stocks WHERE product_id=p.id)<>2 OR
         (SELECT count(*) FROM product_prices WHERE product_id=p.id)<>2) = 0 AS ok;
SELECT 'Paraty sem estoque' AS check,
       (SELECT coalesce(sum(stock),0) FROM product_stocks WHERE branch_id='branch-paraty') = 0 AS ok;
SELECT 'vendas/movimentações/pedidos/fretes todos em Angra' AS check,
       (SELECT count(*) FROM sales WHERE branch_id<>'branch-angra')
     + (SELECT count(*) FROM stock_movements WHERE branch_id<>'branch-angra')
     + (SELECT count(*) FROM pending_orders WHERE branch_id<>'branch-angra')
     + (SELECT count(*) FROM freight_zones WHERE branch_id<>'branch-angra') = 0 AS ok;
SELECT 'trigger de numeração existe' AS check,
       EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='quotes_assign_branch_seq') AS ok;
