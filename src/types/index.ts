export type UserRole = 'passenger' | 'driver' | 'admin';

export type RideMode = 'personal_cab' | 'shared_cab' | 'private_carpool';

export type TripStatus =
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export type DriverVerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface MumbaiLocation {
  id: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  landmark: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  rating: number;
  totalRatings: number;
  verificationStatus: DriverVerificationStatus;
  vehicleModel?: string;
  vehiclePlate?: string;
  joinedAt: string;
  isDemo?: boolean;
}

export interface RideSegment {
  id: string;
  label: string;
  distanceKm: number;
  occupants: string[]; // passenger user IDs riding this segment
  isDetour?: boolean;
  detourOwnerId?: string;
}

export interface Ride {
  id: string;
  driverId: string;
  driverName: string;
  driverRating: number;
  vehicleModel: string;
  vehiclePlate: string;
  mode: RideMode;
  pickup: MumbaiLocation;
  destination: MumbaiLocation;
  departureTime: string; // ISO string or YYYY-MM-DDTHH:mm
  totalSeats: number;
  availableSeats: number;
  status: TripStatus;
  routePoints: [number, number][];
  distanceKm: number;
  estimatedMinutes: number;
  isDemoRoute: boolean;
  routeSource: 'osrm' | 'demo_fallback';
  acceptedPassengerIds: string[];
  tripProgress: number; // 0 to 100 for animated simulation
  createdAt: string;
  completedAt?: string;
  notes?: string;
}

export interface RideRequest {
  id: string;
  rideId: string;
  passengerId: string;
  passengerName: string;
  passengerRating: number;
  pickup: MumbaiLocation;
  destination: MumbaiLocation;
  seatsRequested: number;
  status: RequestStatus;
  matchScore: number;
  sharedDistanceKm: number;
  detourDistanceKm: number;
  estimatedFare: number;
  soloFare: number;
  estimatedSavings: number;
  createdAt: string;
  updatedAt: string;
  rated?: boolean;
  ratingGiven?: number;
  ratingComment?: string;
}

export interface RatingRecord {
  id: string;
  rideId: string;
  fromUserId: string;
  toUserId: string;
  score: number;
  comment: string;
  createdAt: string;
}

export interface FareCalculationOptions {
  mode: RideMode;
  includePlatformFee: boolean; // 3%
  includeDriverIncentive: boolean; // 10% of positive pooling savings
}

export interface PassengerFareDetail {
  passengerId: string;
  label: string;
  baseDistanceKm: number;
  sharedDistanceKm: number;
  soloDistanceKm: number;
  detourDistanceKm: number;
  sharedCost: number;
  soloSegmentCost: number;
  detourCost: number;
  subtotalBeforeFees: number;
  soloReferenceFare: number;
  rawSavings: number;
  platformFee: number;
  driverIncentiveShare: number;
  totalPayable: number;
  netSavings: number;
}

export interface TripFareBreakdown {
  mode: RideMode;
  ratePerKm: number;
  totalRouteKm: number;
  totalBeforeFees: number;
  totalPlatformFee: number;
  totalDriverIncentive: number;
  totalCollectible: number;
  totalSoloEquivalent: number;
  totalPoolingSavings: number;
  segments: {
    id: string;
    label: string;
    distanceKm: number;
    segmentCost: number;
    occupants: string[];
    costPerOccupant: number;
    isDetour: boolean;
  }[];
  passengers: PassengerFareDetail[];
}

export interface MatchBreakdown {
  routeOverlap: number; // 0-100 (weight 35%)
  pickupProximity: number; // 0-100 (weight 20%)
  destinationProximity: number; // 0-100 (weight 20%)
  departureCompatibility: number; // 0-100 (weight 15%)
  detourEfficiency: number; // 0-100 (weight 10%)
  directionCompatible: boolean;
  hasSeats: boolean;
}

export interface RideMatchResult {
  ride: Ride;
  matchScore: number;
  breakdown: MatchBreakdown;
  sharedDistanceKm: number;
  passengerDirectKm: number;
  detourDistanceKm: number;
  estimatedFare: number;
  soloFare: number;
  estimatedSavings: number;
  fareBreakdown: TripFareBreakdown;
  co2SavedKg: number;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info';
}

export interface RideSyncDatabase {
  users: User[];
  rides: Ride[];
  requests: RideRequest[];
  ratings: RatingRecord[];
  activeUserId: string;
}

export const RIDE_MODE_META: Record<
  RideMode,
  {
    label: string;
    shortLabel: string;
    ratePerKm: number;
    defaultSeats: number;
    description: string;
    maxPassengers: number;
    imageUrl: string;
  }
> = {
  personal_cab: {
    label: 'Personal Cab',
    shortLabel: 'Personal',
    ratePerKm: 20,
    defaultSeats: 4,
    description: 'Dedicated private cab directly from your pickup to your destination with zero detours.',
    maxPassengers: 4,
    imageUrl: '/src/assets/images/ride_mode_personal_1797665321483.jpg',
  },
  shared_cab: {
    label: 'Shared Cab',
    shortLabel: 'Shared',
    ratePerKm: 20,
    defaultSeats: 3,
    description: 'Commercial cab split fairly by road segment distance among co-riders on the same corridor.',
    maxPassengers: 3,
    imageUrl: '/src/assets/images/ride_mode_shared_1797665322576.jpg',
  },
  private_carpool: {
    label: 'Private Carpool',
    shortLabel: 'Carpool',
    ratePerKm: 10,
    defaultSeats: 3,
    description: 'Community-owned vehicles commuting daily along Mumbai corridors at shared fuel cost rates.',
    maxPassengers: 3,
    imageUrl: '/src/assets/images/ride_mode_carpool_1797665324468.jpg',
  },
};

export const VALID_TRIP_TRANSITIONS: Record<TripStatus, TripStatus[]> = {
  scheduled: ['in_progress', 'cancelled'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

// Clearly stated CO2 emission factor assumption for urban passenger cars in India (kg CO2/km)
export const CO2_ASSUMPTIONS = {
  avgSedanKgPerKm: 0.171,
  note: 'Based on ~0.171 kg CO₂/km average petrol sedan tailpipe emission avoided per shared passenger-kilometer (assuming passengers would otherwise take separate solo cabs).',
};
