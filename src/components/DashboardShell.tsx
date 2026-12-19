import React, { useState } from 'react';
import {
  Activity,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Home,
  LayoutDashboard,
  Leaf,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  PlayCircle,
  RotateCcw,
  ShieldCheck,
  UserCog,
  X,
} from 'lucide-react';
import { DashboardTab, useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { PassengerDashboard } from './PassengerDashboard';
import { DriverDashboard } from './DriverDashboard';
import { AdminDashboard } from './AdminDashboard';

interface NavItem {
  tab: DashboardTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PASSENGER_NAV: NavItem[] = [
  { tab: 'find', label: 'Find Ride', icon: Compass },
  { tab: 'active', label: 'Active Trip', icon: Activity },
  { tab: 'overview', label: 'Savings', icon: LayoutDashboard },
  { tab: 'history', label: 'History', icon: Clock },
];

const DRIVER_NAV: NavItem[] = [
  { tab: 'offer', label: 'Create Ride', icon: Car },
  { tab: 'requests', label: 'Requests & Trips', icon: Activity },
  { tab: 'history', label: 'History', icon: Clock },
];

const ADMIN_NAV: NavItem[] = [
  { tab: 'verify', label: 'Verification', icon: ShieldCheck },
  { tab: 'monitor', label: 'Rides Monitor', icon: Activity },
  { tab: 'impact', label: 'CO₂ Impact', icon: Leaf },
];

export function DashboardShell({
  onOpenAuth,
  onOpenDemoGuide,
}: {
  onOpenAuth: () => void;
  onOpenDemoGuide?: () => void;
}) {
  const {
    currentUser,
    supabaseEnabled,
    isAuthenticated,
    authLoading,
    profileLoaded,
    syncError,
    retrySync,
    signOut,
    setView,
    dashboardTab,
    setDashboardTab,
    switchRoleDemo,
    resetDemoData,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems =
    currentUser.role === 'driver'
      ? DRIVER_NAV
      : currentUser.role === 'admin'
        ? ADMIN_NAV
        : PASSENGER_NAV;

  const initials = currentUser.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between">
      <div>
        <div className="h-16 px-4 flex items-center justify-between border-b border-black/8 dark:border-white/8">
          <button
            type="button"
            onClick={() => setView('landing')}
            className="cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-600 rounded-md"
          >
            <BrandLogo showWordmark={!collapsed} />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#525B65] dark:text-[#98A2AE] transition-colors cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Role switcher for rapid hackathon demo (hidden under live Supabase Auth) */}
        {!collapsed && !supabaseEnabled && (
          <div className="px-3.5 pt-5 pb-2">
            <p className="text-[11px] font-medium text-[#707A85] dark:text-[#7E8995] px-1 mb-2">
              Workspace Role
            </p>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F1F1EC] dark:bg-[#181F27]">
              {(['passenger', 'driver', 'admin'] as UserRole[]).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    switchRoleDemo(role);
                    setMobileOpen(false);
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold capitalize transition-all cursor-pointer ${
                    currentUser.role === role
                      ? 'bg-white dark:bg-[#0A0D11] text-[#101418] dark:text-white shadow-sm'
                      : 'text-[#525B65] dark:text-[#98A2AE] hover:text-[#101418] dark:hover:text-white'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>
        )}

        <nav className="px-3.5 py-3 space-y-1" aria-label="Dashboard navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = dashboardTab === item.tab;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => {
                  setDashboardTab(item.tab);
                  setMobileOpen(false);
                }}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-500/12 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-semibold'
                    : 'text-[#525B65] dark:text-[#98A2AE] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-[#101418] dark:hover:text-white'
                } ${collapsed ? 'justify-center' : ''}`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-emerald-600 dark:text-emerald-400' : ''
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom utilities */}
      <div className="p-3.5 border-t border-black/8 dark:border-white/8 space-y-1.5">
        {onOpenDemoGuide && (
          <button
            type="button"
            onClick={() => {
              onOpenDemoGuide();
              setMobileOpen(false);
            }}
            title={collapsed ? '2-Min Demo Guide' : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors cursor-pointer ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <PlayCircle className="w-4 h-4 shrink-0" />
            {!collapsed && <span>2-Min Demo Guide</span>}
          </button>
        )}

        <button
          type="button"
          onClick={() => setView('landing')}
          title={collapsed ? 'Back to Home' : undefined}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-[#525B65] dark:text-[#98A2AE] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-[#101418] dark:hover:text-white transition-colors cursor-pointer ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <Home className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Back to Home</span>}
        </button>

        <button
          type="button"
          onClick={onOpenAuth}
          title={collapsed ? currentUser.name : undefined}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors cursor-pointer ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <span className="w-7 h-7 rounded-full bg-[#101418] dark:bg-emerald-500 text-white dark:text-[#0A0D11] text-[10px] font-bold flex items-center justify-center shrink-0">
            {initials}
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-[#101418] dark:text-[#F3F5F7] truncate">
                {currentUser.name}
              </span>
              <span className="block text-[10px] text-[#707A85] dark:text-[#7E8995] capitalize truncate">
                {supabaseEnabled
                  ? isAuthenticated
                    ? `${currentUser.role} · Account`
                    : 'Not signed in'
                  : `${currentUser.role} · Switch user`}
              </span>
            </span>
          )}
          {!collapsed && <UserCog className="w-3.5 h-3.5 text-[#707A85] shrink-0" />}
        </button>

        {!collapsed && (
          <div className="flex items-center justify-between gap-2 pt-1.5 px-0.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={resetDemoData}
              title={supabaseEnabled ? 'Refresh live records' : 'Reset fictional demo data'}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-black/10 dark:border-white/10 text-[11px] font-medium text-[#525B65] dark:text-[#98A2AE] hover:text-[#101418] dark:hover:text-white hover:bg-[#F1F1EC] dark:hover:bg-[#181F27] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              {supabaseEnabled ? 'Sync' : 'Reset'}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F8F5] dark:bg-[#0A0D11] text-[#101418] dark:text-[#F3F5F7]">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-black/8 dark:border-white/8 bg-white dark:bg-[#0E1217] sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-[74px]' : 'w-[264px]'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[272px] bg-white dark:bg-[#0E1217] h-full border-r border-black/10 dark:border-white/10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 border-b border-black/8 dark:border-white/8 bg-[#F8F8F5]/88 dark:bg-[#0A0D11]/88 backdrop-blur-lg flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-black/10 dark:border-white/15 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-[#525B65] dark:text-[#98A2AE] truncate">
              <span className="font-semibold text-[#101418] dark:text-[#F3F5F7] capitalize">
                {supabaseEnabled && !isAuthenticated ? 'Guest' : currentUser.role}
              </span>
              <span aria-hidden="true">/</span>
              <span className="truncate">
                {supabaseEnabled && !isAuthenticated ? 'Sign in required' : currentUser.name}
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline truncate">
                {supabaseEnabled
                  ? 'Live account'
                  : currentUser.isDemo
                    ? 'Demo profile'
                    : 'Registered account'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {supabaseEnabled ? (
              isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-black/10 dark:border-white/12 bg-white dark:bg-[#11161C] text-xs font-semibold hover:bg-[#F1F1EC] dark:hover:bg-[#181F27] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-3.5 py-2 rounded-xl border border-black/10 dark:border-white/12 bg-white dark:bg-[#11161C] text-xs font-semibold hover:bg-[#F1F1EC] dark:hover:bg-[#181F27] transition-colors cursor-pointer whitespace-nowrap"
              >
                Switch User
              </button>
            )}
            <div className="hidden sm:block">
              <ThemeToggle compact />
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 animate-enter">
          {supabaseEnabled && authLoading ? (
            <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-sm text-[#525B65] dark:text-[#98A2AE]">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              <span>Checking your session…</span>
            </div>
          ) : supabaseEnabled && !isAuthenticated ? (
            <div className="max-w-md mx-auto my-16 p-8 rounded-2xl surface-card text-center space-y-4">
              <h2 className="font-display text-xl font-bold tracking-tight">
                Sign in to continue
              </h2>
              <p className="text-sm text-[#525B65] dark:text-[#98A2AE] leading-relaxed">
                This workspace is connected to Supabase. Sign in or create a Passenger or Driver account to search rides, publish trips, and track live routes.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-all cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Sign In / Register
              </button>
            </div>
          ) : supabaseEnabled && !profileLoaded && syncError ? (
            <div className="max-w-lg mx-auto my-14 p-8 rounded-2xl surface-card space-y-4">
              <h2 className="font-display text-xl font-bold tracking-tight">
                Couldn&apos;t load your Supabase profile
              </h2>
              <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-4 py-3 break-words">
                {syncError}
              </p>
              <ul className="list-disc pl-5 text-xs text-[#525B65] dark:text-[#98A2AE] space-y-1.5 leading-relaxed">
                <li>
                  Run the full <code className="font-mono text-[#101418] dark:text-white">supabase-schema.sql</code> script inside your Supabase <strong>SQL Editor</strong> so all 7 tables and policies exist.
                </li>
                <li>
                  If your account was created before running the SQL script, re-run the updated <code className="font-mono text-[#101418] dark:text-white">supabase-schema.sql</code> (or sign out and register again).
                </li>
              </ul>
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => void retrySync()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retry Sync
                </button>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 hover:bg-[#F1F1EC] dark:hover:bg-[#181F27] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : supabaseEnabled && !profileLoaded ? (
            <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-sm text-[#525B65] dark:text-[#98A2AE]">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              <span>Loading your profile and rides…</span>
            </div>
          ) : currentUser.role === 'driver' ? (
            <DriverDashboard />
          ) : currentUser.role === 'admin' ? (
            <AdminDashboard />
          ) : (
            <PassengerDashboard />
          )}
        </main>
      </div>
    </div>
  );
}
