-- Supplier inventory, private supplier access and centrally controlled retail markup.
create table if not exists public.supplier_accounts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null unique references auth.users(id) on delete cascade,
 internal_name text not null,
 status text not null default 'active' check(status in ('active','suspended')),
 contact_name text,
 internal_notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.supplier_inventory (
 id uuid primary key default gen_random_uuid(),
 supplier_id uuid not null references public.supplier_accounts(id) on delete cascade,
 title text not null,
 sku text,
 category text not null default 'Phones & Tablets',
 description text not null default '',
 supplier_cost numeric(12,2) not null check(supplier_cost >= 0),
 stock_quantity integer not null default 0 check(stock_quantity >= 0),
 availability_status text not null default 'available' check(availability_status in ('available','unavailable','discontinued')),
 approval_status text not null default 'pending' check(approval_status in ('pending','approved','rejected')),
 images text[] not null default '{}',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.markup_rules (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 scope_type text not null check(scope_type in ('global','supplier','category','product')),
 supplier_id uuid references public.supplier_accounts(id) on delete cascade,
 category text,
 product_id uuid references public.supplier_inventory(id) on delete cascade,
 markup_type text not null check(markup_type in ('percentage','fixed')),
 markup_value numeric(12,2) not null check(markup_value >= 0),
 priority integer not null default 0,
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint markup_scope_fields check (
  (scope_type='global' and supplier_id is null and category is null and product_id is null) or
  (scope_type='supplier' and supplier_id is not null and category is null and product_id is null) or
  (scope_type='category' and supplier_id is null and category is not null and product_id is null) or
  (scope_type='product' and supplier_id is null and category is null and product_id is not null)
 )
);
create index if not exists supplier_inventory_supplier_idx on public.supplier_inventory(supplier_id);
create index if not exists supplier_inventory_publish_idx on public.supplier_inventory(approval_status,availability_status);
create index if not exists markup_rules_lookup_idx on public.markup_rules(is_active,scope_type,priority desc);

create or replace function public.is_supplier_user(target_supplier uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.supplier_accounts s where s.id=target_supplier and s.user_id=auth.uid() and s.status='active'); $$;
grant execute on function public.is_supplier_user(uuid) to authenticated;

create or replace function public.guard_supplier_inventory_fields()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
 if public.is_super_admin() or public.has_permission('marketplace.manage') then return new; end if;
 if tg_op='INSERT' then new.approval_status:='pending';
 else new.approval_status:=old.approval_status; end if;
 return new;
end; $$;
drop trigger if exists supplier_inventory_guard on public.supplier_inventory;
create trigger supplier_inventory_guard before insert or update on public.supplier_inventory
for each row execute function public.guard_supplier_inventory_fields();

alter table public.supplier_accounts enable row level security;
alter table public.supplier_inventory enable row level security;
alter table public.markup_rules enable row level security;

create policy "supplier sees own account or admins manage" on public.supplier_accounts
 for select to authenticated using (user_id=auth.uid() or public.has_permission('marketplace.manage'));
create policy "admins manage supplier accounts" on public.supplier_accounts
 for all to authenticated using (public.has_permission('marketplace.manage')) with check (public.has_permission('marketplace.manage'));

create policy "public reads approved available inventory" on public.supplier_inventory
 for select to anon,authenticated using (approval_status='approved' and availability_status='available' and stock_quantity>0);
create policy "supplier reads own inventory" on public.supplier_inventory
 for select to authenticated using (public.is_supplier_user(supplier_id) or public.has_permission('marketplace.manage'));
create policy "supplier inserts own inventory" on public.supplier_inventory
 for insert to authenticated with check (public.is_supplier_user(supplier_id));
create policy "supplier updates own inventory" on public.supplier_inventory
 for update to authenticated using (public.is_supplier_user(supplier_id) or public.has_permission('marketplace.manage'))
 with check (public.is_supplier_user(supplier_id) or public.has_permission('marketplace.manage'));
create policy "supplier deletes own inventory" on public.supplier_inventory
 for delete to authenticated using (public.is_supplier_user(supplier_id) or public.has_permission('marketplace.manage'));

create policy "admins manage markup rules" on public.markup_rules
 for all to authenticated using (public.has_permission('marketplace.manage')) with check (public.has_permission('marketplace.manage'));

-- Product-specific > supplier-specific > category-specific > global rule.
create or replace view public.public_store_products as
select i.id,i.title,i.category,i.description,
       round(case
         when mr.markup_type='percentage' then i.supplier_cost * (1 + mr.markup_value/100)
         when mr.markup_type='fixed' then i.supplier_cost + mr.markup_value
         else i.supplier_cost
       end,2) as retail_price,
       i.images,
       (i.stock_quantity>0 and i.availability_status='available') as in_stock
from public.supplier_inventory i
left join lateral (
 select r.markup_type,r.markup_value
 from public.markup_rules r
 where r.is_active and (
  r.scope_type='product' and r.product_id=i.id or
  r.scope_type='supplier' and r.supplier_id=i.supplier_id or
  r.scope_type='category' and r.category=i.category or
  r.scope_type='global'
 )
 order by case r.scope_type when 'product' then 4 when 'supplier' then 3 when 'category' then 2 else 1 end desc,r.priority desc,r.updated_at desc
 limit 1
) mr on true
where i.approval_status='approved' and i.availability_status='available' and i.stock_quantity>0;
grant select on public.public_store_products to anon,authenticated;
grant select,insert,update,delete on public.supplier_accounts,public.supplier_inventory,public.markup_rules to authenticated;

insert into public.marketplace_permissions(code,name,description) values
 ('inventory.manage','Manage supplier inventory and pricing','Manage supplier accounts, inventory approvals and retail markup rules')
on conflict(code) do nothing;
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.marketplace_roles r cross join public.marketplace_permissions p
where r.code='super_admin' and p.code='inventory.manage' on conflict do nothing;

create or replace function public.is_supplier_user(target_supplier uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.supplier_accounts s where s.id=target_supplier and s.user_id=auth.uid() and s.status='active'); $$;
