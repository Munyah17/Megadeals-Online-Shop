-- Keep supplier cost and internal supplier IDs private.
drop policy if exists "public reads approved available inventory" on public.supplier_inventory;
revoke all on public.supplier_inventory from anon;
grant select,insert,update,delete on public.supplier_inventory to authenticated;
-- Public catalogue consumers use the curated view only; it deliberately excludes
-- supplier identity, supplier cost, contact data and internal inventory metadata.
grant select on public.public_store_products to anon,authenticated;
