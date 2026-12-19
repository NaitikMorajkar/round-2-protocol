import {
  FareCalculationOptions,
  PassengerFareDetail,
  RIDE_MODE_META,
  RideSegment,
  TripFareBreakdown,
} from '../types';

export function roundINR(val: number): number {
  return Math.round(val * 100) / 100;
}

export function formatINR(val: number, decimals = 0): string {
  const num = Number.isFinite(val) ? val : 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

/**
 * Core segment-based transparent fare engine.
 *
 * Rules:
 * - Fare per segment = segmentDistanceKm × mode rate (Cab ₹20/km, Carpool ₹10/km).
 * - Each segment cost is split equally among all active occupants on that segment.
 * - Detour segments are assigned strictly to the requesting passenger (1 occupant).
 * - Passenger fares before fees always sum EXACTLY to total trip route cost.
 * - Optional platform fee: 3% of each passenger's pre-fee subtotal.
 * - Optional driver incentive: 10% of positive pooling savings.
 */
export function calculateSegmentFareBreakdown(
  segments: RideSegment[],
  passengerLabels: Record<string, string>,
  passengerSoloDistances: Record<string, number>,
  options: FareCalculationOptions
): TripFareBreakdown {
  const ratePerKm = RIDE_MODE_META[options.mode].ratePerKm;

  const computedSegments = segments
    .filter((s) => s.distanceKm > 0 && s.occupants.length > 0)
    .map((seg) => {
      const uniqueOccupants = Array.from(new Set(seg.occupants));
      const segmentCost = roundINR(seg.distanceKm * ratePerKm);
      const costPerOccupant = segmentCost / uniqueOccupants.length;
      return {
        id: seg.id,
        label: seg.label,
        distanceKm: roundINR(seg.distanceKm),
        segmentCost,
        occupants: uniqueOccupants,
        costPerOccupant,
        isDetour: Boolean(seg.isDetour),
      };
    });

  const totalRouteKm = roundINR(
    computedSegments.reduce((acc, s) => acc + s.distanceKm, 0)
  );
  const totalBeforeFees = roundINR(
    computedSegments.reduce((acc, s) => acc + s.segmentCost, 0)
  );

  // Collect all active passenger IDs
  const allIds = new Set<string>();
  computedSegments.forEach((s) => s.occupants.forEach((id) => allIds.add(id)));

  // Accumulate exact unrounded amounts first so rounding reconciliation preserves totalBeforeFees
  const rawAccum: Record<
    string,
    {
      sharedKm: number;
      soloKm: number;
      detourKm: number;
      sharedCost: number;
      soloCost: number;
      detourCost: number;
      subtotal: number;
    }
  > = {};

  allIds.forEach((id) => {
    rawAccum[id] = {
      sharedKm: 0,
      soloKm: 0,
      detourKm: 0,
      sharedCost: 0,
      soloCost: 0,
      detourCost: 0,
      subtotal: 0,
    };
  });

  computedSegments.forEach((seg) => {
    const isShared = seg.occupants.length > 1;
    seg.occupants.forEach((id) => {
      const acc = rawAccum[id];
      if (seg.isDetour) {
        acc.detourKm += seg.distanceKm;
        acc.detourCost += seg.costPerOccupant;
      } else if (isShared) {
        acc.sharedKm += seg.distanceKm;
        acc.sharedCost += seg.costPerOccupant;
      } else {
        acc.soloKm += seg.distanceKm;
        acc.soloCost += seg.costPerOccupant;
      }
      acc.subtotal += seg.costPerOccupant;
    });
  });

  const passengerIds = Array.from(allIds);
  const roundedSubtotals = passengerIds.map((id) => roundINR(rawAccum[id].subtotal));
  const sumRounded = roundINR(roundedSubtotals.reduce((a, b) => a + b, 0));
  const roundingDiff = roundINR(totalBeforeFees - sumRounded);

  if (passengerIds.length > 0 && Math.abs(roundingDiff) > 0) {
    roundedSubtotals[0] = roundINR(roundedSubtotals[0] + roundingDiff);
  }

  const passengers: PassengerFareDetail[] = passengerIds.map((id, idx) => {
    const acc = rawAccum[id];
    const subtotalBeforeFees = roundedSubtotals[idx];
    const soloDist = passengerSoloDistances[id] ?? acc.sharedKm + acc.soloKm;
    const soloReferenceFare = roundINR(soloDist * ratePerKm);
    const rawSavings = Math.max(0, roundINR(soloReferenceFare - subtotalBeforeFees));
    const platformFee = options.includePlatformFee
      ? roundINR(subtotalBeforeFees * 0.03)
      : 0;
    const driverIncentiveShare = options.includeDriverIncentive
      ? roundINR(rawSavings * 0.1)
      : 0;
    const totalPayable = roundINR(
      subtotalBeforeFees + platformFee + driverIncentiveShare
    );
    const netSavings = roundINR(soloReferenceFare - totalPayable);

    return {
      passengerId: id,
      label: passengerLabels[id] || id,
      baseDistanceKm: roundINR(acc.sharedKm + acc.soloKm),
      sharedDistanceKm: roundINR(acc.sharedKm),
      soloDistanceKm: roundINR(acc.soloKm),
      detourDistanceKm: roundINR(acc.detourKm),
      sharedCost: roundINR(acc.sharedCost),
      soloSegmentCost: roundINR(acc.soloCost),
      detourCost: roundINR(acc.detourCost),
      subtotalBeforeFees,
      soloReferenceFare,
      rawSavings,
      platformFee,
      driverIncentiveShare,
      totalPayable,
      netSavings,
    };
  });

  const totalPlatformFee = roundINR(
    passengers.reduce((acc, p) => acc + p.platformFee, 0)
  );
  const totalDriverIncentive = roundINR(
    passengers.reduce((acc, p) => acc + p.driverIncentiveShare, 0)
  );
  const totalCollectible = roundINR(
    passengers.reduce((acc, p) => acc + p.totalPayable, 0)
  );
  const totalSoloEquivalent = roundINR(
    passengers.reduce((acc, p) => acc + p.soloReferenceFare, 0)
  );
  const totalPoolingSavings = roundINR(
    passengers.reduce((acc, p) => acc + p.rawSavings, 0)
  );

  return {
    mode: options.mode,
    ratePerKm,
    totalRouteKm,
    totalBeforeFees,
    totalPlatformFee,
    totalDriverIncentive,
    totalCollectible,
    totalSoloEquivalent,
    totalPoolingSavings,
    segments: computedSegments.map((s) => ({
      ...s,
      costPerOccupant: roundINR(s.costPerOccupant),
    })),
    passengers,
  };
}

/**
 * Helper to build exact demo segments for the classic prompt example or interactive sandbox:
 * Total route = soloA + shared + soloB + detourB.
 * Default example: 8 km total, 3 km shared -> A rides 5 km solo + 3 km shared = ₹130, B rides 3 km shared = ₹30.
 */
export function buildTwoPassengerScenario(params: {
  soloAKm: number;
  sharedKm: number;
  soloBKm: number;
  detourBKm: number;
  mode: FareCalculationOptions['mode'];
  includePlatformFee: boolean;
  includeDriverIncentive: boolean;
  passengerALabel?: string;
  passengerBLabel?: string;
}): TripFareBreakdown {
  const segments: RideSegment[] = [];

  if (params.soloAKm > 0) {
    segments.push({
      id: 'seg-a-solo',
      label: 'Passenger A solo corridor',
      distanceKm: params.soloAKm,
      occupants: ['A'],
    });
  }
  if (params.sharedKm > 0) {
    segments.push({
      id: 'seg-shared',
      label: 'Shared corridor (split 50/50)',
      distanceKm: params.sharedKm,
      occupants: ['A', 'B'],
    });
  }
  if (params.soloBKm > 0) {
    segments.push({
      id: 'seg-b-solo',
      label: 'Passenger B extension',
      distanceKm: params.soloBKm,
      occupants: ['B'],
    });
  }
  if (params.detourBKm > 0) {
    segments.push({
      id: 'seg-b-detour',
      label: 'Passenger B pickup detour',
      distanceKm: params.detourBKm,
      occupants: ['B'],
      isDetour: true,
      detourOwnerId: 'B',
    });
  }

  return calculateSegmentFareBreakdown(
    segments,
    {
      A: params.passengerALabel || 'Passenger A',
      B: params.passengerBLabel || 'Passenger B',
    },
    {
      A: params.soloAKm + params.sharedKm,
      B: params.sharedKm + params.soloBKm,
    },
    {
      mode: params.mode,
      includePlatformFee: params.includePlatformFee,
      includeDriverIncentive: params.includeDriverIncentive,
    }
  );
}
