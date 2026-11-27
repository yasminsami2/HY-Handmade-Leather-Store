# HY Handmade Leather Products

Premium e-commerce storefront and owner CMS for a handmade leather brand in Egypt. Built with Next.js App Router, React, TypeScript, Tailwind CSS, and Supabase.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build
```

Copy `.env.example` to `.env.local` and configure the Supabase public values and owner email. The service-role key is only needed temporarily to seed the initial data; never expose it in browser code or add it to Vercel.

## Storefront routes

- `/` – home
- `/shop` – catalog search, category/collection filters and sorting
- `/products/[slug]` – product details, variants, stock-aware cart controls and wishlist
- `/cart`, `/wishlist`, `/checkout` – cart and wishlist, quantities, totals and order-request handoff
- `/about`, `/contact`, `/custom-orders` – brand information and inquiry forms
- `/admin` – authenticated owner dashboard

Without Supabase public configuration, the storefront uses its existing local catalog and content. With Supabase configured, published products, categories, collections, and content are read from the database. Cart and wishlist remain visitor-specific browser data. Checkout and inquiry forms prepare a WhatsApp message; they do not process payments, transmit orders to a backend, or confirm availability. Newsletter signup is not persisted to a mailing-list service.

## Supabase CMS setup

1. Create/use the Supabase project and copy its project URL and publishable (or legacy anon) key into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Set `CMS_ADMIN_EMAIL` to the owner's email (`hyhandemade@gmail.com` for the current migration).
2. In the Supabase SQL Editor, run `supabase/migrations/202611120001_cms.sql`. It creates the CMS schema, owner allowlist, row-level security policies, and public media bucket.
3. In Supabase Authentication, invite/create the owner Auth user using the same email. Enable email sign-in, disable public sign-ups, set the production Site URL, and allow both `http://localhost:3000/admin/auth/callback` and `https://YOUR_PRODUCTION_HOST/admin/auth/callback` as redirect URLs.
4. For the one-time initial import only, add `SUPABASE_SERVICE_ROLE_KEY` to your ignored local `.env.local`, then run `npm run cms:seed`. The import ignores existing rows, so running it again does not overwrite CMS edits. Remove the service-role key from the local file when finished. Do not configure this key in Vercel.
5. Add only `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `CMS_ADMIN_EMAIL` to the Vercel Production, Preview, and Development environments as appropriate. Redeploy after setting them.
6. Visit `/admin/login`, request the sign-in link using the invited owner email, and complete login. The first successful callback links that Auth user to the allowlisted CMS owner record.

Product image uploads are resized (maximum 1800px) and converted to WebP in the browser when supported, then stored in Supabase Storage. Videos are stored as uploaded; transcoding is not included. Media files are public so storefront product images and videos can load without exposing admin operations. Database writes, media uploads, and deletes require the authenticated allowlisted admin.

## Structure

- `src/app` – storefront pages, admin pages, and API routes
- `src/components` – layout, store, forms, and CMS dashboard
- `src/data` – current catalog and fallback content used before CMS setup
- `src/services` – storefront catalog and site-content access
- `src/lib/supabase`, `src/lib/cms` – Supabase clients, authorization, and validation
- `supabase/migrations` – database schema, storage, and RLS policies
- `scripts/seed-cms.ts` – one-time import of the existing catalog/content
- `public/images` – local storefront photography and image fallbacks
