import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Leaf,
  MapPin,
  Search,
  Star,
  TrendingDown,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MUMBAI_LOCATIONS, getLocationById } from '../data/mumbaiLocations';
import { rankMatchingRides } from '../engines/matchingEngine';
import { formatINR } from '../engines/fareEngine';
import { CO2_ASSUMPTIONS, RIDE_MODE_META, RideMatchResult, RideMode, RideRequest } from '../types';
import { MumbaiMap } from './MumbaiMap';
import { FareBreakdownPanel } from './FareBreakdownPanel';
import { TripProgressTimeline } from './TripProgressTimeline';
import { RideRatingModal } from './RideRatingModal';
import { RideModeCards } from './RideModeCards';

function defaultDeparture(): string {
  const dt = new Date(Date.now() + 20 * 60000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function PassengerDashboard() {
  const {
    db,
    currentUser,
    dashboardTab,
    setDashboardTab,
    preferredModeFilter: modeFilter,
    setPreferredModeFilter: setModeFilter,
    requestRide,
    cancelRequest,
    pushToast,
  } = useApp();

  const [pickupId, setPickupId] = useState('andheri-west');
  const [destId, setDestId] = useState('lower-parel');
  const [departureTime, setDepartureTime] = useState(defaultDeparture);
  const [seatsNeeded, setSeatsNeeded] = useState(1);
  const [includePlatformFee, setIncludePlatformFee] = useState(true);
  const [includeDriverIncentive, setIncludeDriverIncentive] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [ratingTarget, setRatingTarget] = useState<{
    req: RideRequest;
    driverName: string;
  } | null>(null);

  const pickup = getLocationById(pickupId);
  const destination = getLocationById(destId);

  const myRequests = useMemo(
    () => db.requests.filter((r) => r.passengerId === currentUser.id),
    [db.requests, currentUser.id]
  );

  const activeBookings = useMemo(
    () =>
      myRequests
        .map((req) => ({ req, ride: db.rides.find((r) => r.id === req.rideId) }))
        .filter(
          (item): item is { req: RideRequest; ride: NonNullable<typeof item.ride> } =>
            item.ride !== undefined &&
            (item.req.status === 'pending' || item.req.status === 'accepted') &&
            item.ride.status !== 'completed' &&
            item.ride.status !== 'cancelled'
        ),
    [myRequests, db.rides]
  );

  const pastBookings = useMemo(
    () =>
      myRequests
        .map((req) => ({ req, ride: db.rides.find((r) => r.id === req.rideId) }))
        .filter(
          (item): item is { req: RideRequest; ride: NonNullable<typeof item.ride> } =>
            item.ride !== undefined &&
            (item.ride.status === 'completed' ||
              item.req.status === 'declined' ||
              item.req.status === 'cancelled')
        ),
    [myRequests, db.rides]
  );

  const matches = useMemo(
    () =>
      pickupId === destId
        ? []
        : rankMatchingRides(
            db.rides,
            { pickup, destination, departureTime, seatsNeeded, modeFilter },
            { includePlatformFee, includeDriverIncentive }
          ),
    [
      db.rides,
      pickupId,
      destId,
      pickup,
      destination,
      departureTime,
      seatsNeeded,
      modeFilter,
      includePlatformFee,
      includeDriverIncentive,
    ]
  );

  const selectedMatch: RideMatchResult | undefined =
    matches.find((m) => m.ride.id === selectedMatchId) || matches[0];

  useEffect(() => {
    if (matches.length > 0 && !matches.some((m) => m.ride.id === selectedMatchId)) {
      setSelectedMatchId(matches[0].ride.id);
    }
  }, [matches, selectedMatchId]);

  const totalSavings = useMemo(
    () =>
      myRequests
        .filter((r) => r.status === 'accepted')
        .reduce((acc, r) => acc + r.estimatedSavings, 0),
    [myRequests]
  );

  const totalSharedKm = useMemo(
    () =>
      myRequests
        .filter((r) => r.status === 'accepted')
        .reduce((acc, r) => acc + r.sharedDistanceKm, 0),
    [myRequests]
  );

  const totalCo2Saved = Number(
    (totalSharedKm * CO2_ASSUMPTIONS.avgSedanKgPerKm).toFixed(2)
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (pickupId === destId) {
      pushToast('Choose different stops', 'Pickup and destination cannot match.', 'error');
      return;
    }
    setIsSearching(true);
    setTimeout(() => setIsSearching(false), 380);
  };

  const handleRequestRide = async (match: RideMatchResult) => {
    const res = await requestRide({
      rideId: match.ride.id,
      pickup,
      destination,
      seatsRequested: seatsNeeded,
      matchScore: match.matchScore,
      sharedDistanceKm: match.sharedDistanceKm,
      detourDistanceKm: match.detourDistanceKm,
      estimatedFare: match.estimatedFare,
      soloFare: match.soloFare,
      estimatedSavings: match.estimatedSavings,
      fareBreakdown: match.fareBreakdown,
    });
    if (!res.ok) {
      pushToast('Request blocked', res.error, 'error');
    } else {
      setDashboardTab('active');
    }
  };

  const formatShortTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  // Overview / Savings tab
  if (dashboardTab === 'overview') {
    return (
      <div className="space-y-8 animate-enter">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em]">
              Good to see you, {currentUser.name.split(' ')[0]}
            </h1>
            <p className="mt-1.5 text-sm text-[#525B65] dark:text-[#98A2AE]">
              Your Mumbai commute savings, active pooling trips, and quick ride finder.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDashboardTab('find')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            Find a Ride
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl surface-card divide-y lg:divide-y-0 lg:divide-x divide-black/8 dark:divide-white/8">
          <div className="p-6">
            <p className="text-xs font-medium text-[#707A85] dark:text-[#7E8995]">Total Saved</p>
            <p className="mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatINR(totalSavings)}
            </p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-[#707A85] dark:text-[#7E8995]">Shared Distance</p>
            <p className="mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums">
              {totalSharedKm.toFixed(1)} <span className="text-base font-medium text-[#707A85]">km</span>
            </p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-[#707A85] dark:text-[#7E8995]">Est. CO₂ Avoided</p>
            <p className="mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums">
              {totalCo2Saved} <span className="text-base font-medium text-[#707A85]">kg</span>
            </p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-[#707A85] dark:text-[#7E8995]">Active Requests</p>
            <p className="mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums">
              {activeBookings.length}
            </p>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-lg font-bold tracking-tight">Pick a commute mode</h2>
            <button
              type="button"
              onClick={() => setDashboardTab('find')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 cursor-pointer"
            >
              Open ride matcher →
            </button>
          </div>
          <RideModeCards
            selectedMode={modeFilter}
            onSelectMode={(mode) => {
              setModeFilter(mode);
              setDashboardTab('find');
            }}
          />
        </div>
      </div>
    );
  }

  // Active Trips & Tracking tab
  if (dashboardTab === 'active') {
    return (
      <div className="space-y-6 animate-enter">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em]">
              Active Trips & Tracking
            </h1>
            <p className="mt-1 text-sm text-[#525B65] dark:text-[#98A2AE]">
              Track matched rides live. Switch to Driver to accept and launch the route simulation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDashboardTab('find')}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
          >
            Find Another Ride
          </button>
        </div>

        {activeBookings.length === 0 ? (
          <div className="rounded-2xl surface-card p-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#F1F1EC] dark:bg-[#181F27] flex items-center justify-center mx-auto mb-4">
              <Car className="w-6 h-6 text-[#707A85]" />
            </div>
            <h2 className="font-display text-lg font-semibold">No active bookings yet</h2>
            <p className="text-sm text-[#525B65] dark:text-[#98A2AE] mt-1.5 max-w-sm mx-auto">
              Search Mumbai corridors to match with a driver and track your ride live here.
            </p>
            <button
              type="button"
              onClick={() => setDashboardTab('find')}
              className="mt-6 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
            >
              Find a Ride
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {activeBookings.map(({ req, ride }) => (
              <div
                key={req.id}
                className="rounded-2xl surface-card p-6 sm:p-7 space-y-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#525B65] dark:text-[#98A2AE] capitalize">
                      {RIDE_MODE_META[ride.mode].label} · Request {req.status} · Trip{' '}
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {ride.status.replace('_', ' ')}
                      </span>
                    </p>
                    <h2 className="font-display text-xl font-bold tracking-tight mt-1">
                      {req.pickup.name} → {req.destination.name}
                    </h2>
                    <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-1 tabular-nums">
                      Driver: {ride.driverName} ({ride.driverRating} ★) · {ride.vehicleModel} ({ride.vehiclePlate}) · Departs {formatShortTime(ride.departureTime)}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-mono text-2xl font-bold tracking-tight">{formatINR(req.estimatedFare)}</p>
                    <p className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Save {formatINR(req.estimatedSavings)} · {req.matchScore}% match
                    </p>
                  </div>
                </div>

                <TripProgressTimeline
                  status={ride.status}
                  hasAcceptedRequest={req.status === 'accepted'}
                  hasRated={req.rated}
                />

                {ride.status === 'in_progress' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span>Vehicle corridor progress</span>
                      <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {Math.round(ride.tripProgress)}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#ECECE6] dark:bg-[#1E2630] overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 dark:bg-emerald-400 rounded-full transition-all duration-700"
                        style={{ width: `${ride.tripProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <MumbaiMap
                  pickup={ride.pickup}
                  destination={ride.destination}
                  secondaryPickup={req.pickup}
                  secondaryDestination={req.destination}
                  routePoints={ride.routePoints}
                  distanceKm={ride.distanceKm}
                  estimatedMinutes={ride.estimatedMinutes}
                  showVehicle={ride.status === 'in_progress'}
                  tripProgress={ride.tripProgress}
                  isDemoRoute={ride.isDemoRoute}
                  heightClass="h-[340px]"
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-black/8 dark:border-white/8">
                  <p className="text-xs text-[#525B65] dark:text-[#98A2AE] tabular-nums">
                    {req.sharedDistanceKm.toFixed(1)} km shared · {req.detourDistanceKm.toFixed(1)} km detour · {req.seatsRequested} seat(s)
                  </p>
                  <button
                    type="button"
                    onClick={() => cancelRequest(req.id)}
                    className="px-4 py-2 rounded-xl border border-black/12 dark:border-white/12 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                  >
                    Cancel Request
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Ride History & Ratings tab
  if (dashboardTab === 'history') {
    return (
      <div className="space-y-6 animate-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em]">
            Ride History & Ratings
          </h1>
          <p className="mt-1 text-sm text-[#525B65] dark:text-[#98A2AE]">
            Review completed journeys, savings earned, and rate drivers.
          </p>
        </div>

        {pastBookings.length === 0 ? (
          <div className="rounded-2xl surface-card p-12 text-center text-sm text-[#525B65] dark:text-[#98A2AE]">
            Completed, declined, or cancelled rides will appear here.
          </div>
        ) : (
          <div className="rounded-2xl surface-card divide-y divide-black/8 dark:divide-white/8 overflow-hidden">
            {pastBookings.map(({ req, ride }) => (
              <div
                key={req.id}
                className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-black/[0.012] dark:hover:bg-white/[0.015] transition-colors"
              >
                <div>
                  <p className="text-xs text-[#707A85] dark:text-[#7E8995] capitalize">
                    {RIDE_MODE_META[ride.mode].label} · {ride.status} · Request {req.status}
                  </p>
                  <p className="font-display font-bold text-base mt-1">
                    {req.pickup.name} → {req.destination.name}
                  </p>
                  <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-0.5">
                    Driver: {ride.driverName} · {ride.vehicleModel}
                  </p>
                  {req.ratingComment && (
                    <p className="text-xs italic text-[#525B65] dark:text-[#98A2AE] mt-1.5">
                      “{req.ratingComment}”
                    </p>
                  )}
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                  <div className="text-right tabular-nums">
                    <p className="font-mono text-lg font-bold">
                      {formatINR(req.estimatedFare)}
                    </p>
                    <p className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Saved {formatINR(req.estimatedSavings)}
                    </p>
                  </div>
                  {ride.status === 'completed' && req.status === 'accepted' && (
                    req.rated ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <Star className="w-3.5 h-3.5 fill-emerald-500 text-emerald-500" />
                        Rated {req.ratingGiven}/5
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setRatingTarget({ req, driverName: ride.driverName })}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Rate Driver
                      </button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <RideRatingModal
          request={ratingTarget?.req || null}
          driverName={ratingTarget?.driverName || ''}
          onClose={() => setRatingTarget(null)}
        />
      </div>
    );
  }

  // Default: Find a Ride & Smart Matching Engine
  return (
    <div className="space-y-6 animate-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em]">
            Find a Smart Match
          </h1>
          <p className="mt-1 text-sm text-[#525B65] dark:text-[#98A2AE]">
            Ranked by overlap (35%), pickup (20%), drop (20%), departure window (15%), and detour efficiency (10%).
          </p>
        </div>
        <div className="flex items-center gap-5 text-xs font-medium text-[#525B65] dark:text-[#98A2AE] tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <TrendingDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-[#101418] dark:text-[#F3F5F7] font-mono font-semibold">
              {formatINR(totalSavings)}
            </span>{' '}
            saved
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Leaf className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-[#101418] dark:text-[#F3F5F7] font-mono font-semibold">
              {totalCo2Saved} kg
            </span>{' '}
            CO₂ avoided
          </span>
        </div>
      </div>

      {/* Search Panel */}
      <form
        onSubmit={handleSearch}
        className="rounded-2xl surface-card p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-[#525B65] dark:text-[#98A2AE] mb-1.5">
              Pickup hub
            </label>
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={pickupId}
                onChange={(e) => setPickupId(e.target.value)}
                className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35 transition-colors"
              >
                {MUMBAI_LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#525B65] dark:text-[#98A2AE] mb-1.5">
              Destination hub
            </label>
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 text-[#101418] dark:text-white absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={destId}
                onChange={(e) => setDestId(e.target.value)}
                className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35 transition-colors"
              >
                {MUMBAI_LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#525B65] dark:text-[#98A2AE] mb-1.5">
              Departure
            </label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-[#707A85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="datetime-local"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full pl-8 pr-2 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-xs focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#525B65] dark:text-[#98A2AE] mb-1.5">
              Seats needed
            </label>
            <div className="relative">
              <Users className="w-3.5 h-3.5 text-[#707A85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={seatsNeeded}
                onChange={(e) => setSeatsNeeded(Number(e.target.value))}
                className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35 transition-colors"
              >
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'seat' : 'seats'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm shadow-emerald-600/20 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              Rank Matches
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-black/8 dark:border-white/8">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#F1F1EC] dark:bg-[#181F27] p-1">
            {(
              [
                ['all', 'All Modes'],
                ['shared_cab', 'Shared Cab'],
                ['private_carpool', 'Private Carpool'],
                ['personal_cab', 'Personal Cab'],
              ] as [RideMode | 'all', string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setModeFilter(key)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  modeFilter === key
                    ? 'bg-white dark:bg-[#0A0D11] text-[#101418] dark:text-white shadow-sm'
                    : 'text-[#525B65] dark:text-[#98A2AE] hover:text-[#101418] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-[#525B65] dark:text-[#98A2AE]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includePlatformFee}
                onChange={(e) => setIncludePlatformFee(e.target.checked)}
                className="accent-emerald-600 w-3.5 h-3.5 cursor-pointer"
              />
              Platform fee (3%)
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDriverIncentive}
                onChange={(e) => setIncludeDriverIncentive(e.target.checked)}
                className="accent-emerald-600 w-3.5 h-3.5 cursor-pointer"
              />
              Driver incentive (10%)
            </label>
          </div>
        </div>
      </form>

      {/* Split Results + Interactive Map & Fare Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5 space-y-3.5">
          {isSearching ? (
            [1, 2, 3].map((k) => (
              <div
                key={k}
                className="rounded-2xl surface-card p-5 space-y-3 animate-pulse"
              >
                <div className="h-3.5 w-1/2 rounded bg-black/10 dark:bg-white/10" />
                <div className="h-5 w-3/4 rounded bg-black/10 dark:bg-white/10" />
                <div className="h-3 w-2/3 rounded bg-black/10 dark:bg-white/10" />
                <div className="h-9 w-full rounded-xl bg-black/10 dark:bg-white/10" />
              </div>
            ))
          ) : matches.length === 0 ? (
            <div className="rounded-2xl surface-card p-10 text-center">
              <p className="font-display text-base font-bold">
                {pickupId === destId
                  ? 'Select different pickup and drop hubs'
                  : 'No corridor matches found'}
              </p>
              <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-1.5">
                {pickupId === destId
                  ? 'Your pickup and destination cannot be the same location.'
                  : 'Try another pickup/drop pair, relax your mode filter, or publish a ride as a driver.'}
              </p>
            </div>
          ) : (
            matches.map((match) => {
              const isSelected = selectedMatch?.ride.id === match.ride.id;
              const alreadyRequested = myRequests.some(
                (r) =>
                  r.rideId === match.ride.id &&
                  (r.status === 'pending' || r.status === 'accepted')
              );

              const factors = [
                { label: 'Overlap', value: match.breakdown.routeOverlap },
                { label: 'Pickup', value: match.breakdown.pickupProximity },
                { label: 'Drop', value: match.breakdown.destinationProximity },
                { label: 'Time', value: match.breakdown.departureCompatibility },
                { label: 'Detour', value: match.breakdown.detourEfficiency },
              ];

              return (
                <div
                  key={match.ride.id}
                  onClick={() => setSelectedMatchId(match.ride.id)}
                  className={`rounded-2xl p-5 cursor-pointer surface-card surface-card-hover ${
                    isSelected
                      ? 'border-emerald-600 ring-2 ring-emerald-600/18'
                      : 'hover:border-emerald-600/45'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-[#525B65] dark:text-[#98A2AE]">
                        {RIDE_MODE_META[match.ride.mode].label} ·{' '}
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {match.matchScore}% match
                        </span>
                      </p>
                      <h3 className="font-display font-bold text-base tracking-tight mt-1 truncate">
                        {match.ride.pickup.name} → {match.ride.destination.name}
                      </h3>
                      <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-1 tabular-nums">
                        {match.ride.driverName} ({match.ride.driverRating} ★) ·{' '}
                        {match.ride.availableSeats} seat(s) ·{' '}
                        <Clock className="w-3 h-3 inline -mt-0.5 mr-0.5" />
                        {formatShortTime(match.ride.departureTime)}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="font-mono text-xl font-bold tracking-tight">
                        {formatINR(match.estimatedFare)}
                      </p>
                      <p className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {match.estimatedSavings > 0
                          ? `Save ${formatINR(match.estimatedSavings)}`
                          : 'Solo rate'}
                      </p>
                    </div>
                  </div>

                  {/* Visual mini match-factor bars */}
                  <div className="mt-4 pt-3.5 border-t border-black/6 dark:border-white/6 grid grid-cols-5 gap-2.5 text-[10px] text-[#707A85] dark:text-[#7E8995] tabular-nums">
                    {factors.map((f) => (
                      <div key={f.label} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span>{f.label}</span>
                          <span className="font-mono font-semibold text-[#101418] dark:text-[#F3F5F7]">
                            {f.value}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#ECECE6] dark:bg-[#1E2630] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-500"
                            style={{ width: `${f.value}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#525B65] dark:text-[#98A2AE] tabular-nums">
                      {match.sharedDistanceKm.toFixed(1)} km shared · {match.co2SavedKg} kg CO₂ saved
                    </span>
                    <button
                      type="button"
                      disabled={alreadyRequested}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRequestRide(match);
                      }}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap ${
                        alreadyRequested
                          ? 'bg-black/5 dark:bg-white/10 text-[#525B65] dark:text-[#98A2AE] cursor-not-allowed'
                          : 'bg-[#101418] dark:bg-emerald-500 text-white dark:text-[#0A0D11] hover:bg-emerald-700 dark:hover:bg-emerald-400 cursor-pointer'
                      }`}
                    >
                      {alreadyRequested ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Requested
                        </>
                      ) : (
                        <>
                          Request Ride
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right: Map preview + Dynamic Segment Fare Breakdown */}
        <div className="xl:col-span-7 space-y-5">
          <MumbaiMap
            pickup={selectedMatch?.ride.pickup || pickup}
            destination={selectedMatch?.ride.destination || destination}
            secondaryPickup={pickup}
            secondaryDestination={destination}
            routePoints={selectedMatch?.ride.routePoints || []}
            distanceKm={selectedMatch?.ride.distanceKm}
            estimatedMinutes={selectedMatch?.ride.estimatedMinutes}
            isDemoRoute={selectedMatch?.ride.isDemoRoute ?? true}
            heightClass="h-[380px]"
            showSearchBar
            onSelectLocation={(loc) => setDestId(loc.id)}
          />

          {selectedMatch && (
            <div className="rounded-2xl surface-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-black/8 dark:border-white/8">
                <div>
                  <h2 className="font-display text-base font-bold tracking-tight">
                    Transparent Fare Breakdown
                  </h2>
                  <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-0.5">
                    {selectedMatch.ride.driverName} · {RIDE_MODE_META[selectedMatch.ride.mode].label}
                  </p>
                </div>
                <span className="font-mono text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  Your share: {formatINR(selectedMatch.estimatedFare, 2)}
                </span>
              </div>
              <FareBreakdownPanel
                breakdown={selectedMatch.fareBreakdown}
                highlightPassengerId="you"
                showComparisonChart
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
