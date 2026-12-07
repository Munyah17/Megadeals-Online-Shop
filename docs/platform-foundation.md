# Megadeals platform foundation

## Stack
- React + Vite frontend
- Supabase Auth for identity and sessions
- PostgreSQL for marketplace data, configuration, RBAC and audit history
- Supabase Storage will hold managed brand assets and content media in the next CMS slice

## Setup
1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Apply `supabase/migrations/202612070001_platform_foundation.sql` using the Supabase SQL Editor or Supabase CLI.
4. Create the initial administrator through Supabase Auth.
5. Run the bootstrap SQL at the bottom of the migration, replacing `YOUR_ADMIN_EMAIL`, to grant the first Super Admin platform scope.
6. Start the frontend with `npm install && npm run dev`. The Super Admin portal is at `/super-admin`.

Only the Supabase publishable/anon key belongs in frontend environment variables. Never put the service-role key in Vite, browser code, GitHub, or a public deployment.

## Security model
- New Auth users receive the Customer role from a database trigger.
- Role assignment is separate from profile data; users cannot promote themselves by editing profile metadata.
- Elevated reads and writes are protected by PostgreSQL RLS policies and permission-checking database functions.
- Super Admin bypass is resolved from a platform-scoped role assignment in the database.
- Configuration writes create an immutable revision snapshot and an audit event in the same database transaction.
- The initial Super Admin assignment is deliberately a one-time operator bootstrap through the trusted SQL Editor, not a public signup path.

## Configuration model
Settings are typed, named JSON documents rather than an unstructured global blob. This gives the platform stable configuration keys while allowing each module to evolve its own schema. The initial control centre edits store identity, theme tokens, storefront content and marketplace switches. Draft/preview/publish and media asset management will be layered onto this foundation.

## Current scope
This commit provides the first real Supabase-backed admin entry point, sign-in, role-gated data access, platform settings editing, system role visibility and audit history. It does not yet connect customer checkout, vendor workflows, product catalogue, payment processing or logistics to PostgreSQL. Those remain separate implementation slices.
