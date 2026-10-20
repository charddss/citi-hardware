# CitiHardware Store & Stock Availability System with Online Product Reservation

A full-stack web system for **CitiHardware Iligan – Tibanga**: a live product catalog with stock availability, online **product reservations** (pick up in store), plus an admin dashboard for managing inventory, reservations, customers, and store settings.

Built with **React 19 + Vite + Tailwind CSS 4** and **Supabase** (PostgreSQL, Row Level Security, RPCs, Auth, Storage).

---

## Features

### Customer (storefront)
- Browse products with search, category/brand/price/availability filters, sorting, and pagination
- Product detail pages with live stock availability (in stock / low stock / out of stock)
- **Add to cart** → review quantities in the cart, then **Reserve for pickup**; reservations move through confirmed → ready for pickup → completed
- Cancel own pending/confirmed reservations (allocation is released automatically)
- Order history, profile management, forgot-password, store location page

### Admin (`admin` role)

> Roles are **admin** and **customer** only (the staff role was removed in migration 0014).
- Dashboard: KPIs, reservations by status, stock by category, needs-attention links, recent audit activity
- Reservation management: confirm / reject (with reason) / mark ready (with instructions) / complete / cancel
- Notifications: in-app bell with unread badge — every active admin is alerted when a customer submits a reservation (mark read / mark all read; Supabase Realtime + 15s polling)
- Catalog: create/edit products, image upload, archive/restore, categories overview
- Inventory: stock in / stock out / adjustments with reasons, full movement history (manual + reservation activity)
- Customers: search, role management (admin only), suspend/restore
- Reports: reservation pipeline, top products, stock health, value signals
- Audit logs: every admin action recorded with actor and details
- Settings: store info, map coordinates, reservation expiry, low-stock default, admin registration code, homepage promotions (JSON)

### Security model
- **Postgres RLS** on every table; customers only see their own records; admins read/operate; admin-only writes guarded by `is_admin_role()`
- Sensitive RPCs (`set_user_role`, `set_user_active`, `update_settings`, `adjust_stock`, …) are `security definer` with role checks + audit logging
- Role changes are protected by the `trg_protect_profile` trigger (no self-demotion to `customer`, at least one admin remains)
- Product images: public-read bucket `product-images`, admin-only writes (Storage policies)

---

## Quick start

```bash
npm install
cp .env.example .env    # fill in your Supabase values (see below)
npm run dev             # http://localhost:5173
```

No Supabase keys configured? The app automatically runs in **demo mode** with seeded in-browser data — fully functional for evaluation. Accounts are not pre-seeded: register a customer account freely, or use the access code (`staff_registration_code` setting) to register as admin.

### Environment variables (`.env`)

| Key | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL (Dashboard → Project Settings → API) |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon/public key (safe for the browser) |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional. Enables the interactive map on the Store Location page |

> Never put the `service_role` key in `VITE_` variables.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | ESLint (baseline: 0 errors) |
| `npm test` | Vitest suite (validators, formatters, demo services, UI kit) |
| `npm run test:watch` | Vitest watch mode |
| `npm run seed:sql` | Regenerate `supabase/migrations/0008_seed.sql` + `supabase/setup.sql` from `src/data/seed-data.js` |

Live database checks (Node 18+):

```bash
node scripts/e2e-smoke.mjs customer   # customer flows against hosted Supabase (25 checks total)
node scripts/e2e-smoke.mjs admin      # admin reservation lifecycle
node scripts/storage-smoke.mjs        # storage bucket: admin upload, public read, anon write denied
```

---

## Supabase setup (hosted, no local Docker required)

The schema ships as numbered migrations in `supabase/migrations/`:

| Migration | Contents |
| --- | --- |
| `0001_enums.sql` | Roles, reservation/quotation statuses, movement types |
| `0002_tables.sql` | profiles, categories, products, inventory, stock_movements, quotations, reservations, settings, audit_logs |
| `0003_indexes_views.sql` | Indexes + `product_availability` view |
| `0004_functions_reservations.sql` | submit/confirm/reject/ready/complete/cancel reservations, stock allocation, audit helpers |
| `0005_functions_inventory_quotations.sql` | quotations, stock receive/deduct/adjust, product CRUD |
| `0006_rls_policies.sql` | Row Level Security for every table |
| `0007_triggers_storage_grants.sql` | `trg_protect_profile`, storage bucket + policies, function grants |
| `0008_seed.sql` | 10 categories, 86 sample products + initial inventory |
| `0009_fix_cancel_allocation_release.sql` | Ensures cancellation releases allocated stock |
| `0010_store_location.sql` | Verified store address + map pin coordinates |
| `0011_register_role_access_code.sql` | Optional role selection at signup guarded by `staff_registration_code` |
| `0012_drop_quotations.sql` | Removes the quotation feature (tables, enum, functions, setting) |
| `0013_fix_handle_new_user_role.sql` | Fixes signup trigger role cast (text → `user_role`) |
| `0014_remove_staff_role.sql` | Removes the staff role (roles: admin + customer), promotes staff accounts to admin |
| `0015_notifications.sql` | In-app admin notifications (table, RLS, reservation fan-out trigger, realtime) |

`supabase/setup.sql` is the single-file equivalent of all migrations (generated).

### Option A — Supabase CLI
```bash
supabase link --project-ref <project-ref>
supabase db push            # applies supabase/migrations/*.sql in order
```

### Option B — SQL Editor
Paste `supabase/setup.sql` into the Dashboard SQL Editor and run it.

### Post-setup checklist
1. **Authentication → Sign In / Providers → Email**: disable *Confirm email* if you want instant signups (or use magic links).
2. Storage bucket `product-images` is created by migration 0007 (public read, admin write).
3. Create extra admin users, then promote them:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
4. Optional: add a Google Maps browser key to `.env` for the interactive map.

---

## Architecture

```
src/
├── components/     # UI kit (Button, FormFields, Modal, Badge, States), guards, admin pagination
├── context/        # Auth, Cart (reserve draft), Toast
├── layouts/        # CustomerLayout (Header/Footer), AdminLayout (Sidebar)
├── hooks/          # React Query hooks (useCatalog, useCustomerOrders, useAdmin)
├── lib/            # Supabase client, config flags
├── pages/
│   ├── customer/   # Storefront pages
│   └── admin/      # Admin pages
├── routes/         # Route table with RequireAuth / RequireRole guards
├── services/
│   ├── demo/       # In-browser backend (localStorage) - same API surface
│   └── supabase/   # Hosted backend (tables, views, RPCs, storage)
├── utils/          # constants, zod validators, formatters
└── data/           # Seed data shared by demo mode and SQL seed generator
```

**Single API surface:** every page talks to `src/services/index.js`, which picks the demo or Supabase implementation at runtime — UI code never branches on the backend.

### Key business rules
- **Reservations:** submitting records the request (no stock held); **confirmation allocates stock** (`allocated_stock`), which reduces `available_stock = physical − allocated`. Completion deducts physical stock; cancel/reject/expire release the allocation. Expiry is driven by `reservation_expiration_hours` (default 48h) and the `expire_reservations()` RPC.
- **Cart:** adding to the cart is client-side only; quantities are validated against available stock when the reservation is submitted.
- **Availability:** `in_stock` / `low_stock` (≤ threshold) / `out_of_stock`, computed by the `product_availability` view.

### Statuses (reservations)

`pending → confirmed → ready_for_pickup → completed`, plus `rejected`, `cancelled`, `expired`.

---

## Testing

- **Unit/integration (Vitest + jsdom):** validators, formatters, and the demo backend services (catalog filters, reservation lifecycle incl. allocation release regression, admin guards/roles/settings, notification fan-out/mark-read), plus UI-kit component tests → `npm test`
- **Live E2E (`scripts/e2e-smoke.mjs`):** 25 checks against the hosted Supabase project covering RLS, RPC guards, allocation lifecycle, reservation notifications, audit logs
- **Storage (`scripts/storage-smoke.mjs`):** admin upload/read/delete + anon write rejection

## Store location (verified)
- **Address:** CitiHardware Iligan - Tibanga, Andres Bonifacio Ave, Iligan City, 9200 Lanao del Norte
- **Pin coordinates:** `8.2338621, 124.2417299` (cross-checked: OpenStreetMap "Citi Hardware" building + Wikimapia, agreeing within ~30 m)
- Set in the `settings` table (migration `0010_store_location.sql`), demo mode defaults, and seed data. Add `VITE_GOOGLE_MAPS_API_KEY` to `.env` to render the interactive map on the Store Location page.

## Placeholders to confirm with management
- Phone number and operating hours (Settings page + seed values are placeholders)
- Product images: seeded catalog uses demo data; upload real photos via Admin → Products
