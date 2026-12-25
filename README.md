# HY Handmade Leather Products

Premium e-commerce storefront and owner CMS for a handmade leather brand in Egypt. Built with Next.js App Router, React, TypeScript, Tailwind CSS, and Supabase.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build
```

Copy `.env.example` to `.env.local` and configure the Supabase public values. Admin access is assigned to authenticated user IDs through Supabase roles. The service-role key is only needed temporarily to seed the initial data; never expose it in browser code or add it to Vercel.

## Storefront routes

- `/` – home
- `/shop` – catalog search, category/collection filters and sorting
- `/products/[slug]` – product details, variants, stock-aware cart controls and wishlist
- `/cart`, `/wishlist`, `/checkout` – cart and wishlist, quantities, totals and order-request handoff
- `/about`, `/contact`, `/custom-orders` – brand information and inquiry forms
- `/admin` – authenticated owner dashboard

Without Supabase public configuration, the storefront uses its existing local catalog and content. With Supabase configured, published products, categories, collections, and content are read from the database. Cart and wishlist remain visitor-specific browser data. Checkout and inquiry forms prepare a WhatsApp message; they do not process payments, transmit orders to a backend, or confirm availability. Newsletter signup is not persisted to a mailing-list service.

## Supabase CMS setup

1. Copy the Supabase project URL and publishable (or legacy anon) key into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. In the Supabase SQL Editor, run the migrations in filename order: `202611120001_cms.sql`, `202612170001_phase1_admin_roles_soft_delete.sql`, then `202612170002_phase2_categories_offers.sql`.
3. Disable public sign-ups, enable email sign-in, set the Site URL, and allow both `http://localhost:3000/admin/auth/callback` and `https://YOUR_PRODUCTION_HOST/admin/auth/callback` as redirect URLs.
4. Create or invite each administrator Auth user, then assign the admin role separately through a trusted Supabase SQL session:
   `insert into public.cms_admin_roles (user_id, role) select id, 'admin' from auth.users where lower(email) = lower('admin@example.com') on conflict (user_id) do nothing;`
   Replace the example email with the account to grant access to. Public accounts cannot grant themselves admin access.
5. For the one-time initial import only, add `SUPABASE_SERVICE_ROLE_KEY` to your ignored local `.env.local`, then run `npm run cms:seed`. The import ignores existing rows, preserving existing edits and IDs. Remove the service-role key when finished; never configure it in Vercel.
6. Add only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to Vercel environments as appropriate. Redeploy after setting them.
7. Visit `/admin/login`, request a sign-in link for an account with an assigned admin role, and complete login.

Product image uploads are resized (maximum 1800px) and converted to WebP in the browser when supported, then stored in Supabase Storage. Videos are stored as uploaded; transcoding is not included. Media files are public so storefront product images and videos can load without exposing admin operations. Database writes, media uploads, and deletes require an authenticated user with the admin role.

## Structure

- `src/app` – storefront pages, admin pages, and API routes
- `src/components` – layout, store, forms, and CMS dashboard
- `src/data` – current catalog and fallback content used before CMS setup
- `src/services` – storefront catalog and site-content access
- `src/lib/supabase`, `src/lib/cms` – Supabase clients, authorization, and validation
- `supabase/migrations` – database schema, storage, and RLS policies
- `scripts/seed-cms.ts` – one-time import of the existing catalog/content
- `public/images` – local storefront photography and image fallbacks
