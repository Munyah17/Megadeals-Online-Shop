# Temporary demo mode

The demo portals exist only to let the team test role-specific UI and mock workflows before a Supabase project is connected.

## Entry points
- `/demo-login` — choose a demo account
- `/super-admin` — Super Admin demo when Supabase environment variables are absent
- `/portal/admin`
- `/portal/staff`
- `/portal/vendor`
- `/portal/customer`

## Demo accounts

All accounts use the same temporary password: `MegaDeals@123`.

| Role | Email |
|---|---|
| Super Admin | `superadmin@megadeals.demo` |
| Admin | `admin@megadeals.demo` |
| Staff | `staff@megadeals.demo` |
| Vendor | `vendor@megadeals.demo` |
| Customer | `customer@megadeals.demo` |

## Behaviour
- Demo sign-in is hardcoded in the frontend.
- Demo orders, products, tasks, approvals and payout requests are sample data.
- Some configuration values are stored in browser local storage to make UI testing feel continuous.
- No demo action calls Supabase or a payment/logistics provider.
- Demo sessions and credentials are not production authentication.

## Removal
Remove the demo portal entry from `src/main.jsx`, the demo link in the storefront header, and `src/demo/DemoPortal.jsx` before production authentication is enabled. Use Supabase Auth and database-enforced RBAC for all real users and protected operations.
