import { supabase } from '../lib/supabase';
import {
  DriverVerificationStatus,
  MumbaiLocation,
  RatingRecord,
  Ride,
  RideMode,
  RideRequest,
  RideSyncDatabase,
  TripFareBreakdown,
  TripStatus,
  User,
  UserRole,
} from '../types';

function mapProfileToUser(row: Record<string, any>): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    role: row.role as UserRole,
    rating: Number(row.rating ?? 5),
    totalRatings: Number(row.total_ratings ?? 0),
    verificationStatus: (row.verification_status ?? 'unverified') as DriverVerificationStatus,
    vehicleModel: row.vehicle_model || undefined,
    vehiclePlate: row.vehicle_plate || undefined,
    joinedAt: row.joined_at || new Date().toISOString().slice(0, 10),
    isDemo: Boolean(row.is_demo),
  };
}

function mapRideRow(row: Record<string, any>): Ride {
  return {
    id: row.id,
    driverId: row.driver_id,
    driverName: row.driver_name,
    driverRating: Number(row.driver_rating ?? 5),
    vehicleModel: row.vehicle_model,
    vehiclePlate: row.vehicle_plate,
    mode: row.mode as RideMode,
    pickup: row.pickup as MumbaiLocation,
    destination: row.destination as MumbaiLocation,
    departureTime: row.departure_time,
    totalSeats: Number(row.total_seats),
    availableSeats: Number(row.available_seats),
    status: row.status as TripStatus,
    routePoints: Array.isArray(row.route_points) ? row.route_points : [],
    distanceKm: Number(row.distance_km),
    estimatedMinutes: Number(row.estimated_minutes),
    isDemoRoute: Boolean(row.is_demo_route),
    routeSource: row.route_source === 'osrm' ? 'osrm' : 'demo_fallback',
    acceptedPassengerIds: Array.isArray(row.accepted_passenger_ids)
      ? row.accepted_passenger_ids
      : [],
    tripProgress: Number(row.trip_progress ?? 0),
    createdAt: row.created_at,
    completedAt: row.completed_at || undefined,
    notes: row.notes || undefined,
  };
}

function mapRequestRow(row: Record<string, any>): RideRequest {
  return {
    id: row.id,
    rideId: row.ride_id,
    passengerId: row.passenger_id,
    passengerName: row.passenger_name,
    passengerRating: Number(row.passenger_rating ?? 5),
    pickup: row.pickup as MumbaiLocation,
    destination: row.destination as MumbaiLocation,
    seatsRequested: Number(row.seats_requested),
    status: row.status,
    matchScore: Number(row.match_score ?? 0),
    sharedDistanceKm: Number(row.shared_distance_km ?? 0),
    detourDistanceKm: Number(row.detour_distance_km ?? 0),
    estimatedFare: Number(row.estimated_fare ?? 0),
    soloFare: Number(row.solo_fare ?? 0),
    estimatedSavings: Number(row.estimated_savings ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    rated: Boolean(row.rated),
    ratingGiven: row.rating_given ?? undefined,
    ratingComment: row.rating_comment || undefined,
  };
}

function mapRatingRow(row: Record<string, any>): RatingRecord {
  return {
    id: row.id,
    rideId: row.ride_id,
    fromUserId: row.from_user_id,
    toUserId: row.to_user_id,
    score: Number(row.score),
    comment: row.comment || '',
    createdAt: row.created_at,
  };
}

export async function signUpWithSupabase(params: {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role: UserRole;
  vehicleModel?: string;
  vehiclePlate?: string;
}) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };
  const redirectTo =
    typeof window !== 'undefined' ? window.location.origin : undefined;

  const { data, error } = await supabase.auth.signUp({
    email: params.email.trim().toLowerCase(),
    password: params.password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        name: params.name.trim(),
        phone: params.phone?.trim() || '',
        role: params.role,
        vehicle_model: params.vehicleModel?.trim() || '',
        vehicle_plate: params.vehiclePlate?.trim().toUpperCase() || '',
      },
    },
  });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const, user: data.user, session: data.session };
}

export async function signInWithSupabase(email: string, password: string) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const, user: data.user, session: data.session };
}

export async function resendConfirmationEmail(email: string) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };
  const redirectTo =
    typeof window !== 'undefined' ? window.location.origin : undefined;
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: redirectTo },
  });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
}

export async function sendPasswordResetEmail(email: string) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };
  const redirectTo =
    typeof window !== 'undefined' ? window.location.origin : undefined;
  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    { redirectTo }
  );
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
}

export async function updateSupabasePassword(newPassword: string) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
}

export async function signOutFromSupabase() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function fetchRideSyncSnapshot(
  activeUserId: string
): Promise<{ ok: true; data: RideSyncDatabase } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };

  try {
    const [profilesRes, ridesRes, requestsRes, ratingsRes] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('rides').select('*').order('created_at', { ascending: false }),
      supabase.from('ride_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('ratings').select('*').order('created_at', { ascending: false }),
    ]);

    if (profilesRes.error) return { ok: false, error: profilesRes.error.message };
    if (ridesRes.error) return { ok: false, error: ridesRes.error.message };
    if (requestsRes.error) return { ok: false, error: requestsRes.error.message };
    if (ratingsRes.error) return { ok: false, error: ratingsRes.error.message };

    let users = (profilesRes.data || []).map(mapProfileToUser);

    // If user signed up before supabase-schema.sql trigger existed, create their profile row safely
    if (!users.some((u) => u.id === activeUserId)) {
      const { data: userData } = await supabase.auth.getUser();
      const authUser = userData?.user;
      if (authUser && authUser.id === activeUserId) {
        const meta = (authUser.user_metadata || {}) as Record<string, any>;
        const rawRole = meta.role === 'driver' ? 'driver' : 'passenger';
        const fallbackName =
          (typeof meta.name === 'string' && meta.name.trim().length >= 2
            ? meta.name.trim()
            : (authUser.email || 'Commuter').split('@')[0]) || 'Commuter';

        const { data: insertedProfile, error: insertError } = await supabase
          .from('profiles')
          .upsert(
            {
              id: authUser.id,
              name: fallbackName.length >= 2 ? fallbackName : `${fallbackName} User`,
              email: authUser.email || `${authUser.id}@ridesync.local`,
              phone: typeof meta.phone === 'string' ? meta.phone : '',
              role: rawRole,
              rating: 5.0,
              total_ratings: 0,
              verification_status: rawRole === 'driver' ? 'pending' : 'unverified',
              vehicle_model:
                typeof meta.vehicle_model === 'string' && meta.vehicle_model.trim()
                  ? meta.vehicle_model.trim()
                  : null,
              vehicle_plate:
                typeof meta.vehicle_plate === 'string' && meta.vehicle_plate.trim()
                  ? meta.vehicle_plate.trim().toUpperCase()
                  : null,
              is_demo: false,
            },
            { onConflict: 'id' }
          )
          .select('*')
          .single();

        if (!insertError && insertedProfile) {
          users = [mapProfileToUser(insertedProfile), ...users];
        } else if (insertError) {
          return {
            ok: false,
            error: `Profile row is missing and could not be created automatically: ${insertError.message}`,
          };
        }
      }
    }

    return {
      ok: true,
      data: {
        users,
        rides: (ridesRes.data || []).map(mapRideRow),
        requests: (requestsRes.data || []).map(mapRequestRow),
        ratings: (ratingsRes.data || []).map(mapRatingRow),
        activeUserId,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach Supabase.',
    };
  }
}

export async function insertRideSupabase(ride: Omit<Ride, 'id' | 'createdAt'>) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('rides')
    .insert({
      driver_id: ride.driverId,
      driver_name: ride.driverName,
      driver_rating: ride.driverRating,
      vehicle_model: ride.vehicleModel,
      vehicle_plate: ride.vehiclePlate,
      mode: ride.mode,
      pickup: ride.pickup,
      destination: ride.destination,
      departure_time: new Date(ride.departureTime).toISOString(),
      total_seats: ride.totalSeats,
      available_seats: ride.availableSeats,
      status: ride.status,
      route_points: ride.routePoints,
      distance_km: ride.distanceKm,
      estimated_minutes: ride.estimatedMinutes,
      is_demo_route: ride.isDemoRoute,
      route_source: ride.routeSource,
      accepted_passenger_ids: ride.acceptedPassengerIds,
      trip_progress: ride.tripProgress,
      notes: ride.notes || null,
    })
    .select('*')
    .single();

  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const, ride: mapRideRow(data) };
}

export async function insertRideRequestSupabase(params: {
  rideId: string;
  passengerId: string;
  passengerName: string;
  passengerRating: number;
  pickup: MumbaiLocation;
  destination: MumbaiLocation;
  seatsRequested: number;
  matchScore: number;
  sharedDistanceKm: number;
  detourDistanceKm: number;
  estimatedFare: number;
  soloFare: number;
  estimatedSavings: number;
  fareBreakdown?: TripFareBreakdown;
}) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('ride_requests')
    .insert({
      ride_id: params.rideId,
      passenger_id: params.passengerId,
      passenger_name: params.passengerName,
      passenger_rating: params.passengerRating,
      pickup: params.pickup,
      destination: params.destination,
      seats_requested: params.seatsRequested,
      status: 'pending',
      match_score: params.matchScore,
      shared_distance_km: params.sharedDistanceKm,
      detour_distance_km: params.detourDistanceKm,
      estimated_fare: params.estimatedFare,
      solo_fare: params.soloFare,
      estimated_savings: params.estimatedSavings,
    })
    .select('*')
    .single();

  if (error) return { ok: false as const, error: error.message };

  if (params.fareBreakdown) {
    const { error: fbError } = await supabase.from('fare_breakdowns').insert({
      ride_id: params.rideId,
      request_id: data.id,
      mode: params.fareBreakdown.mode,
      rate_per_km: params.fareBreakdown.ratePerKm,
      total_route_km: params.fareBreakdown.totalRouteKm,
      total_before_fees: params.fareBreakdown.totalBeforeFees,
      total_platform_fee: params.fareBreakdown.totalPlatformFee,
      total_driver_incentive: params.fareBreakdown.totalDriverIncentive,
      total_collectible: params.fareBreakdown.totalCollectible,
      total_pooling_savings: params.fareBreakdown.totalPoolingSavings,
      segments_json: params.fareBreakdown.segments,
      passengers_json: params.fareBreakdown.passengers,
    });
    if (fbError) {
      return { ok: false as const, error: `Request saved, but fare breakdown failed: ${fbError.message}` };
    }
  }

  return { ok: true as const, request: mapRequestRow(data) };
}

export async function acceptRequestRPC(requestId: string) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };
  const { error } = await supabase.rpc('accept_ride_request', {
    p_request_id: requestId,
  });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
}

export async function declineRequestRPC(requestId: string) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };
  const { error } = await supabase.rpc('decline_ride_request', {
    p_request_id: requestId,
  });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
}

export async function cancelRequestRPC(requestId: string) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };
  const { error } = await supabase.rpc('cancel_ride_request', {
    p_request_id: requestId,
  });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
}

export async function updateRideStatusSupabase(
  rideId: string,
  status: TripStatus,
  tripProgress: number
) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };
  const payload: Record<string, any> = {
    status,
    trip_progress: tripProgress,
  };
  if (status === 'completed') {
    payload.completed_at = new Date().toISOString();
  }
  const { error } = await supabase.from('rides').update(payload).eq('id', rideId);
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
}

export async function insertTripLocationSupabase(params: {
  rideId: string;
  lat: number;
  lng: number;
  progressPct: number;
}) {
  if (!supabase) return;
  await Promise.all([
    supabase.from('trip_locations').insert({
      ride_id: params.rideId,
      lat: params.lat,
      lng: params.lng,
      progress_pct: params.progressPct,
    }),
    supabase
      .from('rides')
      .update({ trip_progress: params.progressPct })
      .eq('id', params.rideId),
  ]);
}

export async function submitRatingRPC(
  requestId: string,
  score: number,
  comment: string
) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };
  const { error } = await supabase.rpc('submit_trip_rating', {
    p_request_id: requestId,
    p_score: score,
    p_comment: comment,
  });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
}

export async function verifyDriverRPC(
  driverId: string,
  status: DriverVerificationStatus,
  notes?: string
) {
  if (!supabase) return { ok: false as const, error: 'Supabase is not configured.' };
  const { error } = await supabase.rpc('verify_driver_simulated', {
    p_driver_id: driverId,
    p_status: status,
    p_notes: notes || 'Simulated admin review',
  });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
}

/**
 * Subscribe to Supabase Realtime postgres_changes across rides, ride_requests,
 * trip_locations, driver_verifications, and ratings.
 */
export function subscribeToRideSyncRealtime(onChange: () => void): () => void {
  if (!supabase) return () => {};

  const channel = supabase
    .channel('ridesync-realtime-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rides' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ride_requests' }, onChange)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'trip_locations' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'driver_verifications' }, onChange)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ratings' }, onChange)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, onChange)
    .subscribe();

  return () => {
    supabase?.removeChannel(channel);
  };
}
