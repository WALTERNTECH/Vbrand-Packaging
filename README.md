# V Brand Packaging — design & print web app

Customer app + admin dashboard for V Brand Packaging. Customers design bread bags, pouches, labels and roll film in the browser, preview them in 3D, then either send the job to V Brand for printing or buy the print-ready file. V Brand runs everything from `/admin`.

Built by Waltern Tech.

## Stack

- **Next.js 16** (App Router, client-rendered app shell) + Tailwind CSS 4, deployed on **Vercel**
- **Supabase** (project `Krypton`, all V Brand objects prefixed `vb_`): auth, Postgres, storage, realtime, edge functions
- **Fabric.js 7** design editor · **three.js / react-three-fiber** 3D mockups · **jsPDF** print-ready PDF export
- **Resend** (email), **Safaricom Daraja** (M-Pesa STK push), **Pollinations** (free AI artwork, proxied at `/api/ai-art`)

## Deploy

No environment variables are required: the Supabase URL and publishable key are public and built in (`src/lib/supabase.ts`).
Import the repo in Vercel → Framework: Next.js → Deploy. Optional overrides: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## First-time setup (in the app)

1. Open `/admin`, create an account, enter the **admin setup code** (stored in `vb_secure_settings.admin_setup_code`; shown under Admin → Settings → Team once you're in).
2. **Settings → Email alerts**: alert email(s) + Resend API key → *Send test email*.
3. **Settings → M-Pesa payments**: paybill/till number. For automatic prompts, add Daraja consumer key/secret/passkey, turn on STK push → *Test connection*.
4. **Settings → Business**: phone + WhatsApp (turns on WhatsApp buttons everywhere).
5. **Products & prices**: replace the starter prices with real ones.

All settings and products sync to the customer app instantly; new orders appear live in the admin with a chime.

## Supabase objects

Tables: `vb_profiles`, `vb_admins`, `vb_settings`, `vb_secure_settings`, `vb_products`, `vb_designs`, `vb_orders`, `vb_order_events`, `vb_payments`, `vb_email_log`.
RPCs: `vb_create_order` (prices computed server-side), `vb_submit_payment_code`, `vb_claim_admin`, `vb_add_admin`.
Buckets: `vb-designs` (customer artwork), `vb-assets` (product photos).
Edge functions (`supabase/functions`): `vb-notify` (all email), `vb-mpesa` (STK push, callback, status query, credential test).
Signups are tagged `app: vbrand` so the Krypton project's own signup trigger skips them.

## Media

`public/media/v` — factory footage (cropped, graded, watermark-free) and the hero reel.
`public/media/img` — product and portfolio photos (watermark cropped, WebP).
