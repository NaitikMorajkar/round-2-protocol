import {
  CO2_ASSUMPTIONS,
  MumbaiLocation,
  RIDE_MODE_META,
  Ride,
  RideMatchResult,
  RideMode,
  RideSegment,
} from '../types';
import { calculateSegmentFareBreakdown, roundINR } from './fareEngine';
import {
  directionCosine,
  estimateRoadDistanceKm,
  projectPointOntoPolyline,
} from './geoUtils';

export interface SearchCriteria {
  pickup: MumbaiLocation;
  destination: MumbaiLocation;
  departureTime: string; // ISO or datetime-local
  seatsNeeded: number;
  modeFilter?: RideMode | 'all';
}

function clamp(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, val));
}

function scoreProximityKm(distKm: number, maxIdealKm = 0.4, maxAcceptableKm = 6.0): number {
  if (distKm <= maxIdealKm) return 100;
  if (distKm >= maxAcceptableKm) return 12;
  const ratio = (distKm - maxIdealKm) / (maxAcceptableKm - maxIdealKm);
  return Math.round(clamp(100 - ratio * 88));
}

function scoreTimeDifferenceMinutes(diffMinutes: number): number {
  if (diffMinutes <= 10) return 100;
  if (diffMinutes <= 25) return 86;
  if (diffMinutes <= 45) return 68;
  if (diffMinutes <= 90) return 45;
  if (diffMinutes <= 180) return 26;
  return 10;
}

/**
 * Evaluate compatibility between a passenger's search query and a driver's scheduled ride.
 *
 * Weights (explicitly per specification):
 * - Route overlap: 35%
 * - Pickup proximity: 20%
 * - Destination proximity: 20%
 * - Departure time compatibility: 15%
 * - Detour efficiency: 10%
 */
export function evaluateRideMatch(
  ride: Ride,
  query: SearchCriteria,
  options?: { includePlatformFee?: boolean; includeDriverIncentive?: boolean }
): RideMatchResult {
  const passengerDirectKm = estimateRoadDistanceKm(query.pickup, query.destination);

  // Project passenger pickup & destination onto the driver's route polyline
  const pickupProj = projectPointOntoPolyline(query.pickup, ride.routePoints);
  const destProj = projectPointOntoPolyline(query.destination, ride.routePoints);

  const cosSim = directionCosine(
    ride.pickup,
    ride.destination,
    query.pickup,
    query.destination
  );

  // Direction check: passenger destination should occur after pickup along the corridor
  const forwardOrder = destProj.cumulativeKm >= pickupProj.cumulativeKm - 0.5;
  const directionCompatible = cosSim > 0.1 && forwardOrder;

  const hasSeats = ride.availableSeats >= query.seatsNeeded;

  // Shared corridor distance along driver route
  const rawShared = Math.max(0, destProj.cumulativeKm - pickupProj.cumulativeKm);
  const sharedDistanceKm = directionCompatible
    ? roundINR(Math.min(ride.distanceKm, rawShared))
    : 0;

  // Detour caused by picking up and dropping off passenger near the route
  const detourDistanceKm = roundINR(
    Math.min(
      6,
      Math.max(0, pickupProj.distanceKm * 0.55 + destProj.distanceKm * 0.55)
    )
  );

  const overlapRatio =
    passengerDirectKm > 0
      ? Math.min(1, sharedDistanceKm / Math.max(passengerDirectKm, 0.5))
      : 0;

  const routeOverlap = directionCompatible
    ? Math.round(clamp(overlapRatio * 100))
    : Math.round(clamp(overlapRatio * 20));

  const pickupProximity = scoreProximityKm(pickupProj.distanceKm, 0.35, 5.5);
  const destinationProximity = scoreProximityKm(destProj.distanceKm, 0.35, 5.5);

  const rideTime = new Date(ride.departureTime).getTime();
  const queryTime = new Date(query.departureTime).getTime();
  const diffMinutes =
    Number.isFinite(rideTime) && Number.isFinite(queryTime)
      ? Math.abs(rideTime - queryTime) / 60000
      : 30;
  const departureCompatibility = scoreTimeDifferenceMinutes(diffMinutes);

  const detourRatio = ride.distanceKm > 0 ? detourDistanceKm / ride.distanceKm : 0;
  const detourEfficiency = Math.round(clamp(100 - detourRatio * 220, 15, 100));

  const weightedScore =
    routeOverlap * 0.35 +
    pickupProximity * 0.2 +
    destinationProximity * 0.2 +
    departureCompatibility * 0.15 +
    detourEfficiency * 0.1;

  // Penalize direction mismatch heavily
  const finalScore = directionCompatible
    ? Math.round(clamp(weightedScore))
    : Math.round(clamp(weightedScore * 0.42));

  // Build realistic segment-based fare breakdown between primary rider(s) and this passenger
  const existingRiderCount = Math.max(1, ride.acceptedPassengerIds.length);
  const preSharedKm = roundINR(Math.max(0, pickupProj.cumulativeKm));
  const postSharedKm = roundINR(
    Math.max(0, ride.distanceKm - (pickupProj.cumulativeKm + sharedDistanceKm))
  );
  const soloPassengerTailKm = roundINR(Math.max(0, passengerDirectKm - sharedDistanceKm));

  const segments: RideSegment[] = [];
  if (ride.mode === 'personal_cab') {
    segments.push({
      id: `seg-${ride.id}-personal`,
      label: `${query.pickup.name} → ${query.destination.name}`,
      distanceKm: passengerDirectKm,
      occupants: ['you'],
    });
  } else {
    const existingIds = Array.from(
      { length: existingRiderCount },
      (_, idx) => `corridor-${idx + 1}`
    );

    if (preSharedKm > 0.2) {
      segments.push({
        id: `seg-${ride.id}-pre`,
        label: `${ride.pickup.name} → ${query.pickup.name}`,
        distanceKm: preSharedKm,
        occupants: existingIds,
      });
    }
    if (sharedDistanceKm > 0.2) {
      segments.push({
        id: `seg-${ride.id}-shared`,
        label: `${query.pickup.name} → ${query.destination.name} (Shared)`,
        distanceKm: sharedDistanceKm,
        occupants: [...existingIds, 'you'],
      });
    }
    if (postSharedKm > 0.2) {
      segments.push({
        id: `seg-${ride.id}-post`,
        label: `${query.destination.name} → ${ride.destination.name}`,
        distanceKm: postSharedKm,
        occupants: existingIds,
      });
    }
    if (soloPassengerTailKm > 0.2) {
      segments.push({
        id: `seg-${ride.id}-tail`,
        label: `Corridor exit → ${query.destination.name}`,
        distanceKm: soloPassengerTailKm,
        occupants: ['you'],
      });
    }
    if (detourDistanceKm > 0.2) {
      segments.push({
        id: `seg-${ride.id}-detour`,
        label: 'Individual pickup/drop detour',
        distanceKm: detourDistanceKm,
        occupants: ['you'],
        isDetour: true,
        detourOwnerId: 'you',
      });
    }
  }

  // Fallback segment if zero overlap
  if (!segments.some((s) => s.occupants.includes('you'))) {
    segments.push({
      id: `seg-${ride.id}-direct`,
      label: `${query.pickup.name} → ${query.destination.name}`,
      distanceKm: passengerDirectKm,
      occupants: ['you'],
    });
  }

  const passengerLabels: Record<string, string> = {
    you: 'You',
  };
  const soloDistances: Record<string, number> = {
    you: passengerDirectKm,
  };
  for (let i = 0; i < existingRiderCount; i++) {
    passengerLabels[`corridor-${i + 1}`] =
      i === 0 ? 'Primary rider' : `Co-rider ${i + 1}`;
    soloDistances[`corridor-${i + 1}`] = ride.distanceKm;
  }

  const fareBreakdown = calculateSegmentFareBreakdown(
    segments,
    passengerLabels,
    soloDistances,
    {
      mode: ride.mode,
      includePlatformFee: options?.includePlatformFee ?? true,
      includeDriverIncentive: options?.includeDriverIncentive ?? true,
    }
  );

  const yourDetail = fareBreakdown.passengers.find((p) => p.passengerId === 'you');
  const rate = RIDE_MODE_META[ride.mode].ratePerKm;
  const soloCabReference = roundINR(passengerDirectKm * RIDE_MODE_META.personal_cab.ratePerKm);
  const estimatedFare = yourDetail
    ? yourDetail.totalPayable
    : roundINR(passengerDirectKm * rate);
  const estimatedSavings = roundINR(Math.max(0, soloCabReference - estimatedFare));

  const co2SavedKg =
    ride.mode === 'personal_cab'
      ? 0
      : roundINR(sharedDistanceKm * CO2_ASSUMPTIONS.avgSedanKgPerKm);

  return {
    ride,
    matchScore: finalScore,
    breakdown: {
      routeOverlap,
      pickupProximity,
      destinationProximity,
      departureCompatibility,
      detourEfficiency,
      directionCompatible,
      hasSeats,
    },
    sharedDistanceKm,
    passengerDirectKm,
    detourDistanceKm,
    estimatedFare,
    soloFare: soloCabReference,
    estimatedSavings,
    fareBreakdown,
    co2SavedKg,
  };
}

export function rankMatchingRides(
  rides: Ride[],
  query: SearchCriteria,
  options?: { includePlatformFee?: boolean; includeDriverIncentive?: boolean }
): RideMatchResult[] {
  const candidates = rides.filter((ride) => {
    if (ride.status !== 'scheduled') return false;
    if (ride.availableSeats < query.seatsNeeded) return false;
    if (query.modeFilter && query.modeFilter !== 'all' && ride.mode !== query.modeFilter) {
      return false;
    }
    return true;
  });

  return candidates
    .map((ride) => evaluateRideMatch(ride, query, options))
    .filter((res) => res.breakdown.directionCompatible || res.ride.mode === 'personal_cab')
    .sort((a, b) => b.matchScore - a.matchScore);
}
