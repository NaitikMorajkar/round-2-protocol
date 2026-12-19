# Connecting RideSync to Supabase

RideSync runs seamlessly with **Supabase PostgreSQL, Authentication, and Realtime** when configured. If environment variables are not provided yet, the app automatically falls back to clearly labelled fictional Mumbai demo data in `localStorage`.

> **Security notice:** Only put your public **Project URL** and **Anon / Publishable Key** in frontend environment variables (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`). **Never** expose your `service_role` key or database password in frontend code or commit `.env` to Git.

---

## 1. Create a Supabase Project

1. Go to [https://supabase.com/dashboard](https://supabase.com/dashboard) and click **New project**.
2. Choose an organization, give the project a name (e.g., `ridesync-mumbai`), set a strong database password, and pick the closest region (e.g., `South Asia (Mumbai)`).
3. Wait about 1–2 minutes for provisioning to finish.

---

## 2. Run the SQL Schema

1. In your Supabase Dashboard, open **SQL Editor** → **New query**.
2. Open `/supabase-schema.sql` from this repository, copy the entire file, paste it into the editor, and click **Run**.
3. Verify under **Table Editor** that all **7 tables** exist in the `public` schema:
   - `profiles`
   - `driver_verifications`
   - `rides`
   - `ride_requests`
   - `trip_locations`
   - `ratings`
   - `fare_breakdowns`

The script also configures:
- Foreign keys, check constraints, and a partial unique index preventing duplicate active bookings.
- Triggers creating a `profiles` row (and `driver_verifications` row for drivers) automatically on signup.
- A column-protection trigger preventing non-admin clients from altering `role`, `verification_status`, or rating totals directly.
- Row Level Security (RLS) policies on all 7 tables.
- Atomic PL/pgSQL RPC functions (`accept_ride_request`, `decline_ride_request`, `cancel_ride_request`, `submit_trip_rating`, `verify_driver_simulated`) with row-level locking to prevent overbooking.
- Supabase Realtime publication for live updates on `rides`, `ride_requests`, `trip_locations`, `driver_verifications`, and `ratings`.

---

## 3. Configure Environment Variables

1. In Supabase, go to **Project Settings** → **API** (or **Data API** / **API Keys**).
2. Copy:
   - **Project URL** (`https://<project-ref>.supabase.co`)
   - **anon public** key (or publishable key)
3. Copy `.env.example` to `.env` in your project root and fill in:

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_ID.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
```

4. When deploying (Vercel, Netlify, Cloudflare Pages, Cloud Run, etc.), add those exact two variable names in your host's environment variable settings and rebuild.
5. Restart the local dev server after creating or updating `.env`.

---

## 4. Configure Authentication

1. Open **Authentication** → **Providers** in Supabase and ensure **Email** is enabled.
2. *(Recommended for fast hackathon demos & avoiding rate limits)* Under **Authentication** → **Sign In / Providers** → **Email**, turn off **Confirm email** so newly registered passenger and driver accounts sign in immediately without hitting Supabase's built-in limit of ~2–4 emails/hour.
3. If you already hit `email rate limit exceeded`, either turn off **Confirm email**, add/confirm your test user directly under **Authentication** → **Users**, connect a custom SMTP server (**Project Settings** → **Authentication** → **SMTP Settings**), or wait for the hourly limit to reset.
4. Under **Authentication** → **URL Configuration**, add your local dev URL (`http://localhost:3000`) and deployed production URL to **Redirect URLs**.

---

## 5. Promote Your First Admin Account

For security, self-registration through the RideSync UI only offers **Passenger** and **Driver** roles. To create an Admin account:

1. Register a normal account through the RideSync UI (e.g., `admin@example.com`).
2. Run this in the Supabase **SQL Editor** (replace the email):

```sql
update public.profiles
set role = 'admin', verification_status = 'verified'
where email = 'admin@example.com';
```

3. Sign out and sign back in. RideSync will open the **Admin Verification Console** where you can approve or reject drivers (simulated verification).

---

## 6. End-to-End Verification Checklist

1. **Driver Registration & Verification**
   - Register a Driver account with vehicle details → confirm `profiles` and `driver_verifications` (`pending`, `is_simulated = true`) rows appear.
   - Sign in as your Admin account → click **Verify** → confirm driver status switches to `verified` in real time.
2. **Create Ride**
   - Sign in as the verified Driver → publish a Mumbai corridor ride → confirm a new row appears in `rides`.
3. **Passenger Search, Match & Fare Breakdown**
   - Register/sign in as a Passenger (second browser window or incognito works great for live testing).
   - Search matching hubs → verify match scores and segment-based fares → click **Request Ride**.
   - Confirm rows are created in `ride_requests` and `fare_breakdowns`.
4. **Accept / Decline & Overbooking Prevention**
   - Switch to the Driver window → click **Accept** → `available_seats` decrements atomically via `accept_ride_request` (`FOR UPDATE` lock) and the Passenger view updates via Realtime.
   - Try requesting a ride with `0` seats remaining or sending a duplicate active request → blocked by both the RPC and unique partial index.
5. **Live Trip Tracking**
   - Driver clicks **Start Trip** → watch simulated GPS pings stream into `trip_locations` and move the vehicle marker across the Passenger's Leaflet map in real time.
6. **Complete & Rate**
   - Driver clicks **Complete Trip** → Passenger opens **History**, submits a 1–5 star rating → confirm `ratings` row inserts and the driver's average rating updates automatically.
