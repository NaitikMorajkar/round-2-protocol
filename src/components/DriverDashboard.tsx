import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Play,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_ROUTE_POLYLINES, MUMBAI_LOCATIONS, getDemoRouteKey, getLocationById } from '../data/mumbaiLocations';
import { RIDE_MODE_META, RideMode } from '../types';
import { buildFallbackPolyline, estimateRoadDistanceKm, polylineLengthKm } from '../engines/geoUtils';
import { buildTwoPassengerScenario, formatINR } from '../engines/fareEngine';
import { MumbaiMap } from './MumbaiMap';
import { FareBreakdownPanel } from './FareBreakdownPanel';
import { TripProgressTimeline } from './TripProgressTimeline';

function defaultDeparture(): string {
  const dt = new Date(Date.now() + 35 * 60000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function DriverDashboard() {
  const {
    db,
    currentUser,
    dashboardTab,
    setDashboardTab,
    createRide,
    respondToRequest,
    updateTripStatus,
    openDashboardAs,
    pushToast,
  } = useApp();

  const [mode, setMode] = useState<RideMode>('shared_cab');
  const [pickupId, setPickupId] = useState('bandra-bkc');
  const [destId, setDestId] = useState('nariman-point');
  const [departureTime, setDepartureTime] = useState(defaultDeparture);
  const [totalSeats, setTotalSeats] = useState(3);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const pickup = getLocationById(pickupId);
  const destination = getLocationById(destId);

  const previewRoute = useMemo(() => {
    const key = getDemoRouteKey(pickup.id, destination.id);
    const rev = getDemoRouteKey(destination.id, pickup.id);
    if (DEMO_ROUTE_POLYLINES[key]) {
      const pts = DEMO_ROUTE_POLYLINES[key];
      return { pts, dist: polylineLengthKm(pts), isDemo: true };
    }
    if (DEMO_ROUTE_POLYLINES[rev]) {
      const pts = [...DEMO_ROUTE_POLYLINES[rev]].reverse();
      return { pts, dist: polylineLengthKm(pts), isDemo: true };
    }
    const pts = buildFallbackPolyline(pickup, destination);
    return { pts, dist: estimateRoadDistanceKm(pickup, destination), isDemo: true };
  }, [pickup, destination]);

  const farePreview = useMemo(() => {
    const dist = Math.max(2, previewRoute.dist);
    const shared = Number((dist * 0.6).toFixed(1));
    const solo = Number((dist - shared).toFixed(1));
    return buildTwoPassengerScenario({
      soloAKm: solo,
      sharedKm: shared,
      soloBKm: 0,
      detourBKm: 0,
      mode,
      includePlatformFee: true,
      includeDriverIncentive: true,
      passengerALabel: 'Rider 1',
      passengerBLabel: 'Rider 2',
    });
  }, [previewRoute.dist, mode]);

  const myRides = useMemo(
    () => db.rides.filter((r) => r.driverId === currentUser.id),
    [db.rides, currentUser.id]
  );

  const incomingRequests = useMemo(() => {
    const myRideIds = new Set(myRides.map((r) => r.id));
    return db.requests
      .filter((req) => myRideIds.has(req.rideId))
      .map((req) => ({ req, ride: myRides.find((r) => r.id === req.rideId)! }))
      .filter((item) => item.ride);
  }, [db.requests, myRides]);

  const pendingRequests = incomingRequests.filter((i) => i.req.status === 'pending');

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    const res = await createRide({
      mode,
      pickup,
      destination,
      departureTime,
      totalSeats,
      notes,
    });
    setSubmitting(false);
    if (!res.ok) {
      setFormError(res.error || 'Unable to publish ride.');
      return;
    }
    setNotes('');
    setDashboardTab('requests');
  };

  const handleRespond = async (reqId: string, action: 'accept' | 'decline') => {
    const res = await respondToRequest(reqId, action);
    if (!res.ok) {
      pushToast('Action failed', res.error, 'error');
    }
  };

  const handleStatusChange = async (rideId: string, next: 'in_progress' | 'completed' | 'cancelled') => {
    const res = await updateTripStatus(rideId, next);
    if (!res.ok) {
      pushToast('Invalid transition', res.error, 'error');
    }
  };

  const isVerified = currentUser.verificationStatus === 'verified';

  // Requests & Active Trips Management tab
  if (dashboardTab === 'requests' || dashboardTab === 'history') {
    const listRides =
      dashboardTab === 'history'
        ? myRides.filter((r) => r.status === 'completed' || r.status === 'cancelled')
        : myRides.filter((r) => r.status !== 'completed' && r.status !== 'cancelled');

    return (
      <div className="space-y-6 animate-enter">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em]">
              {dashboardTab === 'history' ? 'Driver Trip History' : 'Requests & Live Trips'}
            </h1>
            <p className="mt-1 text-sm text-[#525B65] dark:text-[#98A2AE]">
              {dashboardTab === 'history'
                ? 'Past rides and completed earnings.'
                : 'Accept or decline passengers, start trips, and simulate live corridor progress.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDashboardTab('offer')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Ride
          </button>
        </div>

        {/* Incoming Pending Requests Queue */}
        {dashboardTab !== 'history' && pendingRequests.length > 0 && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-50/60 dark:bg-amber-950/25 p-5 sm:p-6 space-y-3.5">
            <h2 className="font-display text-base font-bold">
              Incoming Requests ({pendingRequests.length})
            </h2>
            <div className="space-y-3">
              {pendingRequests.map(({ req, ride }) => (
                <div
                  key={req.id}
                  className="rounded-xl surface-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-bold">
                      {req.passengerName} ({req.passengerRating} ★) · {req.seatsRequested} seat(s)
                    </p>
                    <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-0.5">
                      {req.pickup.name} → {req.destination.name} · On ride {ride.pickup.name} → {ride.destination.name}
                    </p>
                    <p className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                      {req.matchScore}% match · Est. {formatINR(req.estimatedFare)} · {ride.availableSeats} seat(s) left
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRespond(req.id, 'accept')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-all cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespond(req.id, 'decline')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-black/15 dark:border-white/15 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Rides List */}
        {listRides.length === 0 ? (
          <div className="rounded-2xl surface-card p-12 text-center text-sm text-[#525B65] dark:text-[#98A2AE]">
            {dashboardTab === 'history'
              ? 'No completed trips yet.'
              : 'No active scheduled rides. Publish a new ride to accept commuters.'}
          </div>
        ) : (
          <div className="space-y-6">
            {listRides.map((ride) => {
              const accepted = db.requests.filter(
                (r) => r.rideId === ride.id && r.status === 'accepted'
              );
              return (
                <div
                  key={ride.id}
                  className="rounded-2xl surface-card p-6 sm:p-7 space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#525B65] dark:text-[#98A2AE] capitalize">
                        {RIDE_MODE_META[ride.mode].label} · Status:{' '}
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {ride.status.replace('_', ' ')}
                        </span>{' '}
                        · {ride.distanceKm.toFixed(1)} km
                      </p>
                      <h3 className="font-display text-xl font-bold tracking-tight mt-1">
                        {ride.pickup.name} → {ride.destination.name}
                      </h3>
                      <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-1 tabular-nums">
                        {ride.availableSeats} / {ride.totalSeats} seats open · {accepted.length} confirmed rider(s)
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ride.status === 'scheduled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(ride.id, 'in_progress')}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            Start Trip
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(ride.id, 'cancelled')}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Cancel Trip
                          </button>
                        </>
                      )}
                      {ride.status === 'in_progress' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(ride.id, 'completed')}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#101418] dark:bg-emerald-500 text-white dark:text-[#0A0D11] text-xs font-semibold transition-all cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Complete Trip
                        </button>
                      )}
                    </div>
                  </div>

                  <TripProgressTimeline
                    status={ride.status}
                    hasAcceptedRequest={accepted.length > 0}
                  />

                  {ride.status === 'in_progress' && (
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span>Live corridor simulation</span>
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
                      <MumbaiMap
                        pickup={ride.pickup}
                        destination={ride.destination}
                        routePoints={ride.routePoints}
                        distanceKm={ride.distanceKm}
                        estimatedMinutes={ride.estimatedMinutes}
                        showVehicle
                        tripProgress={ride.tripProgress}
                        isDemoRoute={ride.isDemoRoute}
                        heightClass="h-[320px]"
                      />
                    </div>
                  )}

                  {accepted.length > 0 && (
                    <div className="pt-4 border-t border-black/8 dark:border-white/8">
                      <p className="text-xs font-semibold text-[#525B65] dark:text-[#98A2AE] mb-2.5">
                        Confirmed Passenger List
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {accepted.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between text-xs py-2.5 px-3.5 rounded-xl bg-[#F1F1EC] dark:bg-[#181F27]"
                          >
                            <span className="truncate pr-2">
                              <strong className="font-semibold">{p.passengerName}</strong> ({p.pickup.name} → {p.destination.name})
                            </span>
                            <span className="font-mono font-bold tabular-nums shrink-0">
                              {formatINR(p.estimatedFare)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Default: Offer / Create Ride Form + Preview Map & Fare Preview
  return (
    <div className="space-y-6 animate-enter">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em]">
          Offer a Ride
        </h1>
        <p className="mt-1 text-sm text-[#525B65] dark:text-[#98A2AE]">
          Publish your corridor schedule, set seat capacity, and preview transparent pooled fares.
        </p>
      </div>

      {!isVerified && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/25 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold">
                Driver verification pending (simulated)
              </p>
              <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-0.5">
                Switch to the Admin console to approve {currentUser.name} before publishing rides.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openDashboardAs('admin', 'verify')}
            className="px-4 py-2 rounded-xl bg-[#101418] dark:bg-white text-white dark:text-[#0A0D11] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Verify in Admin
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handlePublish}
          className="xl:col-span-5 rounded-2xl surface-card p-6 space-y-5"
        >
          <div className="flex items-center justify-between text-xs text-[#525B65] dark:text-[#98A2AE] pb-3.5 border-b border-black/8 dark:border-white/8">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              {currentUser.vehicleModel || 'Vehicle ready'} ({currentUser.vehiclePlate || 'Demo'})
            </span>
            <span className="capitalize">{currentUser.verificationStatus}</span>
          </div>

          {formError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-3.5 py-2.5">
              {formError}
            </p>
          )}

          <div>
            <label className="block text-xs font-medium mb-2">Ride mode</label>
            <div className="grid grid-cols-3 gap-2">
              {(['shared_cab', 'private_carpool', 'personal_cab'] as RideMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`py-2.5 px-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    mode === m
                      ? 'border-emerald-600 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                      : 'border-black/10 dark:border-white/10 text-[#525B65] dark:text-[#98A2AE] hover:border-emerald-600/40'
                  }`}
                >
                  {RIDE_MODE_META[m].shortLabel}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[#707A85] dark:text-[#7E8995] mt-1.5 font-mono">
              Base rate: {formatINR(RIDE_MODE_META[mode].ratePerKm)}/km
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium mb-1.5">Pickup</label>
              <select
                value={pickupId}
                onChange={(e) => setPickupId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
              >
                {MUMBAI_LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">Destination</label>
              <select
                value={destId}
                onChange={(e) => setDestId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
              >
                {MUMBAI_LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium mb-1.5">Departure time</label>
              <input
                type="datetime-local"
                required
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-xs focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">Available seats</label>
              <select
                value={totalSeats}
                onChange={(e) => setTotalSeats(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'seat' : 'seats'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5">Notes for commuters</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Taking Sea Link, AC on"
              className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !isVerified || pickupId === destId}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-sm shadow-emerald-600/20 transition-all active:scale-[0.98] cursor-pointer"
          >
            {submitting ? 'Calculating route...' : pickupId === destId ? 'Select different hubs' : 'Publish Ride'}
          </button>
        </form>

        <div className="xl:col-span-7 space-y-5">
          <MumbaiMap
            pickup={pickup}
            destination={destination}
            routePoints={previewRoute.pts}
            distanceKm={previewRoute.dist}
            estimatedMinutes={Math.max(8, Math.round((previewRoute.dist / 24) * 60))}
            isDemoRoute={previewRoute.isDemo}
            heightClass="h-[340px]"
          />

          <div className="rounded-2xl surface-card p-6">
            <h2 className="font-display text-base font-bold tracking-tight mb-1">
              Dynamic Fare Preview (2 Riders Sample)
            </h2>
            <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mb-4">
              Illustrative split if a second passenger joins for 60% of this corridor.
            </p>
            <FareBreakdownPanel breakdown={farePreview} showComparisonChart={false} />
          </div>
        </div>
      </div>
    </div>
  );
}
