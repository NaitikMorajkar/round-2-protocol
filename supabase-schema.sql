-- =============================================================================
-- RideSync — Supabase PostgreSQL Schema, Atomic RPCs, RLS & Realtime Setup
-- =============================================================================
-- Run this entire script inside your Supabase Dashboard -> SQL Editor.
-- Never place service_role keys or database passwords in frontend code.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. TABLES
-- -----------------------------------------------------------------------------

-- profiles: mirrors authenticated users with role, vehicle & rating info
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  email text not null unique,
  phone text not null default '',
  role text not null default 'passenger' check (role in ('passenger', 'driver', 'admin')),
  rating numeric(2, 1) not null default 5.0 check (rating >= 1.0 and rating <= 5.0),
  total_ratings integer not null default 0 check (total_ratings >= 0),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  vehicle_model text,
  vehicle_plate text,
  is_demo boolean not null default false,
  joined_at date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- driver_verifications: simulated admin verification audit log
create table if not exists public.driver_verifications (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'rejected')),
  is_simulated boolean not null default true,
  notes text,
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  unique (driver_id)
);

-- rides: scheduled, in-progress, completed, and cancelled trips
create table if not exists public.rides (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles (id) on delete cascade,
  driver_name text not null,
  driver_rating numeric(2, 1) not null default 5.0,
  vehicle_model text not null,
  vehicle_plate text not null,
  mode text not null check (mode in ('personal_cab', 'shared_cab', 'private_carpool')),
  pickup jsonb not null,
  destination jsonb not null,
  departure_time timestamptz not null,
  total_seats integer not null check (total_seats between 1 and 4),
  available_seats integer not null check (available_seats >= 0 and available_seats <= total_seats),
  status text not null default 'scheduled'
    check (status in ('scheduled', 'in_progress', 'completed', 'cancelled')),
  route_points jsonb not null default '[]'::jsonb,
  distance_km numeric(8, 2) not null check (distance_km > 0),
  estimated_minutes integer not null check (estimated_minutes > 0),
  is_demo_route boolean not null default true,
  route_source text not null default 'demo_fallback'
    check (route_source in ('osrm', 'demo_fallback')),
  accepted_passenger_ids uuid[] not null default '{}',
  trip_progress numeric(5, 2) not null default 0 check (trip_progress >= 0 and trip_progress <= 100),
  notes text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ride_requests: passenger requests with match telemetry & fair fare estimates
create table if not exists public.ride_requests (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides (id) on delete cascade,
  passenger_id uuid not null references public.profiles (id) on delete cascade,
  passenger_name text not null,
  passenger_rating numeric(2, 1) not null default 5.0,
  pickup jsonb not null,
  destination jsonb not null,
  seats_requested integer not null default 1 check (seats_requested between 1 and 4),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  match_score integer not null default 0 check (match_score between 0 and 100),
  shared_distance_km numeric(8, 2) not null default 0 check (shared_distance_km >= 0),
  detour_distance_km numeric(8, 2) not null default 0 check (detour_distance_km >= 0),
  estimated_fare numeric(10, 2) not null check (estimated_fare >= 0),
  solo_fare numeric(10, 2) not null check (solo_fare >= 0),
  estimated_savings numeric(10, 2) not null default 0 check (estimated_savings >= 0),
  rated boolean not null default false,
  rating_given integer check (rating_given is null or rating_given between 1 and 5),
  rating_comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Prevent duplicate active bookings by the same passenger for the same ride
create unique index if not exists idx_ride_requests_unique_active
  on public.ride_requests (ride_id, passenger_id)
  where status in ('pending', 'accepted');

-- trip_locations: simulated live GPS pings for Realtime map tracking
create table if not exists public.trip_locations (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides (id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  progress_pct numeric(5, 2) not null default 0 check (progress_pct >= 0 and progress_pct <= 100),
  recorded_at timestamptz not null default now()
);

-- ratings: post-trip reviews linked uniquely per booking request
create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides (id) on delete cascade,
  request_id uuid unique references public.ride_requests (id) on delete cascade,
  from_user_id uuid not null references public.profiles (id) on delete cascade,
  to_user_id uuid not null references public.profiles (id) on delete cascade,
  score integer not null check (score between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now()
);

-- fare_breakdowns: immutable segment-by-segment transparent fare audit records
create table if not exists public.fare_breakdowns (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides (id) on delete cascade,
  request_id uuid references public.ride_requests (id) on delete set null,
  mode text not null check (mode in ('personal_cab', 'shared_cab', 'private_carpool')),
  rate_per_km numeric(8, 2) not null check (rate_per_km > 0),
  total_route_km numeric(8, 2) not null check (total_route_km >= 0),
  total_before_fees numeric(10, 2) not null check (total_before_fees >= 0),
  total_platform_fee numeric(10, 2) not null default 0 check (total_platform_fee >= 0),
  total_driver_incentive numeric(10, 2) not null default 0 check (total_driver_incentive >= 0),
  total_collectible numeric(10, 2) not null check (total_collectible >= 0),
  total_pooling_savings numeric(10, 2) not null default 0 check (total_pooling_savings >= 0),
  segments_json jsonb not null default '[]'::jsonb,
  passengers_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Helpful query indexes
create index if not exists idx_rides_status_departure on public.rides (status, departure_time);
create index if not exists idx_rides_driver_id on public.rides (driver_id);
create index if not exists idx_ride_requests_ride_id on public.ride_requests (ride_id);
create index if not exists idx_ride_requests_passenger_id on public.ride_requests (passenger_id);
create index if not exists idx_trip_locations_ride_recorded on public.trip_locations (ride_id, recorded_at desc);
create index if not exists idx_fare_breakdowns_ride_id on public.fare_breakdowns (ride_id);

-- -----------------------------------------------------------------------------
-- 2. HELPER FUNCTIONS & TRIGGERS
-- -----------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_rides_updated_at on public.rides;
create trigger trg_rides_updated_at
  before update on public.rides
  for each row execute function public.set_updated_at();

drop trigger if exists trg_ride_requests_updated_at on public.ride_requests;
create trigger trg_ride_requests_updated_at
  before update on public.ride_requests
  for each row execute function public.set_updated_at();

-- Automatically create a profile (and driver verification row for drivers) on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_name text;
  v_phone text;
  v_vehicle_model text;
  v_vehicle_plate text;
begin
  v_role := coalesce(new.raw_user_meta_data ->> 'role', 'passenger');
  if v_role not in ('passenger', 'driver') then
    v_role := 'passenger';
  end if;

  v_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1));
  v_phone := coalesce(new.raw_user_meta_data ->> 'phone', '');
  v_vehicle_model := nullif(trim(coalesce(new.raw_user_meta_data ->> 'vehicle_model', '')), '');
  v_vehicle_plate := nullif(upper(trim(coalesce(new.raw_user_meta_data ->> 'vehicle_plate', ''))), '');

  insert into public.profiles (
    id, name, email, phone, role, verification_status, vehicle_model, vehicle_plate, is_demo
  ) values (
    new.id,
    v_name,
    new.email,
    v_phone,
    v_role,
    case when v_role = 'driver' then 'pending' else 'unverified' end,
    v_vehicle_model,
    v_vehicle_plate,
    false
  )
  on conflict (id) do nothing;

  if v_role = 'driver' then
    insert into public.driver_verifications (driver_id, status, is_simulated, notes)
    values (new.id, 'pending', true, 'Submitted on registration (simulated verification).')
    on conflict (driver_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevent direct client updates to privileged profile fields (role, verification, ratings)
create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
as $$
begin
  if current_setting('app.bypass_profile_guard', true) = 'on' then
    return new;
  end if;
  -- Allow SQL Editor / service role administration (no authenticated JWT role)
  if current_setting('role', true) <> 'authenticated' then
    return new;
  end if;
  if public.is_admin() then
    return new;
  end if;
  if new.role is distinct from old.role
     or new.verification_status is distinct from old.verification_status
     or new.rating is distinct from old.rating
     or new.total_ratings is distinct from old.total_ratings
     or new.is_demo is distinct from old.is_demo then
    raise exception 'You are not allowed to modify privileged profile fields';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_privileged_fields on public.profiles;
create trigger trg_protect_profile_privileged_fields
  before update on public.profiles
  for each row execute function public.protect_profile_privileged_fields();

-- -----------------------------------------------------------------------------
-- 3. ATOMIC RPC FUNCTIONS (OVERBOOKING, LIFECYCLE & RATING INTEGRITY)
-- -----------------------------------------------------------------------------

-- Atomically accept a passenger request with row-level locking on rides
create or replace function public.accept_ride_request(p_request_id uuid)
returns public.ride_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.ride_requests;
  v_ride public.rides;
begin
  select * into v_req from public.ride_requests where id = p_request_id for update;
  if not found then
    raise exception 'Request not found';
  end if;

  select * into v_ride from public.rides where id = v_req.ride_id for update;
  if not found then
    raise exception 'Ride not found';
  end if;

  if v_ride.driver_id <> auth.uid() and not public.is_admin() then
    raise exception 'Only the assigned driver or admin can accept requests';
  end if;

  if v_ride.status <> 'scheduled' then
    raise exception 'Cannot accept requests after the trip has started or ended';
  end if;

  if v_req.status <> 'pending' then
    raise exception 'Request has already been processed';
  end if;

  if v_ride.available_seats < v_req.seats_requested then
    raise exception 'Insufficient seats remaining (overbooking prevented)';
  end if;

  update public.rides
  set
    available_seats = available_seats - v_req.seats_requested,
    accepted_passenger_ids = array(
      select distinct unnest(array_append(accepted_passenger_ids, v_req.passenger_id))
    )
  where id = v_ride.id;

  update public.ride_requests
  set status = 'accepted'
  where id = v_req.id
  returning * into v_req;

  return v_req;
end;
$$;

-- Decline a pending request
create or replace function public.decline_ride_request(p_request_id uuid)
returns public.ride_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.ride_requests;
  v_ride public.rides;
begin
  select * into v_req from public.ride_requests where id = p_request_id for update;
  if not found then
    raise exception 'Request not found';
  end if;

  select * into v_ride from public.rides where id = v_req.ride_id;
  if v_ride.driver_id <> auth.uid() and not public.is_admin() then
    raise exception 'Only the assigned driver or admin can decline requests';
  end if;

  if v_req.status <> 'pending' then
    raise exception 'Request has already been processed';
  end if;

  update public.ride_requests
  set status = 'declined'
  where id = v_req.id
  returning * into v_req;

  return v_req;
end;
$$;

-- Cancel a passenger request and atomically release seats if previously accepted
create or replace function public.cancel_ride_request(p_request_id uuid)
returns public.ride_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.ride_requests;
  v_ride public.rides;
begin
  select * into v_req from public.ride_requests where id = p_request_id for update;
  if not found then
    raise exception 'Request not found';
  end if;

  if v_req.passenger_id <> auth.uid() and not public.is_admin() then
    raise exception 'Only the requesting passenger can cancel';
  end if;

  select * into v_ride from public.rides where id = v_req.ride_id for update;
  if v_ride.status in ('completed', 'cancelled') then
    raise exception 'Cannot cancel after the trip has ended';
  end if;

  if v_req.status = 'accepted' then
    update public.rides
    set
      available_seats = least(total_seats, available_seats + v_req.seats_requested),
      accepted_passenger_ids = array_remove(accepted_passenger_ids, v_req.passenger_id)
    where id = v_ride.id;
  end if;

  update public.ride_requests
  set status = 'cancelled'
  where id = v_req.id
  returning * into v_req;

  return v_req;
end;
$$;

-- Submit rating and atomically recalculate driver average
create or replace function public.submit_trip_rating(
  p_request_id uuid,
  p_score integer,
  p_comment text default ''
)
returns public.ratings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.ride_requests;
  v_ride public.rides;
  v_driver public.profiles;
  v_rating public.ratings;
  v_new_count integer;
  v_new_avg numeric(2, 1);
begin
  if p_score < 1 or p_score > 5 then
    raise exception 'Rating must be between 1 and 5';
  end if;

  select * into v_req from public.ride_requests where id = p_request_id for update;
  if not found then
    raise exception 'Booking request not found';
  end if;

  if v_req.passenger_id <> auth.uid() then
    raise exception 'Only the passenger can rate this trip';
  end if;

  if v_req.rated then
    raise exception 'Trip already rated';
  end if;

  select * into v_ride from public.rides where id = v_req.ride_id;
  if v_ride.status <> 'completed' then
    raise exception 'Only completed trips can be rated';
  end if;

  insert into public.ratings (ride_id, request_id, from_user_id, to_user_id, score, comment)
  values (v_ride.id, v_req.id, auth.uid(), v_ride.driver_id, p_score, trim(coalesce(p_comment, '')))
  returning * into v_rating;

  update public.ride_requests
  set rated = true, rating_given = p_score, rating_comment = trim(coalesce(p_comment, ''))
  where id = v_req.id;

  select * into v_driver from public.profiles where id = v_ride.driver_id for update;
  v_new_count := v_driver.total_ratings + 1;
  v_new_avg := round(((v_driver.rating * v_driver.total_ratings + p_score) / v_new_count)::numeric, 1);

  perform set_config('app.bypass_profile_guard', 'on', true);
  update public.profiles set rating = v_new_avg, total_ratings = v_new_count where id = v_driver.id;
  update public.rides set driver_rating = v_new_avg where driver_id = v_driver.id;

  return v_rating;
end;
$$;

-- Simulated admin driver verification update
create or replace function public.verify_driver_simulated(
  p_driver_id uuid,
  p_status text,
  p_notes text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Admin role required for driver verification';
  end if;

  if p_status not in ('verified', 'rejected', 'pending') then
    raise exception 'Invalid verification status';
  end if;

  insert into public.driver_verifications (driver_id, status, is_simulated, notes, reviewed_by, reviewed_at)
  values (p_driver_id, p_status, true, coalesce(p_notes, 'Simulated admin review'), auth.uid(), now())
  on conflict (driver_id) do update
    set status = excluded.status,
        notes = excluded.notes,
        reviewed_by = auth.uid(),
        reviewed_at = now();

  perform set_config('app.bypass_profile_guard', 'on', true);
  update public.profiles
  set verification_status = p_status
  where id = p_driver_id
  returning * into v_profile;

  return v_profile;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.driver_verifications enable row level security;
alter table public.rides enable row level security;
alter table public.ride_requests enable row level security;
alter table public.trip_locations enable row level security;
alter table public.ratings enable row level security;
alter table public.fare_breakdowns enable row level security;

-- profiles
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (
    id = auth.uid()
    and role in ('passenger', 'driver')
    and (
      (role = 'driver' and verification_status = 'pending')
      or (role = 'passenger' and verification_status = 'unverified')
    )
    and rating = 5.0
    and total_ratings = 0
    and is_demo = false
  );

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- driver_verifications
drop policy if exists "verifications_select_own_or_admin" on public.driver_verifications;
create policy "verifications_select_own_or_admin" on public.driver_verifications
  for select to authenticated
  using (driver_id = auth.uid() or public.is_admin());

drop policy if exists "verifications_manage_admin" on public.driver_verifications;
create policy "verifications_manage_admin" on public.driver_verifications
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- rides
drop policy if exists "rides_select_authenticated" on public.rides;
create policy "rides_select_authenticated" on public.rides
  for select to authenticated using (true);

drop policy if exists "rides_insert_verified_driver" on public.rides;
create policy "rides_insert_verified_driver" on public.rides
  for insert to authenticated
  with check (
    driver_id = auth.uid()
    and exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'driver' and verification_status = 'verified'
    )
  );

drop policy if exists "rides_update_driver_or_admin" on public.rides;
create policy "rides_update_driver_or_admin" on public.rides
  for update to authenticated
  using (driver_id = auth.uid() or public.is_admin())
  with check (driver_id = auth.uid() or public.is_admin());

-- ride_requests
drop policy if exists "requests_select_participant_or_admin" on public.ride_requests;
create policy "requests_select_participant_or_admin" on public.ride_requests
  for select to authenticated
  using (
    passenger_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.rides where rides.id = ride_requests.ride_id and rides.driver_id = auth.uid()
    )
  );

drop policy if exists "requests_insert_passenger" on public.ride_requests;
create policy "requests_insert_passenger" on public.ride_requests
  for insert to authenticated
  with check (
    passenger_id = auth.uid()
    and status = 'pending'
    and exists (
      select 1 from public.rides
      where rides.id = ride_requests.ride_id
        and rides.status = 'scheduled'
        and rides.available_seats >= ride_requests.seats_requested
    )
  );

-- trip_locations
drop policy if exists "locations_select_authenticated" on public.trip_locations;
create policy "locations_select_authenticated" on public.trip_locations
  for select to authenticated using (true);

drop policy if exists "locations_insert_driver" on public.trip_locations;
create policy "locations_insert_driver" on public.trip_locations
  for insert to authenticated
  with check (
    exists (
      select 1 from public.rides
      where rides.id = trip_locations.ride_id
        and rides.driver_id = auth.uid()
        and rides.status = 'in_progress'
    )
  );

-- ratings
drop policy if exists "ratings_select_authenticated" on public.ratings;
create policy "ratings_select_authenticated" on public.ratings
  for select to authenticated using (true);

drop policy if exists "ratings_insert_own" on public.ratings;
create policy "ratings_insert_own" on public.ratings
  for insert to authenticated
  with check (from_user_id = auth.uid());

-- fare_breakdowns
drop policy if exists "fare_breakdowns_select_authenticated" on public.fare_breakdowns;
create policy "fare_breakdowns_select_authenticated" on public.fare_breakdowns
  for select to authenticated using (true);

drop policy if exists "fare_breakdowns_insert_authenticated" on public.fare_breakdowns;
create policy "fare_breakdowns_insert_authenticated" on public.fare_breakdowns
  for insert to authenticated
  with check (
    exists (
      select 1 from public.rides
      where rides.id = fare_breakdowns.ride_id
        and (
          rides.driver_id = auth.uid()
          or exists (
            select 1 from public.ride_requests
            where ride_requests.ride_id = fare_breakdowns.ride_id
              and ride_requests.passenger_id = auth.uid()
          )
        )
    )
  );

-- -----------------------------------------------------------------------------
-- 5. SUPABASE REALTIME PUBLICATION
-- -----------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rides'
  ) then
    alter publication supabase_realtime add table public.rides;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ride_requests'
  ) then
    alter publication supabase_realtime add table public.ride_requests;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'trip_locations'
  ) then
    alter publication supabase_realtime add table public.trip_locations;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'driver_verifications'
  ) then
    alter publication supabase_realtime add table public.driver_verifications;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ratings'
  ) then
    alter publication supabase_realtime add table public.ratings;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 6. OPTIONAL: PROMOTE YOUR FIRST ADMIN ACCOUNT
-- -----------------------------------------------------------------------------
-- After signing up via the RideSync UI, run this (replace email) to grant admin:
--
--   update public.profiles
--   set role = 'admin', verification_status = 'verified'
--   where email = 'your-admin-email@example.com';
--
-- And optionally mark fictional demo driver profiles as verified for testing:
--
--   update public.profiles
--   set verification_status = 'verified'
--   where email in ('rohan.k@demo.ridesync.in', 'priya.nair@demo.ridesync.in');
