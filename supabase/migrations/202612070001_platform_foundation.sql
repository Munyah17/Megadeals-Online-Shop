-- Megadeals platform foundation: identity, RBAC, configuration and audit.
-- Apply with Supabase CLI or the SQL Editor. Never expose the service_role key in a browser.

create extension if not exists pgcrypto;

create table if not exists public.marketplace_roles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  is_system boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.marketplace_permissions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.role_permissions (
  role_id uuid not null references public.marketplace_roles(id) on delete cascade,
  permission_id uuid not null references public.marketplace_permissions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(role_id, permission_id)
);

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  email text,
  avatar_url text,
  status text not null default 'active' check (status in ('active','suspended','pending')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_role_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id uuid not null references public.marketplace_roles(id) on delete restrict,
  assigned_by uuid references auth.users(id) on delete set null,
  scope_type text not null default 'platform' check (scope_type in ('platform','vendor','self')),
  scope_id uuid,
  created_at timestamptz not null default now(),
  unique(user_id, role_id, scope_type, scope_id)
);

create table if not exists public.platform_settings (
  key text primary key,
  label text not null,
  description text,
  value jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.configuration_revisions (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null,
  revision integer not null,
  label text not null,
  description text,
  value jsonb not null,
  changed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(setting_key, revision)
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists user_role_assignments_user_idx on public.user_role_assignments(user_id);
create index if not exists audit_logs_created_idx on public.audit_logs(created_at desc);
create index if not exists configuration_revisions_key_idx on public.configuration_revisions(setting_key, revision desc);

insert into public.marketplace_roles(code,name,description,sort_order) values
 ('super_admin','Super Admin','Unrestricted platform governance and configuration',1),
 ('admin','Admin','Marketplace-wide management within assigned permissions',2),
 ('staff','Staff','Operational access limited to assigned responsibilities',3),
 ('vendor','Vendor','Seller workspace and own catalogue, orders and earnings',4),
 ('customer','Customer','Customer account, orders and support',5)
on conflict(code) do update set name=excluded.name,description=excluded.description,sort_order=excluded.sort_order;

insert into public.marketplace_permissions(code,name,description) values
 ('platform.read','View platform control centre','Read platform configuration and system status'),
 ('platform.manage','Manage platform configuration','Create and update platform-wide settings'),
 ('users.read','View users','View platform user directory'),
 ('users.manage','Manage users and role assignments','Manage user accounts and role assignments'),
 ('rbac.manage','Manage role permissions','Configure role permission grants'),
 ('audit.read','View audit history','Read sensitive platform activity'),
 ('marketplace.manage','Manage marketplace operations','Manage marketplace-wide catalogue and operations')
on conflict(code) do update set name=excluded.name,description=excluded.description;

-- Super Admin receives all permissions. Other roles begin with no elevated grants;
-- their least-privilege policies are added as their portal modules are implemented.
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.marketplace_roles r cross join public.marketplace_permissions p
where r.code='super_admin' on conflict do nothing;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path=public
as $$
 select exists(
  select 1 from public.user_role_assignments ura
  join public.marketplace_roles r on r.id=ura.role_id
  where ura.user_id=auth.uid() and r.code='super_admin' and ura.scope_type='platform'
 );
$$;

create or replace function public.has_permission(permission_code text)
returns boolean language sql stable security definer set search_path=public
as $$
 select public.is_super_admin() or exists(
  select 1 from public.user_role_assignments ura
  join public.role_permissions rp on rp.role_id=ura.role_id
  join public.marketplace_permissions p on p.id=rp.permission_id
  where ura.user_id=auth.uid() and p.code=permission_code
 );
$$;

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path=public
as $$
declare customer_role uuid;
begin
 insert into public.user_profiles(id,display_name,email)
 values(new.id,coalesce(new.raw_user_meta_data->>'display_name',new.raw_user_meta_data->>'full_name'),new.email)
 on conflict(id) do update set email=excluded.email,updated_at=now();
 select id into customer_role from public.marketplace_roles where code='customer';
 if customer_role is not null then
  insert into public.user_role_assignments(user_id,role_id,scope_type)
  values(new.id,customer_role,'self') on conflict do nothing;
 end if;
 return new;
end;
$$;

drop trigger if exists on_auth_user_created_megadeals on auth.users;
create trigger on_auth_user_created_megadeals after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

create or replace function public.record_platform_setting_revision()
returns trigger language plpgsql security definer set search_path=public
as $$
declare next_revision integer;
begin
 select coalesce(max(revision),0)+1 into next_revision
 from public.configuration_revisions where setting_key=new.key;
 insert into public.configuration_revisions(setting_key,revision,label,description,value,changed_by)
 values(new.key,next_revision,new.label,new.description,new.value,auth.uid());
 insert into public.audit_logs(actor_id,action,resource_type,resource_id,metadata)
 values(auth.uid(),case when tg_op='INSERT' then 'created' else 'updated' end,'platform_setting',new.key,
 jsonb_build_object('label',new.label,'revision',next_revision));
 new.updated_at=now();
 return new;
end;
$$;

drop trigger if exists platform_settings_revision on public.platform_settings;
create trigger platform_settings_revision before insert or update on public.platform_settings
for each row execute procedure public.record_platform_setting_revision();

alter table public.marketplace_roles enable row level security;
alter table public.marketplace_permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_profiles enable row level security;
alter table public.user_role_assignments enable row level security;
alter table public.platform_settings enable row level security;
alter table public.configuration_revisions enable row level security;
alter table public.audit_logs enable row level security;

create policy "roles visible to authenticated users" on public.marketplace_roles for select to authenticated using (true);
create policy "permissions visible to authenticated users" on public.marketplace_permissions for select to authenticated using (true);
create policy "role permission grants visible to authenticated users" on public.role_permissions for select to authenticated using (true);
create policy "users read own profile or authorised directory" on public.user_profiles for select to authenticated using (id=auth.uid() or public.has_permission('users.read'));
create policy "users update own basic profile" on public.user_profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy "admins manage profiles" on public.user_profiles for all to authenticated using (public.has_permission('users.manage')) with check (public.has_permission('users.manage'));
create policy "users read own assignments or managers read all" on public.user_role_assignments for select to authenticated using (user_id=auth.uid() or public.has_permission('users.manage'));
create policy "role managers assign roles" on public.user_role_assignments for all to authenticated using (public.has_permission('users.manage')) with check (public.has_permission('users.manage'));
create policy "public settings readable" on public.platform_settings for select to anon,authenticated using (is_public or public.has_permission('platform.read'));
create policy "authorised platform configuration read" on public.platform_settings for select to authenticated using (public.has_permission('platform.read'));
create policy "authorised platform configuration write" on public.platform_settings for all to authenticated using (public.has_permission('platform.manage')) with check (public.has_permission('platform.manage'));
create policy "configuration revisions readable by auditors" on public.configuration_revisions for select to authenticated using (public.has_permission('audit.read'));
create policy "audit logs readable by auditors" on public.audit_logs for select to authenticated using (public.has_permission('audit.read'));

grant usage on schema public to anon, authenticated;
grant select on public.platform_settings to anon, authenticated;
grant select on public.marketplace_roles,public.marketplace_permissions,public.role_permissions to authenticated;
grant select on public.user_profiles to authenticated;
revoke insert,update,delete on public.user_profiles from authenticated;
grant update(display_name,avatar_url) on public.user_profiles to authenticated;
grant select,insert,update,delete on public.user_role_assignments to authenticated;
grant select,insert,update,delete on public.platform_settings to authenticated;
grant select on public.configuration_revisions,public.audit_logs to authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.has_permission(text) to authenticated;

insert into public.platform_settings(key,label,description,value,is_public) values
 ('store_identity','Store identity','Public marketplace identity and contact details','{"store_name":"Megadeals","tagline":"Shop More. Save More.","support_email":"","support_phone":"","logo_url":""}',true),
 ('storefront_theme','Storefront theme','Brand colours and appearance tokens','{"primary_color":"#087b49","secondary_color":"#102b4d","accent_color":"#eaf8f1","font_family":"DM Sans"}',true),
 ('storefront_content','Storefront content','Global text and footer content','{"announcement":"","about_text":"","footer_note":"","copyright_text":"© Megadeals. All rights reserved."}',true),
 ('marketplace_controls','Marketplace controls','Global marketplace behaviour and feature switches','{"vendor_registration_enabled":true,"customer_registration_enabled":true,"maintenance_mode":false,"vendor_products_require_approval":true}',false)
on conflict(key) do nothing;

-- Bootstrap the first Super Admin manually after creating their Auth account.
-- Run this statement in the Supabase SQL Editor, replacing the email:
-- insert into public.user_role_assignments(user_id,role_id,assigned_by,scope_type)
-- select u.id,r.id,u.id,'platform' from auth.users u
-- join public.marketplace_roles r on r.code='super_admin'
-- where u.email='YOUR_ADMIN_EMAIL'
-- on conflict do nothing;
