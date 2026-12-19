import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DriverVerificationStatus,
  MumbaiLocation,
  Ride,
  RideMode,
  RideRequest,
  RideSyncDatabase,
  ToastMessage,
  TripFareBreakdown,
  TripStatus,
  User,
  UserRole,
  VALID_TRIP_TRANSITIONS,
} from '../types';
import {
  loadDatabase,
  loadTheme,
  resetDemoDatabase,
  saveDatabase,
  saveTheme,
} from '../store/storage';
import { fetchRouteWithFallback, interpolatePolyline } from '../engines/geoUtils';
import { DEMO_ROUTE_POLYLINES, getDemoRouteKey } from '../data/mumbaiLocations';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  acceptRequestRPC,
  cancelRequestRPC,
  declineRequestRPC,
  fetchRideSyncSnapshot,
  insertRideRequestSupabase,
  insertRideSupabase,
  insertTripLocationSupabase,
  resendConfirmationEmail,
  sendPasswordResetEmail,
  signInWithSupabase,
  signOutFromSupabase,
  signUpWithSupabase,
  submitRatingRPC,
  subscribeToRideSyncRealtime,
  updateRideStatusSupabase,
  updateSupabasePassword,
  verifyDriverRPC,
} from '../services/supabaseService';

export type AppView = 'landing' | 'dashboard';

export type DashboardTab =
  | 'overview'
  | 'find'
  | 'active'
  | 'history'
  | 'offer'
  | 'requests'
  | 'verify'
  | 'monitor'
  | 'impact';

interface CreateRideInput {
  mode: RideMode;
  pickup: MumbaiLocation;
  destination: MumbaiLocation;
  departureTime: string;
  totalSeats: number;
  notes?: string;
}

interface RequestRideInput {
  rideId: string;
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
}

interface RegisterUserInput {
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  password?: string;
  vehicleModel?: string;
  vehiclePlate?: string;
}

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface AppContextValue {
  db: RideSyncDatabase;
  currentUser: User;
  supabaseEnabled: boolean;
  isAuthenticated: boolean;
  authLoading: boolean;
  profileLoaded: boolean;
  syncError: string | null;
  retrySync: () => Promise<void>;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  view: AppView;
  setView: (v: AppView) => void;
  dashboardTab: DashboardTab;
  setDashboardTab: (t: DashboardTab) => void;
  preferredModeFilter: RideMode | 'all';
  setPreferredModeFilter: (m: RideMode | 'all') => void;
  toasts: ToastMessage[];
  pushToast: (title: string, description?: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
  switchUser: (userId: string) => void;
  switchRoleDemo: (role: UserRole) => void;
  signIn: (email: string, password: string) => Promise<ActionResult>;
  signOut: () => Promise<void>;
  resendVerification: (email: string) => Promise<ActionResult>;
  requestPasswordReset: (email: string) => Promise<ActionResult>;
  passwordRecovery: boolean;
  updatePassword: (newPassword: string) => Promise<ActionResult>;
  registerUser: (
    input: RegisterUserInput
  ) => Promise<{ ok: boolean; error?: string; user?: User; requiresEmailConfirmation?: boolean }>;
  createRide: (input: CreateRideInput) => Promise<{ ok: boolean; error?: string; ride?: Ride }>;
  requestRide: (input: RequestRideInput) => Promise<ActionResult>;
  respondToRequest: (requestId: string, action: 'accept' | 'decline') => Promise<ActionResult>;
  cancelRequest: (requestId: string) => Promise<void>;
  updateTripStatus: (rideId: string, nextStatus: TripStatus) => Promise<ActionResult>;
  advanceTripProgress: (rideId: string, progress: number) => void;
  submitRating: (requestId: string, score: number, comment: string) => Promise<ActionResult>;
  verifyDriver: (userId: string, status: DriverVerificationStatus) => Promise<void>;
  resetDemoData: () => void;
  openDashboardAs: (role: UserRole, tab?: DashboardTab, modeFilter?: RideMode | 'all') => void;
}

const VIEW_STORAGE_KEY = 'ridesync_nav_state_v1';

function loadNavState(): { view: AppView; dashboardTab: DashboardTab } {
  try {
    const raw = localStorage.getItem(VIEW_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.view === 'landing' || parsed.view === 'dashboard') {
        return {
          view: parsed.view,
          dashboardTab: parsed.dashboardTab || 'find',
        };
      }
    }
  } catch {
    // ignore
  }
  return { view: 'landing', dashboardTab: 'find' };
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<RideSyncDatabase>(() => loadDatabase());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const initialNav = useMemo(() => loadNavState(), []);
  const [view, setView] = useState<AppView>(initialNav.view);
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>(initialNav.dashboardTab);
  const [preferredModeFilter, setPreferredModeFilter] = useState<RideMode | 'all'>('all');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [profileLoaded, setProfileLoaded] = useState<boolean>(!isSupabaseConfigured);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [passwordRecovery, setPasswordRecovery] = useState<boolean>(false);
  const inFlightSyncRef = useRef<Promise<RideSyncDatabase | null> | null>(null);
  const dbRef = useRef(db);
  const authUserIdRef = useRef<string | null>(authUserId);

  useEffect(() => {
    dbRef.current = db;
  }, [db]);

  useEffect(() => {
    authUserIdRef.current = authUserId;
  }, [authUserId]);

  const isAuthenticated = isSupabaseConfigured ? Boolean(authUserId) : true;

  const pushToast = useCallback(
    (title: string, description?: string, variant: ToastMessage['variant'] = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshFromSupabase = useCallback(async (userId?: string | null) => {
    const uid = userId ?? authUserIdRef.current;
    if (!isSupabaseConfigured || !uid) return null;
    if (inFlightSyncRef.current) return inFlightSyncRef.current;

    const promise = (async () => {
      try {
        const res = await fetchRideSyncSnapshot(uid);
        if (res.ok) {
          setDb(res.data);
          setProfileLoaded(true);
          setSyncError(null);
          return res.data;
        }
        setSyncError(res.error);
        return null;
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Unable to load Supabase data.');
        return null;
      } finally {
        inFlightSyncRef.current = null;
      }
    })();

    inFlightSyncRef.current = promise;
    return promise;
  }, []);

  const retrySync = useCallback(async () => {
    setSyncError(null);
    await refreshFromSupabase();
  }, [refreshFromSupabase]);

  // Initialize Supabase Auth session listener once
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      const uid = data.session?.user?.id ?? null;
      setAuthUserId(uid);
      setAuthLoading(false);
      if (uid) {
        void refreshFromSupabase(uid);
      } else {
        setProfileLoaded(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      const uid = session?.user?.id ?? null;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecovery(true);
      }
      setAuthUserId(uid);
      setAuthLoading(false);
      if (uid) {
        void refreshFromSupabase(uid);
      } else {
        setProfileLoaded(false);
        setPasswordRecovery(false);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [refreshFromSupabase]);

  // Subscribe to Supabase Realtime changes while signed in
  useEffect(() => {
    if (!isSupabaseConfigured || !authUserId) return;

    const unsubscribeRealtime = subscribeToRideSyncRealtime(() => {
      void refreshFromSupabase(authUserId);
    });

    return () => {
      unsubscribeRealtime();
    };
  }, [authUserId, refreshFromSupabase]);

  // Persist local demo state only when Supabase is not active
  useEffect(() => {
    if (!isSupabaseConfigured) {
      saveDatabase(db);
    }
  }, [db]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, JSON.stringify({ view, dashboardTab }));
    } catch {
      // ignore
    }
  }, [view, dashboardTab]);

  // Global live trip simulation ticker (streams trip_locations in Supabase mode)
  const hasActiveTrips = useMemo(
    () => db.rides.some((r) => r.status === 'in_progress' && r.tripProgress < 100),
    [db.rides]
  );

  useEffect(() => {
    if (!hasActiveTrips) return;

    const timer = setInterval(() => {
      const snapshotRides = dbRef.current.rides;
      const updates: Array<{ rideId: string; lat: number; lng: number; nextProgress: number }> = [];

      snapshotRides.forEach((r) => {
        if (r.status === 'in_progress' && r.tripProgress < 100) {
          const nextProgress = Math.min(100, r.tripProgress + 4);
          if (isSupabaseConfigured && authUserIdRef.current && r.driverId === authUserIdRef.current) {
            const [lat, lng] = interpolatePolyline(r.routePoints, nextProgress);
            updates.push({ rideId: r.id, lat, lng, nextProgress });
          }
        }
      });

      setDb((prev) => {
        let changed = false;
        const rides = prev.rides.map((r) => {
          if (r.status === 'in_progress' && r.tripProgress < 100) {
            changed = true;
            return { ...r, tripProgress: Math.min(100, r.tripProgress + 4) };
          }
          return r;
        });
        return changed ? { ...prev, rides } : prev;
      });

      updates.forEach((u) => {
        void insertTripLocationSupabase({
          rideId: u.rideId,
          lat: u.lat,
          lng: u.lng,
          progressPct: u.nextProgress,
        });
      });
    }, isSupabaseConfigured ? 2200 : 1000);

    return () => clearInterval(timer);
  }, [hasActiveTrips]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    saveTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const currentUser = useMemo<User>(() => {
    if (isSupabaseConfigured && authUserId) {
      const matched = db.users.find((u) => u.id === authUserId);
      if (matched) return matched;
    }
    const localMatched = db.users.find((u) => u.id === db.activeUserId) || db.users[0];
    if (localMatched) return localMatched;
    return {
      id: authUserId || 'guest',
      name: 'Loading account',
      email: '',
      phone: '',
      role: 'passenger',
      rating: 5,
      totalRatings: 0,
      verificationStatus: 'unverified',
      joinedAt: new Date().toISOString().slice(0, 10),
      isDemo: !isSupabaseConfigured,
    };
  }, [db.users, db.activeUserId, authUserId]);

  const switchUser = useCallback(
    (userId: string) => {
      if (isSupabaseConfigured) {
        pushToast('Use Sign In / Out', 'Sign out to switch between real Supabase accounts.', 'info');
        return;
      }
      const target = db.users.find((u) => u.id === userId);
      if (!target) return;
      setDb((prev) => ({ ...prev, activeUserId: userId }));
      if (target.role === 'driver') setDashboardTab('offer');
      else if (target.role === 'admin') setDashboardTab('verify');
      else setDashboardTab('find');
      pushToast(`Signed in as ${target.name}`, `Active role: ${target.role}`, 'info');
    },
    [db.users, pushToast]
  );

  const switchRoleDemo = useCallback(
    (role: UserRole) => {
      if (isSupabaseConfigured) {
        pushToast(
          'Live Supabase Auth active',
          'Roles are enforced by your database profile and Row Level Security.',
          'info'
        );
        return;
      }
      const target = db.users.find((u) => u.role === role);
      if (!target) return;
      switchUser(target.id);
    },
    [db.users, switchUser, pushToast]
  );

  const openDashboardAs = useCallback(
    (role: UserRole, tab?: DashboardTab, modeFilter?: RideMode | 'all') => {
      if (modeFilter) setPreferredModeFilter(modeFilter);
      if (!isSupabaseConfigured) {
        const matchingUser =
          db.users.find((u) => u.id === db.activeUserId && u.role === role) ||
          db.users.find((u) => u.role === role) ||
          db.users[0];
        setDb((prev) => ({ ...prev, activeUserId: matchingUser.id }));
      }
      setDashboardTab(
        tab ?? (role === 'driver' ? 'offer' : role === 'admin' ? 'verify' : 'find')
      );
      setView('dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [db.users, db.activeUserId]
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured) {
        return { ok: false, error: 'Supabase is not configured. Use demo account switching.' };
      }
      const res = await signInWithSupabase(email, password);
      if (!res.ok) return { ok: false, error: res.error };
      if (res.user?.id) {
        setAuthUserId(res.user.id);
        const snapshot = await refreshFromSupabase(res.user.id);
        const signedInRole = snapshot?.users.find((u) => u.id === res.user?.id)?.role;
        if (signedInRole === 'driver') setDashboardTab('offer');
        else if (signedInRole === 'admin') setDashboardTab('verify');
        else setDashboardTab('find');
      }
      setView('dashboard');
      pushToast('Signed in', `Welcome back, ${email}.`, 'success');
      return { ok: true };
    },
    [refreshFromSupabase, pushToast]
  );

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured) {
      await signOutFromSupabase();
      setAuthUserId(null);
      setProfileLoaded(false);
      setSyncError(null);
      setView('landing');
      pushToast('Signed out', 'Your session has ended.', 'info');
    }
  }, [pushToast]);

  const resendVerification = useCallback(
    async (email: string): Promise<ActionResult> => {
      if (!email.trim()) return { ok: false, error: 'Enter your email address first.' };
      const res = await resendConfirmationEmail(email);
      if (!res.ok) return { ok: false, error: res.error };
      pushToast('Confirmation email sent', `Check ${email.trim()} (including spam).`, 'success');
      return { ok: true };
    },
    [pushToast]
  );

  const requestPasswordReset = useCallback(
    async (email: string): Promise<ActionResult> => {
      if (!email.trim()) return { ok: false, error: 'Enter your email address first.' };
      const res = await sendPasswordResetEmail(email);
      if (!res.ok) return { ok: false, error: res.error };
      pushToast('Password reset link sent', `Check ${email.trim()} for instructions.`, 'success');
      return { ok: true };
    },
    [pushToast]
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<ActionResult> => {
      if (newPassword.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }
      const res = await updateSupabasePassword(newPassword);
      if (!res.ok) return { ok: false, error: res.error };
      setPasswordRecovery(false);
      pushToast('Password updated', 'You are now signed in with your new password.', 'success');
      return { ok: true };
    },
    [pushToast]
  );

  const registerUser = useCallback(
    async (input: RegisterUserInput) => {
      const name = input.name.trim();
      const email = input.email.trim().toLowerCase();
      if (name.length < 2) return { ok: false, error: 'Please enter a valid full name.' };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      if (input.role === 'driver' && !input.vehicleModel?.trim()) {
        return { ok: false, error: 'Please provide your vehicle model.' };
      }

      if (isSupabaseConfigured) {
        if (!input.password || input.password.length < 6) {
          return { ok: false, error: 'Password must be at least 6 characters.' };
        }
        const res = await signUpWithSupabase({
          name,
          email,
          password: input.password,
          phone: input.phone,
          role: input.role,
          vehicleModel: input.vehicleModel,
          vehiclePlate: input.vehiclePlate,
        });
        if (!res.ok) return { ok: false, error: res.error };
        if (res.user?.id && res.session) {
          setAuthUserId(res.user.id);
          await refreshFromSupabase(res.user.id);
          setDashboardTab(input.role === 'driver' ? 'offer' : 'find');
          setView('dashboard');
        }
        const requiresEmailConfirmation = !res.session;
        pushToast(
          `Welcome to RideSync, ${name}`,
          requiresEmailConfirmation
            ? 'Check your email inbox to confirm your account before signing in.'
            : 'Account created in Supabase.',
          'success'
        );
        return { ok: true, requiresEmailConfirmation };
      }

      // Local demo registration fallback
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }
      const newUser: User = {
        id: `usr-${Date.now()}`,
        name,
        email,
        phone: input.phone.trim() || '+91 98200 00000',
        role: input.role,
        rating: 5.0,
        totalRatings: 0,
        verificationStatus: input.role === 'driver' ? 'pending' : 'unverified',
        vehicleModel: input.vehicleModel?.trim() || undefined,
        vehiclePlate: input.vehiclePlate?.trim().toUpperCase() || undefined,
        joinedAt: new Date().toISOString().slice(0, 10),
        isDemo: false,
      };
      setDb((prev) => ({
        ...prev,
        users: [newUser, ...prev.users],
        activeUserId: newUser.id,
      }));
      setDashboardTab(
        newUser.role === 'driver' ? 'offer' : newUser.role === 'admin' ? 'verify' : 'find'
      );
      setView('dashboard');
      pushToast(
        `Welcome to RideSync, ${newUser.name}`,
        newUser.role === 'driver'
          ? 'Driver verification is pending in the Admin console (simulated).'
          : 'Your account is ready.',
        'success'
      );
      return { ok: true, user: newUser };
    },
    [db.users, pushToast, refreshFromSupabase]
  );

  const createRide = useCallback(
    async (input: CreateRideInput) => {
      if (currentUser.role !== 'driver') {
        return { ok: false, error: 'Switch to a Driver account to create rides.' };
      }
      if (currentUser.verificationStatus !== 'verified') {
        return {
          ok: false,
          error: 'Driver account must be verified first. Switch to Admin to approve verification.',
        };
      }
      if (input.pickup.id === input.destination.id) {
        return { ok: false, error: 'Pickup and destination must be different locations.' };
      }
      if (!input.departureTime) {
        return { ok: false, error: 'Please select a valid departure time.' };
      }
      if (input.totalSeats < 1 || input.totalSeats > 4) {
        return { ok: false, error: 'Available seats must be between 1 and 4.' };
      }

      const demoKey = getDemoRouteKey(input.pickup.id, input.destination.id);
      const revKey = getDemoRouteKey(input.destination.id, input.pickup.id);
      const precomputed =
        DEMO_ROUTE_POLYLINES[demoKey] ??
        (DEMO_ROUTE_POLYLINES[revKey] ? [...DEMO_ROUTE_POLYLINES[revKey]].reverse() : undefined);

      const routeInfo = await fetchRouteWithFallback(
        input.pickup,
        input.destination,
        precomputed
      );

      const baseRide = {
        driverId: currentUser.id,
        driverName: currentUser.name,
        driverRating: currentUser.rating,
        vehicleModel: currentUser.vehicleModel || 'Hyundai Ioniq 5',
        vehiclePlate: currentUser.vehiclePlate || 'MH-01-RS-2026',
        mode: input.mode,
        pickup: input.pickup,
        destination: input.destination,
        departureTime: input.departureTime,
        totalSeats: input.totalSeats,
        availableSeats: input.totalSeats,
        status: 'scheduled' as TripStatus,
        routePoints: routeInfo.points,
        distanceKm: routeInfo.distanceKm,
        estimatedMinutes: routeInfo.estimatedMinutes,
        isDemoRoute: routeInfo.source === 'demo_fallback',
        routeSource: routeInfo.source,
        acceptedPassengerIds: [] as string[],
        tripProgress: 0,
        notes: input.notes?.trim() || undefined,
      };

      if (isSupabaseConfigured) {
        const res = await insertRideSupabase(baseRide);
        if (!res.ok) return { ok: false, error: res.error };
        await refreshFromSupabase();
        pushToast(
          'Ride published to Supabase',
          `${res.ride.pickup.name} → ${res.ride.destination.name} (${res.ride.distanceKm} km)`,
          'success'
        );
        return { ok: true, ride: res.ride };
      }

      const newRide: Ride = {
        ...baseRide,
        id: `ride-${Date.now().toString().slice(-5)}`,
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => ({ ...prev, rides: [newRide, ...prev.rides] }));
      pushToast(
        'Ride published',
        `${newRide.pickup.name} → ${newRide.destination.name} (${newRide.distanceKm} km)`,
        'success'
      );
      return { ok: true, ride: newRide };
    },
    [currentUser, pushToast, refreshFromSupabase]
  );

  const requestRide = useCallback(
    async (input: RequestRideInput): Promise<ActionResult> => {
      if (currentUser.role !== 'passenger') {
        return { ok: false, error: 'Switch to a Passenger account to request rides.' };
      }
      if (input.pickup.id === input.destination.id) {
        return { ok: false, error: 'Pickup and destination must be different hubs.' };
      }
      const ride = db.rides.find((r) => r.id === input.rideId);
      if (!ride) return { ok: false, error: 'Selected ride no longer exists.' };
      if (ride.status !== 'scheduled') {
        return { ok: false, error: 'This ride is no longer accepting requests.' };
      }
      if (ride.availableSeats < input.seatsRequested) {
        return { ok: false, error: 'Not enough seats remaining on this ride.' };
      }

      const duplicate = db.requests.find(
        (req) =>
          req.rideId === input.rideId &&
          req.passengerId === currentUser.id &&
          (req.status === 'pending' || req.status === 'accepted')
      );
      if (duplicate) {
        return { ok: false, error: 'You already have an active request for this ride.' };
      }

      if (isSupabaseConfigured) {
        const res = await insertRideRequestSupabase({
          rideId: input.rideId,
          passengerId: currentUser.id,
          passengerName: currentUser.name,
          passengerRating: currentUser.rating,
          pickup: input.pickup,
          destination: input.destination,
          seatsRequested: input.seatsRequested,
          matchScore: input.matchScore,
          sharedDistanceKm: input.sharedDistanceKm,
          detourDistanceKm: input.detourDistanceKm,
          estimatedFare: input.estimatedFare,
          soloFare: input.soloFare,
          estimatedSavings: input.estimatedSavings,
          fareBreakdown: input.fareBreakdown,
        });
        if (!res.ok) return { ok: false, error: res.error };
        await refreshFromSupabase();
        pushToast(
          'Ride request sent',
          `Waiting for ${ride.driverName} to accept your request.`,
          'success'
        );
        return { ok: true };
      }

      const newReq: RideRequest = {
        id: `req-${Date.now().toString().slice(-6)}`,
        rideId: input.rideId,
        passengerId: currentUser.id,
        passengerName: currentUser.name,
        passengerRating: currentUser.rating,
        pickup: input.pickup,
        destination: input.destination,
        seatsRequested: input.seatsRequested,
        status: 'pending',
        matchScore: input.matchScore,
        sharedDistanceKm: input.sharedDistanceKm,
        detourDistanceKm: input.detourDistanceKm,
        estimatedFare: input.estimatedFare,
        soloFare: input.soloFare,
        estimatedSavings: input.estimatedSavings,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setDb((prev) => ({ ...prev, requests: [newReq, ...prev.requests] }));
      pushToast(
        'Ride request sent',
        `Waiting for ${ride.driverName} to accept your request.`,
        'success'
      );
      return { ok: true };
    },
    [currentUser, db.rides, db.requests, pushToast, refreshFromSupabase]
  );

  const respondToRequest = useCallback(
    async (requestId: string, action: 'accept' | 'decline'): Promise<ActionResult> => {
      if (isSupabaseConfigured) {
        const res =
          action === 'accept'
            ? await acceptRequestRPC(requestId)
            : await declineRequestRPC(requestId);
        if (!res.ok) return { ok: false, error: res.error };
        await refreshFromSupabase();
        pushToast(
          action === 'accept' ? 'Passenger accepted' : 'Request declined',
          'Updated in real time via Supabase.',
          action === 'accept' ? 'success' : 'info'
        );
        return { ok: true };
      }

      const req = db.requests.find((r) => r.id === requestId);
      if (!req) return { ok: false, error: 'Request not found.' };
      if (req.status !== 'pending') {
        return { ok: false, error: 'This request has already been processed.' };
      }
      const ride = db.rides.find((r) => r.id === req.rideId);
      if (!ride) return { ok: false, error: 'Ride not found.' };
      if (ride.status !== 'scheduled') {
        return {
          ok: false,
          error: 'Cannot accept or decline requests after a trip has started or ended.',
        };
      }

      if (action === 'accept') {
        if (ride.availableSeats < req.seatsRequested) {
          return { ok: false, error: 'Cannot accept: insufficient seats available.' };
        }
        setDb((prev) => ({
          ...prev,
          rides: prev.rides.map((r) =>
            r.id === ride.id
              ? {
                  ...r,
                  availableSeats: r.availableSeats - req.seatsRequested,
                  acceptedPassengerIds: Array.from(
                    new Set([...r.acceptedPassengerIds, req.passengerId])
                  ),
                }
              : r
          ),
          requests: prev.requests.map((r) =>
            r.id === requestId
              ? { ...r, status: 'accepted', updatedAt: new Date().toISOString() }
              : r
          ),
        }));
        pushToast('Passenger accepted', `${req.passengerName} confirmed on this trip.`, 'success');
      } else {
        setDb((prev) => ({
          ...prev,
          requests: prev.requests.map((r) =>
            r.id === requestId
              ? { ...r, status: 'declined', updatedAt: new Date().toISOString() }
              : r
          ),
        }));
        pushToast('Request declined', `${req.passengerName} has been notified.`, 'info');
      }
      return { ok: true };
    },
    [db.requests, db.rides, pushToast, refreshFromSupabase]
  );

  const cancelRequest = useCallback(
    async (requestId: string) => {
      if (isSupabaseConfigured) {
        const res = await cancelRequestRPC(requestId);
        if (!res.ok) {
          pushToast('Cannot cancel', res.error, 'error');
          return;
        }
        await refreshFromSupabase();
        pushToast('Request cancelled', 'Your seat has been released.', 'info');
        return;
      }

      const req = db.requests.find((r) => r.id === requestId);
      if (!req || req.status === 'cancelled' || req.status === 'declined') return;
      const ride = db.rides.find((r) => r.id === req.rideId);
      if (ride && (ride.status === 'completed' || ride.status === 'cancelled')) {
        pushToast('Cannot cancel', 'This trip has already ended.', 'error');
        return;
      }

      setDb((prev) => ({
        ...prev,
        rides:
          req.status === 'accepted'
            ? prev.rides.map((r) =>
                r.id === req.rideId
                  ? {
                      ...r,
                      availableSeats: Math.min(r.totalSeats, r.availableSeats + req.seatsRequested),
                      acceptedPassengerIds: r.acceptedPassengerIds.filter(
                        (id) => id !== req.passengerId
                      ),
                    }
                  : r
              )
            : prev.rides,
        requests: prev.requests.map((r) =>
          r.id === requestId
            ? { ...r, status: 'cancelled', updatedAt: new Date().toISOString() }
            : r
        ),
      }));
      pushToast('Request cancelled', 'Your seat has been released.', 'info');
    },
    [db.requests, db.rides, pushToast, refreshFromSupabase]
  );

  const updateTripStatus = useCallback(
    async (rideId: string, nextStatus: TripStatus): Promise<ActionResult> => {
      const ride = db.rides.find((r) => r.id === rideId);
      if (!ride) return { ok: false, error: 'Ride not found.' };
      if (!VALID_TRIP_TRANSITIONS[ride.status].includes(nextStatus)) {
        return {
          ok: false,
          error: `Invalid transition from ${ride.status} to ${nextStatus}.`,
        };
      }

      const nextProgress =
        nextStatus === 'completed'
          ? 100
          : nextStatus === 'in_progress'
            ? Math.max(ride.tripProgress, 5)
            : ride.tripProgress;

      if (isSupabaseConfigured) {
        const res = await updateRideStatusSupabase(rideId, nextStatus, nextProgress);
        if (!res.ok) return { ok: false, error: res.error };
        await refreshFromSupabase();
      } else {
        setDb((prev) => ({
          ...prev,
          rides: prev.rides.map((r) =>
            r.id === rideId
              ? {
                  ...r,
                  status: nextStatus,
                  tripProgress: nextProgress,
                  completedAt:
                    nextStatus === 'completed' ? new Date().toISOString() : r.completedAt,
                }
              : r
          ),
        }));
      }

      if (nextStatus === 'in_progress') {
        pushToast('Trip started', 'Live route simulation is now active.', 'success');
      } else if (nextStatus === 'completed') {
        pushToast('Trip completed', 'Passengers can now rate the ride.', 'success');
      } else {
        pushToast('Trip cancelled', undefined, 'info');
      }
      return { ok: true };
    },
    [db.rides, pushToast, refreshFromSupabase]
  );

  const advanceTripProgress = useCallback((rideId: string, progress: number) => {
    setDb((prev) => ({
      ...prev,
      rides: prev.rides.map((r) =>
        r.id === rideId ? { ...r, tripProgress: Math.min(100, Math.max(0, progress)) } : r
      ),
    }));
  }, []);

  const submitRating = useCallback(
    async (requestId: string, score: number, comment: string): Promise<ActionResult> => {
      if (!Number.isFinite(score) || score < 1 || score > 5) {
        return { ok: false, error: 'Rating must be between 1 and 5 stars.' };
      }

      if (isSupabaseConfigured) {
        const res = await submitRatingRPC(requestId, score, comment);
        if (!res.ok) return { ok: false, error: res.error };
        await refreshFromSupabase();
        pushToast('Rating submitted', `Saved ${score}/5 rating to Supabase.`, 'success');
        return { ok: true };
      }

      const req = db.requests.find((r) => r.id === requestId);
      if (!req) return { ok: false, error: 'Booking record not found.' };
      if (req.rated) return { ok: false, error: 'You already rated this trip.' };
      const ride = db.rides.find((r) => r.id === req.rideId);
      if (!ride || ride.status !== 'completed') {
        return { ok: false, error: 'Only completed trips can be rated.' };
      }

      const driver = db.users.find((u) => u.id === ride.driverId);
      const newCount = (driver?.totalRatings ?? 0) + 1;
      const newAvg = driver
        ? Number(((driver.rating * driver.totalRatings + score) / newCount).toFixed(1))
        : score;

      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === ride.driverId ? { ...u, rating: newAvg, totalRatings: newCount } : u
        ),
        rides: prev.rides.map((r) =>
          r.driverId === ride.driverId ? { ...r, driverRating: newAvg } : r
        ),
        requests: prev.requests.map((r) =>
          r.id === requestId
            ? { ...r, rated: true, ratingGiven: score, ratingComment: comment.trim() }
            : r
        ),
        ratings: [
          {
            id: `rat-${Date.now()}`,
            rideId: ride.id,
            fromUserId: currentUser.id,
            toUserId: ride.driverId,
            score,
            comment: comment.trim(),
            createdAt: new Date().toISOString(),
          },
          ...prev.ratings,
        ],
      }));
      pushToast('Rating submitted', `You rated ${ride.driverName} ${score}/5.`, 'success');
      return { ok: true };
    },
    [db.requests, db.rides, db.users, currentUser.id, pushToast, refreshFromSupabase]
  );

  const verifyDriver = useCallback(
    async (userId: string, status: DriverVerificationStatus) => {
      if (isSupabaseConfigured) {
        const res = await verifyDriverRPC(userId, status);
        if (!res.ok) {
          pushToast('Verification failed', res.error, 'error');
          return;
        }
        await refreshFromSupabase();
        pushToast('Driver verification updated (simulated)', `Saved as ${status}.`, 'success');
        return;
      }

      const target = db.users.find((u) => u.id === userId);
      if (!target) return;
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, verificationStatus: status } : u
        ),
      }));
      pushToast(
        status === 'verified' ? 'Driver verified (simulated)' : 'Verification updated',
        `${target.name} is now marked as ${status}.`,
        status === 'verified' ? 'success' : 'info'
      );
    },
    [db.users, pushToast, refreshFromSupabase]
  );

  const resetDemoData = useCallback(() => {
    if (isSupabaseConfigured) {
      void refreshFromSupabase();
      pushToast('Synced with Supabase', 'Loaded the latest live records.', 'info');
      return;
    }
    const seed = resetDemoDatabase();
    setDb(seed);
    setPreferredModeFilter('all');
    setDashboardTab('find');
    pushToast('Demo mode reset', 'Loaded fresh Mumbai commuters, routes, and trips.', 'success');
  }, [pushToast, refreshFromSupabase]);

  const value: AppContextValue = {
    db,
    currentUser,
    supabaseEnabled: isSupabaseConfigured,
    isAuthenticated,
    authLoading,
    profileLoaded,
    syncError,
    retrySync,
    theme,
    toggleTheme,
    view,
    setView,
    dashboardTab,
    setDashboardTab,
    preferredModeFilter,
    setPreferredModeFilter,
    toasts,
    pushToast,
    dismissToast,
    switchUser,
    switchRoleDemo,
    signIn,
    signOut,
    resendVerification,
    requestPasswordReset,
    passwordRecovery,
    updatePassword,
    registerUser,
    createRide,
    requestRide,
    respondToRequest,
    cancelRequest,
    updateTripStatus,
    advanceTripProgress,
    submitRating,
    verifyDriver,
    resetDemoData,
    openDashboardAs,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
