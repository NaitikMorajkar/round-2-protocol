# RideSync — Smart Community Ride-Pooling & Fare Sharing

> **“Ride Together. Pay Fairly.”**

RideSync is a production-styled mobility web application built for community ride-pooling around Mumbai. It combines a real directional ride-matching engine, an exact segment-based transparent fare-splitting engine, interactive OpenStreetMap/Leaflet routing with animated live vehicle tracking, and a full Passenger → Driver → Admin workflow persisted in `localStorage`.

No paid APIs or secret keys are required.

---

## Key Features

- **Landing Experience**: Animated RideSync SVG logo, coastal Mumbai hero visual with animated route paths, floating fare/savings/ETA cards, interactive 8 km fare-engine sandbox, three ride mode showcases, and community impact projections.
- **Three Functional Roles**:
  - **Passenger**: Search Mumbai corridors, view ranked smart matches with factor breakdowns, inspect segment-by-segment fares on an interactive Leaflet map, request rides (with duplicate booking guards), track active trips live, view savings statistics, and rate completed rides.
  - **Driver**: Validated Create Ride form with live corridor route preview and dynamic fare preview, incoming passenger request queue (accept/decline with atomic seat deduction), Start Trip & Complete Trip lifecycle controls with animated vehicle progression, and history.
  - **Admin**: Clearly labelled simulated driver verification workflow, registered users ledger, live rides monitor, and community impact analytics.
- **Three Ride Modes**:
  1. **Personal Cab** (`₹20/km`, direct solo ride)
  2. **Shared Cab** (`₹20/km`, segment-split among co-riders)
  3. **Private Carpool** (`₹10/km`, community cost-sharing corridor)
- **Smart Ride Matching Engine** (`src/engines/matchingEngine.ts`):
  - Route overlap: **35%**
  - Pickup proximity: **20%**
  - Destination proximity: **20%**
  - Departure time compatibility: **15%**
  - Detour efficiency: **10%**
  - Checks seat availability and directional cosine similarity before recommending rides.
- **Transparent Segment-Based Fare Engine** (`src/engines/fareEngine.ts`):
  - Splits every road segment equally among active occupants on that segment.
  - Bills individual detours strictly to the requesting passenger.
  - Ensures passenger pre-fee totals sum **exactly** to the total trip route cost.
  - Optional platform fee (`3%`) and driver pooling incentive (`10%` of positive pooling savings).
  - Default benchmark demo: **8 km cab route at ₹20/km, 3 km shared → Passenger A pays ₹130, Passenger B pays ₹30 (₹160 total before optional fees)**.
- **Interactive Mapping (`src/components/MumbaiMap.tsx`)**:
  - Built with Leaflet + OpenStreetMap tiles.
  - Attempts public OSRM road routing for newly created rides and cleanly falls back to clearly labelled demo Mumbai corridor polylines when offline or unavailable.
  - Features zoom controls, pickup/drop markers, hub search, and smooth animated vehicle tracking during active trips.
- **CO₂ Savings Assumptions**:
  - Calculated using `0.171 kg CO₂/km` average petrol sedan tailpipe emission avoided per shared passenger-kilometer (assuming co-riders would otherwise take separate solo cabs).

---

## Project Structure

```text
src/
  types/index.ts              # Domain models, mode metadata, trip transition guards
  data/mumbaiLocations.ts     # 12 Mumbai corridor hubs & fallback route polylines
  data/seedData.ts            # Fictional demo users, rides, requests & ratings
  engines/
    geoUtils.ts               # Haversine, polyline projection, interpolation & OSRM fallback
    fareEngine.ts             # Exact segment-based fare engine & rounding reconciliation
    matchingEngine.ts         # Weighted 5-factor smart ride matching algorithm
  store/storage.ts            # Persistent localStorage repository & theme preference
  context/AppContext.tsx      # Unified state, role switching, lifecycle validation & toasts
  components/
    BrandLogo.tsx             # Animated RideSync SVG brand mark
    ThemeToggle.tsx           # Light/Dark mode toggle
    ToastContainer.tsx        # Accessible toast notifications
    MumbaiMap.tsx             # Leaflet + OpenStreetMap interactive route & tracking map
    FareBreakdownPanel.tsx    # Proportional segment bar, ledger table & Recharts comparison
    TripProgressTimeline.tsx  # Booked → Matched → En Route → Completed → Rated tracker
    RideModeCards.tsx         # Visual cards for Personal, Shared & Private Carpool
    LandingPage.tsx           # Startup landing page & interactive fare sandbox
    DashboardShell.tsx        # Collapsible sidebar, role switcher & responsive header
    PassengerDashboard.tsx    # Search, match rankings, active trip tracking & ratings
    DriverDashboard.tsx       # Create Ride, request queue, live trip simulation
    AdminDashboard.tsx        # Simulated driver verification & impact console
    AuthModal.tsx             # Register new account or switch fictional demo profiles
    RideRatingModal.tsx       # Post-trip driver rating dialog
```

---

## Setup & Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Run type checking and production build:
   ```bash
   npm run lint
   npm run build
   ```

---

## Supabase Backend Setup

RideSync supports **Supabase PostgreSQL, Authentication, and Realtime** out of the box (and automatically falls back to clearly labelled local Mumbai demo data when environment variables are unset).

1. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (never expose a `service_role` key).
2. Run [`supabase-schema.sql`](./supabase-schema.sql) in the Supabase SQL Editor to create all 7 tables (`profiles`, `driver_verifications`, `rides`, `ride_requests`, `trip_locations`, `ratings`, `fare_breakdowns`), atomic RPCs, Row Level Security policies, and Realtime publications.
3. Follow the complete walkthrough in [`SUPABASE_SETUP.md`](./SUPABASE_SETUP.md).

---

## 2-Minute Live Hackathon Demo Flow

Open the **2-Minute Demo Guide** button in the landing hero or dashboard sidebar for one-click step jumps, or follow this timed script:

1. **0:00 – 0:25 · Transparent ₹160 Fare Benchmark (Landing Sandbox)**
   - Default scenario loads an **8 km cab route at ₹20/km, 3 km shared**.
   - Show judges the exact reconciled totals: **Passenger A pays ₹130**, **Passenger B pays ₹30**, **Total ₹160** before optional fees.
   - Drag the **detour slider** to prove individual detours charge solely to the requesting rider.
2. **0:25 – 0:50 · Smart Ride Matching (Passenger)**
   - Click **Find a Ride**, keep **Andheri West → Lower Parel** selected.
   - Show the weighted factor bars (overlap 35%, pickup 20%, drop 20%, time 15%, detour 10%) and interactive Leaflet corridor map.
   - Click **Request Ride**.
3. **0:50 – 1:10 · Simulated Driver Verification (Admin)**
   - Switch to **Admin** via the sidebar role switcher.
   - Click **Verify** beside *Vikram Joshi* (simulated verification) and point out the **Registered Users Directory** and **Rides by Mode** chart.
4. **1:10 – 1:40 · Accept Request & Live Tracking (Driver → Passenger)**
   - Switch to **Driver** (*Rohan Kulkarni*) → **Requests & Trips**.
   - Accept *Siddharth Rao*’s (or *Aarav*’s) pending request—watch seat availability decrement atomically.
   - Click **Start Trip** to animate the vehicle marker across Mumbai, then switch back to **Passenger → Active Trip** to confirm tracking keeps moving seamlessly.
5. **1:40 – 2:00 · Rate Completed Trip & Refresh Proof**
   - Open **Passenger → History** and submit a rating on the completed **Bandra West → Fort / CSMT** ride.
   - Reload the browser tab to prove all users, rides, requests, ratings, and active view persist in `localStorage`.

---

## GitHub & Deployment Readiness

- No API keys, private credentials, or paid map tokens required.
- `.gitignore` excludes `node_modules/`, `dist/`, `.env*` (preserving `.env.example`), and local caches.
- Run before pushing:
  ```bash
  npm run lint && npm run build
  ```
- **Deploy static bundle (`dist/`)**:
  - **Vercel / Netlify / Cloudflare Pages**: Framework preset **Vite**, build command `npm run build`, output directory `dist`.
  - **Node / Cloud Run**: Serve `dist/` with any static web host.

## License

MIT — Built with fictional Mumbai commuter demo data for hackathon demonstration.

Deploy-https://round-2-protocol.netlify.app/
