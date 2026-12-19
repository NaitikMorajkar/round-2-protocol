import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Leaf,
  Menu,
  Shield,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { RideModeCards } from './RideModeCards';
import { FareBreakdownPanel } from './FareBreakdownPanel';
import { buildTwoPassengerScenario, formatINR } from '../engines/fareEngine';
import { CO2_ASSUMPTIONS, RideMode } from '../types';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const HERO_IMAGE = '/src/assets/images/hero_mumbai_mobility_1797665322043.jpg';

const MONTHLY_IMPACT_DATA = [
  { month: 'Jul', savedINR: 18400, co2Kg: 158 },
  { month: 'Aug', savedINR: 26800, co2Kg: 231 },
  { month: 'Sep', savedINR: 34200, co2Kg: 294 },
  { month: 'Oct', savedINR: 42900, co2Kg: 368 },
  { month: 'Nov', savedINR: 51600, co2Kg: 443 },
  { month: 'Dec', savedINR: 64100, co2Kg: 549 },
];

export function LandingPage({
  onOpenAuth,
  onOpenDemoGuide,
}: {
  onOpenAuth: () => void;
  onOpenDemoGuide?: () => void;
}) {
  const { openDashboardAs, resetDemoData, theme } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Interactive fare demo preloaded with exact prompt benchmark:
  // 8 km total route (5 km solo A + 3 km shared), ₹20/km -> A pays ₹130, B pays ₹30, Total ₹160 before fees
  const [soloAKm, setSoloAKm] = useState(5);
  const [sharedKm, setSharedKm] = useState(3);
  const [soloBKm, setSoloBKm] = useState(0);
  const [detourBKm, setDetourBKm] = useState(0);
  const [demoMode, setDemoMode] = useState<RideMode>('shared_cab');
  const [includePlatformFee, setIncludePlatformFee] = useState(false);
  const [includeDriverIncentive, setIncludeDriverIncentive] = useState(false);

  const demoBreakdown = buildTwoPassengerScenario({
    soloAKm,
    sharedKm,
    soloBKm,
    detourBKm,
    mode: demoMode,
    includePlatformFee,
    includeDriverIncentive,
  });

  const handleLoadExactExample = () => {
    setSoloAKm(5);
    setSharedKm(3);
    setSoloBKm(0);
    setDetourBKm(0);
    setDemoMode('shared_cab');
    setIncludePlatformFee(false);
    setIncludeDriverIncentive(false);
  };

  return (
    <div className="min-h-screen bg-[#F8F8F5] dark:bg-[#0A0D11] text-[#101418] dark:text-[#F3F5F7] transition-colors">
      {/* Top Bar Contract: strictly 3 zones */}
      <header className="sticky top-0 z-40 border-b border-black/8 dark:border-white/8 bg-[#F8F8F5]/85 dark:bg-[#0A0D11]/85 backdrop-blur-lg">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <a
            href="#home"
            className="focus-visible:outline-2 focus-visible:outline-emerald-600 rounded-md whitespace-nowrap shrink-0"
          >
            <BrandLogo />
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#525B65] dark:text-[#98A2AE]"
          >
            <a
              href="#home"
              className="hover:text-[#101418] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <button
              type="button"
              onClick={() => openDashboardAs('passenger', 'find')}
              className="hover:text-[#101418] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Find Ride
            </button>
            <button
              type="button"
              onClick={() => openDashboardAs('driver', 'offer')}
              className="hover:text-[#101418] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Offer Ride
            </button>
            <a
              href="#how-it-works"
              className="hover:text-[#101418] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <button
              type="button"
              onClick={() => openDashboardAs('passenger', 'overview')}
              className="hover:text-[#101418] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dashboard
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openDashboardAs('passenger', 'find')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#101418] dark:bg-emerald-500 text-white dark:text-[#0A0D11] text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-emerald-400 transition-all shadow-sm active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open App
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Toggle menu"
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-black/10 dark:border-white/15 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-black/8 dark:border-white/8 bg-white dark:bg-[#11161C] px-5 py-4 space-y-1">
            <a
              href="#home"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 text-sm font-medium border-b border-black/5 dark:border-white/5"
            >
              Home
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openDashboardAs('passenger', 'find');
              }}
              className="block w-full text-left py-2.5 text-sm font-medium border-b border-black/5 dark:border-white/5"
            >
              Find Ride
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openDashboardAs('driver', 'offer');
              }}
              className="block w-full text-left py-2.5 text-sm font-medium border-b border-black/5 dark:border-white/5"
            >
              Offer Ride
            </button>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 text-sm font-medium border-b border-black/5 dark:border-white/5"
            >
              How It Works
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openDashboardAs('passenger', 'overview');
              }}
              className="block w-full text-left py-2.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400"
            >
              Open Dashboard
            </button>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden">
        {/* Subtle ambient emerald radial wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] h-[420px] rounded-full bg-emerald-500/[0.06] dark:bg-emerald-500/[0.07] blur-3xl"
        />

        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-10 pb-16 lg:pt-16 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center animate-enter">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#525B65] dark:text-[#98A2AE] mb-6">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Ride Together. Pay Fairly.
                </span>
                <span aria-hidden="true">·</span>
                <span>Mumbai Corridor Network</span>
                <span aria-hidden="true">·</span>
                <span>OpenStreetMap</span>
              </div>

              <h1 className="font-display text-[clamp(2.5rem,4.7vw,4.15rem)] font-bold leading-[1.04] tracking-[-0.035em] text-balance text-[#101418] dark:text-[#F3F5F7]">
                Smarter Commutes. Fairer Fares.
              </h1>

              <p className="mt-6 text-base sm:text-[17px] leading-[1.68] text-[#525B65] dark:text-[#98A2AE] max-w-xl">
                RideSync matches verified Mumbai commuters travelling the same corridor and splits every road segment fairly among active riders—so nobody overpays for someone else’s detour.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => openDashboardAs('passenger', 'find')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-all shadow-md shadow-emerald-600/20 active:scale-[0.98] cursor-pointer whitespace-nowrap"
                >
                  Find a Ride
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openDashboardAs('driver', 'offer')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#11161C] hover:bg-[#F1F1EC] dark:hover:bg-[#181F27] text-[#101418] dark:text-[#F3F5F7] text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
                >
                  Offer a Ride
                </button>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs text-[#525B65] dark:text-[#98A2AE]">
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="underline underline-offset-4 hover:text-[#101418] dark:hover:text-white transition-colors cursor-pointer"
                >
                  Create account or switch role
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetDemoData();
                    openDashboardAs('passenger', 'find');
                  }}
                  className="underline underline-offset-4 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  One-click demo mode
                </button>
                {onOpenDemoGuide && (
                  <button
                    type="button"
                    onClick={onOpenDemoGuide}
                    className="underline underline-offset-4 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                  >
                    2-minute demo guide
                  </button>
                )}
                <ThemeToggle />
              </div>
            </div>

            {/* Right: Editorial Mumbai photo + animated route overlay & floating ride cards */}
            <div className="lg:col-span-6 relative flex flex-col animate-enter-delay-1">
              <div className="relative rounded-3xl overflow-hidden border border-black/10 dark:border-white/10 shadow-2xl shadow-black/15 flex-1 min-h-[400px] sm:min-h-[460px]">
                <img
                  src={HERO_IMAGE}
                  alt="Mumbai coastal expressway at twilight representing connected commuter routes"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070B0F]/88 via-[#070B0F]/22 to-[#070B0F]/15" />

                {/* Subtle animated corridor vector paths over the city skyline */}
                <svg
                  viewBox="0 0 600 420"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  aria-hidden="true"
                >
                  <path
                    d="M 70 355 C 175 280, 260 225, 395 152 S 495 95, 540 72"
                    fill="none"
                    stroke="rgba(16,185,129,0.45)"
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 70 355 C 175 280, 260 225, 395 152 S 495 95, 540 72"
                    fill="none"
                    stroke="#34D399"
                    strokeWidth="2.8"
                    strokeDasharray="10 10"
                    strokeLinecap="round"
                    className="animate-route-flow"
                  />
                  <path
                    d="M 145 312 C 215 268, 295 242, 395 152"
                    fill="none"
                    stroke="rgba(255,255,255,0.72)"
                    strokeWidth="2"
                    strokeDasharray="6 8"
                    className="animate-route-flow"
                  />
                  <circle cx="70" cy="355" r="6.5" fill="#10B981" stroke="#fff" strokeWidth="2.5" />
                  <circle cx="248" cy="238" r="5.5" fill="#fff" stroke="#059669" strokeWidth="2.5" />
                  <circle cx="540" cy="72" r="6.5" fill="#fff" stroke="#0A0D11" strokeWidth="2.5" />
                </svg>

                {/* Floating ride cards */}
                <div className="relative z-10 h-full flex flex-col justify-between p-5 sm:p-7">
                  <div className="self-start rounded-2xl glass-panel p-4 shadow-xl max-w-[272px] animate-gentle-float">
                    <p className="text-[11px] font-medium text-[#525B65] dark:text-[#98A2AE]">
                      Andheri West → Lower Parel
                    </p>
                    <div className="mt-1.5 flex items-baseline justify-between gap-5">
                      <span className="font-mono text-2xl font-bold tracking-tight tabular-nums text-[#101418] dark:text-[#F3F5F7]">
                        ₹142
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        Save ₹122
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#525B65] dark:text-[#98A2AE] tabular-nums">
                      94% match · 12.1 km shared · ETA 18 min
                    </p>
                  </div>

                  <div className="self-end rounded-2xl bg-[#0A0D11]/88 backdrop-blur-md border border-white/15 p-4 text-white shadow-2xl max-w-[278px] animate-gentle-float-slow">
                    <p className="text-[11px] text-white/65">Powai → Bandra Kurla Complex</p>
                    <div className="mt-1.5 flex items-baseline justify-between gap-5">
                      <span className="font-mono text-2xl font-bold tracking-tight tabular-nums">
                        ₹58
                      </span>
                      <span className="font-mono text-xs font-semibold text-emerald-400">
                        Private Carpool
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-white/70 tabular-nums">
                      ₹10/km split 2 ways · 1.67 kg CO₂ avoided
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column summary strip below hero split */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 rounded-2xl surface-card divide-y lg:divide-y-0 lg:divide-x divide-black/8 dark:divide-white/8 animate-enter-delay-2">
            <div className="p-6">
              <p className="font-mono text-2xl sm:text-[26px] font-bold tracking-tight tabular-nums text-[#101418] dark:text-[#F3F5F7]">
                ₹20 / ₹10
              </p>
              <p className="mt-1.5 text-xs text-[#525B65] dark:text-[#98A2AE]">
                Per km cab & private carpool rates
              </p>
            </div>
            <div className="p-6">
              <p className="font-mono text-2xl sm:text-[26px] font-bold tracking-tight tabular-nums text-emerald-700 dark:text-emerald-400">
                100%
              </p>
              <p className="mt-1.5 text-xs text-[#525B65] dark:text-[#98A2AE]">
                Segment fares reconcile before fees
              </p>
            </div>
            <div className="p-6">
              <p className="font-mono text-2xl sm:text-[26px] font-bold tracking-tight tabular-nums text-[#101418] dark:text-[#F3F5F7]">
                5 Factors
              </p>
              <p className="mt-1.5 text-xs text-[#525B65] dark:text-[#98A2AE]">
                Weighted route, proximity & time match
              </p>
            </div>
            <div className="p-6">
              <p className="font-mono text-2xl sm:text-[26px] font-bold tracking-tight tabular-nums text-[#101418] dark:text-[#F3F5F7]">
                3 Roles
              </p>
              <p className="mt-1.5 text-xs text-[#525B65] dark:text-[#98A2AE]">
                Passenger, Driver & Admin workflows
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-t border-black/8 dark:border-white/8 bg-white dark:bg-[#0E1217]"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-balance">
              Built for honest corridor pooling
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#525B65] dark:text-[#98A2AE] leading-relaxed">
              Every trip follows a verified workflow from route discovery to post-ride rating, backed by transparent segment accounting.
            </p>
          </div>

          <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-10">
            <div className="pt-6 border-t border-black/15 dark:border-white/15">
              <p className="font-mono text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                01. Match by Corridor
              </p>
              <h3 className="mt-2.5 font-display text-xl font-semibold tracking-tight">
                Real directional scoring
              </h3>
              <p className="mt-2.5 text-sm text-[#525B65] dark:text-[#98A2AE] leading-[1.68]">
                Our matching engine weighs route overlap (35%), pickup proximity (20%), drop proximity (20%), departure window (15%), and detour efficiency (10%).
              </p>
            </div>
            <div className="pt-6 border-t border-black/15 dark:border-white/15">
              <p className="font-mono text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                02. Split Every Segment
              </p>
              <h3 className="mt-2.5 font-display text-xl font-semibold tracking-tight">
                Fair down to the kilometer
              </h3>
              <p className="mt-2.5 text-sm text-[#525B65] dark:text-[#98A2AE] leading-[1.68]">
                Each road segment is divided strictly among passengers actually inside the vehicle on that stretch. Individual detours are billed only to the rider requesting them.
              </p>
            </div>
            <div className="pt-6 border-t border-black/15 dark:border-white/15">
              <p className="font-mono text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                03. Track & Complete
              </p>
              <h3 className="mt-2.5 font-display text-xl font-semibold tracking-tight">
                End-to-end live lifecycle
              </h3>
              <p className="mt-2.5 text-sm text-[#525B65] dark:text-[#98A2AE] leading-[1.68]">
                Drivers review incoming requests, prevent overbooking automatically, launch simulated OpenStreetMap tracking, and collect post-ride ratings.
              </p>
            </div>
          </div>

          {/* Ride Modes Showcase */}
          <div className="mt-20 pt-14 border-t border-black/8 dark:border-white/8">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-9">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em]">
                  Three ways to commute
                </h2>
                <p className="mt-2 text-sm text-[#525B65] dark:text-[#98A2AE]">
                  Select any mode to jump straight into matching rides around Mumbai.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openDashboardAs('passenger', 'find')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 cursor-pointer"
              >
                Compare live rides
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <RideModeCards
              onSelectMode={(mode) => openDashboardAs('passenger', 'find', mode)}
              sampleDistanceKm={12}
            />
          </div>
        </div>
      </section>

      {/* Interactive Transparent Fare Engine Demonstration */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Interactive Fare Sandbox
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-balance">
              Test the math yourself
            </h2>
            <p className="text-sm text-[#525B65] dark:text-[#98A2AE] leading-[1.68]">
              Adjust solo, shared, and detour distances below. Default loads the exact benchmark: an 8 km cab route at ₹20/km where two passengers share 3 km — Passenger A pays ₹130, Passenger B pays ₹30, totaling ₹160 before optional fees.
            </p>

            {/* Controls */}
            <div className="rounded-2xl surface-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl bg-[#F1F1EC] dark:bg-[#181F27] p-1">
                  {(['shared_cab', 'private_carpool'] as RideMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDemoMode(m)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        demoMode === m
                          ? 'bg-white dark:bg-[#0A0D11] text-[#101418] dark:text-white shadow-sm'
                          : 'text-[#525B65] dark:text-[#98A2AE]'
                      }`}
                    >
                      {m === 'shared_cab' ? 'Cab ₹20/km' : 'Carpool ₹10/km'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleLoadExactExample}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Reset 8 km demo
                </button>
              </div>

              <label className="block space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">Passenger A solo corridor</span>
                  <span className="font-mono font-semibold tabular-nums">{soloAKm} km</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={0.5}
                  value={soloAKm}
                  onChange={(e) => setSoloAKm(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>

              <label className="block space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">Shared stretch (split 50/50)</span>
                  <span className="font-mono font-semibold tabular-nums">{sharedKm} km</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={12}
                  step={0.5}
                  value={sharedKm}
                  onChange={(e) => setSharedKm(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>

              <label className="block space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">Passenger B solo extension</span>
                  <span className="font-mono font-semibold tabular-nums">{soloBKm} km</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={0.5}
                  value={soloBKm}
                  onChange={(e) => setSoloBKm(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>

              <label className="block space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">Passenger B detour (billed only to B)</span>
                  <span className="font-mono font-semibold tabular-nums">{detourBKm} km</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.5}
                  value={detourBKm}
                  onChange={(e) => setDetourBKm(Number(e.target.value))}
                  className="w-full accent-amber-600 cursor-pointer"
                />
              </label>

              <div className="pt-3 border-t border-black/8 dark:border-white/8 space-y-2.5">
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span>Optional platform fee (3%)</span>
                  <input
                    type="checkbox"
                    checked={includePlatformFee}
                    onChange={(e) => setIncludePlatformFee(e.target.checked)}
                    className="accent-emerald-600 w-4 h-4 rounded cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span>Driver pooling incentive (10% of savings)</span>
                  <input
                    type="checkbox"
                    checked={includeDriverIncentive}
                    onChange={(e) => setIncludeDriverIncentive(e.target.checked)}
                    className="accent-emerald-600 w-4 h-4 rounded cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl surface-card p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-5 border-b border-black/8 dark:border-white/8">
              <div>
                <h3 className="font-display text-lg font-bold tracking-tight">
                  Live Segment Ledger
                </h3>
                <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-0.5">
                  Passenger pre-fee fares always equal total trip route cost
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-[#707A85] dark:text-[#7E8995]">Total before fees</p>
                <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatINR(demoBreakdown.totalBeforeFees, 2)}
                </p>
              </div>
            </div>
            <FareBreakdownPanel breakdown={demoBreakdown} showComparisonChart />
          </div>
        </div>
      </section>

      {/* Benefits & Community Impact */}
      <section className="border-t border-black/8 dark:border-white/8 bg-white dark:bg-[#0E1217]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <h2 className="font-display text-3xl font-bold tracking-[-0.025em] text-balance">
                Lower fares and fewer solo cars on Mumbai roads
              </h2>
              <div className="space-y-5">
                {[
                  {
                    icon: Users,
                    title: 'Community-first pooling',
                    desc: 'Daily riders on identical corridors verify profiles and split fuel fairly.',
                  },
                  {
                    icon: Shield,
                    title: 'Simulated verification & audit',
                    desc: 'Admin console approves driver profiles before rides go live, with full lifecycle logs.',
                  },
                  {
                    icon: Leaf,
                    title: 'Measurable emissions savings',
                    desc: CO2_ASSUMPTIONS.note,
                  },
                  {
                    icon: Clock,
                    title: 'Zero duplicate or overbooking',
                    desc: 'Seat counts update atomically when drivers accept or passengers cancel requests.',
                  },
                ].map((item) => (
                  <div key={item.title} className="flex items-start gap-4">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                      <item.icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="text-xs text-[#525B65] dark:text-[#98A2AE] leading-[1.6] mt-0.5">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl surface-card p-6 sm:p-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
                <div>
                  <h3 className="font-display text-base font-bold tracking-tight">
                    Illustrative Mumbai Pilot Impact (Demo Data)
                  </h3>
                  <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-0.5">
                    Projected community fare savings (₹) across 6 months
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  ₹2,38,000 saved · 2,043 kg CO₂
                </span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={MONTHLY_IMPACT_DATA}>
                    <defs>
                      <linearGradient id="emeraldArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(16,20,24,0.08)'}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 12, fill: theme === 'dark' ? '#98A2AE' : '#525B65' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => `₹${v / 1000}k`}
                      tick={{ fontSize: 11, fill: theme === 'dark' ? '#98A2AE' : '#525B65' }}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                    />
                    <Tooltip
                      formatter={(val, name) => [
                        name === 'savedINR'
                          ? formatINR(Number(val ?? 0))
                          : `${val ?? 0} kg CO₂`,
                        name === 'savedINR' ? 'Fare saved' : 'CO₂ avoided',
                      ]}
                      contentStyle={{
                        backgroundColor: theme === 'dark' ? '#161C24' : '#FFFFFF',
                        borderColor: theme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(16,20,24,0.1)',
                        color: theme === 'dark' ? '#F3F5F7' : '#101418',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="savedINR"
                      stroke="#059669"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#emeraldArea)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Conversion Banner */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
        <div className="relative overflow-hidden rounded-3xl bg-[#101418] dark:bg-[#141A22] text-white p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8 border border-white/10 shadow-2xl shadow-black/15">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl"
          />
          <div className="relative max-w-xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em]">
              Experience the full workflow live
            </h2>
            <p className="mt-2.5 text-sm text-white/75 leading-relaxed">
              Switch effortlessly between Passenger, Driver, and Admin roles with persistent browser storage and preloaded Mumbai demo corridors.
            </p>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-white/75">
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                No API keys required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Simulated verification labelled
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Survives page refresh
              </span>
            </div>
          </div>
          <div className="relative flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openDashboardAs('passenger', 'find')}
              className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0A0D11] text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              Launch Passenger View
            </button>
            <button
              type="button"
              onClick={() => openDashboardAs('admin', 'verify')}
              className="px-6 py-3 rounded-xl border border-white/20 hover:bg-white/10 text-white text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              Open Admin Console
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-black/8 dark:border-white/8 py-12">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <BrandLogo size={26} />
            <p className="mt-2 text-xs text-[#525B65] dark:text-[#98A2AE]">
              Ride Together. Pay Fairly. — Prototype built with fictional Mumbai demo data.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#525B65] dark:text-[#98A2AE]">
            <button
              type="button"
              onClick={() => openDashboardAs('passenger', 'find')}
              className="hover:text-[#101418] dark:hover:text-white transition-colors cursor-pointer"
            >
              Passenger
            </button>
            <button
              type="button"
              onClick={() => openDashboardAs('driver', 'offer')}
              className="hover:text-[#101418] dark:hover:text-white transition-colors cursor-pointer"
            >
              Driver
            </button>
            <button
              type="button"
              onClick={() => openDashboardAs('admin', 'verify')}
              className="hover:text-[#101418] dark:hover:text-white transition-colors cursor-pointer"
            >
              Admin
            </button>
            <ThemeToggle compact />
          </div>
        </div>
      </footer>
    </div>
  );
}
