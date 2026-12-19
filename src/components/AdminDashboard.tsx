import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, ShieldAlert, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CO2_ASSUMPTIONS, RIDE_MODE_META } from '../types';
import { formatINR } from '../engines/fareEngine';

export function AdminDashboard() {
  const { db, verifyDriver, dashboardTab, theme, supabaseEnabled } = useApp();

  const drivers = useMemo(
    () => db.users.filter((u) => u.role === 'driver'),
    [db.users]
  );

  const stats = useMemo(() => {
    const verifiedDrivers = drivers.filter((d) => d.verificationStatus === 'verified').length;
    const totalSaved = db.requests
      .filter((r) => r.status === 'accepted')
      .reduce((acc, r) => acc + r.estimatedSavings, 0);
    const sharedKm = db.requests
      .filter((r) => r.status === 'accepted')
      .reduce((acc, r) => acc + r.sharedDistanceKm, 0);
    const co2Kg = Number((sharedKm * CO2_ASSUMPTIONS.avgSedanKgPerKm).toFixed(2));
    return { verifiedDrivers, totalSaved, sharedKm, co2Kg };
  }, [drivers, db.requests]);

  const modeCounts = useMemo(() => {
    const map: Record<string, number> = {
      'Personal': 0,
      'Shared': 0,
      'Carpool': 0,
    };
    db.rides.forEach((r) => {
      map[RIDE_MODE_META[r.mode].shortLabel] = (map[RIDE_MODE_META[r.mode].shortLabel] || 0) + 1;
    });
    return Object.entries(map).map(([mode, count]) => ({ mode, count }));
  }, [db.rides]);

  return (
    <div className="space-y-8 animate-enter">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em]">
            {dashboardTab === 'monitor'
              ? 'Live Rides Monitor'
              : dashboardTab === 'impact'
                ? 'Community Impact'
                : 'Admin Verification Console'}
          </h1>
          <p className="mt-1 text-sm text-[#525B65] dark:text-[#98A2AE]">
            Simulated driver verification workflow, registered users, and ride status monitoring.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
          <ShieldAlert className="w-4 h-4" />
          {supabaseEnabled ? 'Simulated verification (Supabase)' : 'Simulated verification mode (demo data)'}
        </span>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl surface-card divide-y lg:divide-y-0 lg:divide-x divide-black/8 dark:divide-white/8">
        <div className="p-6">
          <p className="text-xs font-medium text-[#707A85] dark:text-[#7E8995]">Registered Users</p>
          <p className="mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums">
            {db.users.length}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#707A85] dark:text-[#7E8995]">Verified Drivers</p>
          <p className="mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums text-emerald-700 dark:text-emerald-400">
            {stats.verifiedDrivers} <span className="text-base font-medium text-[#707A85]">/ {drivers.length}</span>
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#707A85] dark:text-[#7E8995]">Commuter Savings</p>
          <p className="mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums">
            {formatINR(stats.totalSaved)}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#707A85] dark:text-[#7E8995]">Est. CO₂ Avoided</p>
          <p className="mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums">
            {stats.co2Kg} <span className="text-base font-medium text-[#707A85]">kg</span>
          </p>
        </div>
      </div>

      {/* Driver Verification Table */}
      <div className="rounded-2xl surface-card overflow-hidden">
        <div className="px-6 py-5 border-b border-black/8 dark:border-white/8">
          <h2 className="font-display text-base font-bold tracking-tight">
            Driver Verification Queue (Simulated)
          </h2>
          <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-0.5">
            Approve drivers before they can publish rides in the Driver Dashboard.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/8 dark:border-white/8 text-left text-[11px] text-[#707A85] dark:text-[#7E8995]">
                <th className="py-3 px-6 font-medium">Driver</th>
                <th className="py-3 px-4 font-medium">Vehicle</th>
                <th className="py-3 px-4 font-medium">Rating</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-6 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6 dark:divide-white/6 text-xs">
              {drivers.map((d) => (
                <tr key={d.id} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors">
                  <td className="py-4 px-6">
                    <p className="font-semibold text-[#101418] dark:text-[#F3F5F7]">{d.name}</p>
                    <p className="text-[#707A85] dark:text-[#7E8995] mt-0.5">{d.email}</p>
                  </td>
                  <td className="py-4 px-4 text-[#525B65] dark:text-[#98A2AE]">
                    {d.vehicleModel || '—'} · {d.vehiclePlate || '—'}
                  </td>
                  <td className="py-4 px-4 font-mono tabular-nums">{d.rating.toFixed(1)} ★</td>
                  <td className="py-4 px-4 capitalize font-semibold">
                    <span
                      className={
                        d.verificationStatus === 'verified'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : d.verificationStatus === 'rejected'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }
                    >
                      {d.verificationStatus}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-right">
                    <div className="inline-flex items-center gap-2">
                      {d.verificationStatus !== 'verified' && (
                        <button
                          type="button"
                          onClick={() => verifyDriver(d.id, 'verified')}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Verify
                        </button>
                      )}
                      {d.verificationStatus !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => verifyDriver(d.id, 'rejected')}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg border border-black/12 dark:border-white/12 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 font-semibold transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ride Status Monitor + Mode Distribution Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-2xl surface-card overflow-hidden">
          <div className="px-6 py-5 border-b border-black/8 dark:border-white/8">
            <h2 className="font-display text-base font-bold tracking-tight">All Corridor Rides</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-black/8 dark:border-white/8 text-left text-[11px] text-[#707A85] dark:text-[#7E8995]">
                  <th className="py-3 px-6 font-medium">Route</th>
                  <th className="py-3 px-4 font-medium">Driver</th>
                  <th className="py-3 px-4 font-medium">Mode</th>
                  <th className="py-3 px-4 font-medium text-right">Seats</th>
                  <th className="py-3 px-6 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6 dark:divide-white/6 tabular-nums">
                {db.rides.map((r) => (
                  <tr key={r.id} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-6 font-semibold">
                      {r.pickup.name} → {r.destination.name}
                    </td>
                    <td className="py-3.5 px-4 text-[#525B65] dark:text-[#98A2AE]">
                      {r.driverName}
                    </td>
                    <td className="py-3.5 px-4 text-[#525B65] dark:text-[#98A2AE]">
                      {RIDE_MODE_META[r.mode].shortLabel}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono">
                      {r.availableSeats}/{r.totalSeats}
                    </td>
                    <td className="py-3.5 px-6 text-right capitalize font-semibold">
                      <span
                        className={
                          r.status === 'completed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : r.status === 'in_progress'
                              ? 'text-sky-700 dark:text-sky-400'
                              : 'text-[#525B65] dark:text-[#98A2AE]'
                        }
                      >
                        {r.status.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-4 rounded-2xl surface-card p-6">
          <h2 className="font-display text-base font-bold tracking-tight">Rides by Mode</h2>
          <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-1 mb-5 leading-relaxed">
            {CO2_ASSUMPTIONS.note}
          </p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modeCounts}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(16,20,24,0.08)'}
                  vertical={false}
                />
                <XAxis
                  dataKey="mode"
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#98A2AE' : '#525B65' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#98A2AE' : '#525B65' }}
                  axisLine={false}
                  tickLine={false}
                  width={28}
                />
                <Tooltip
                  cursor={{ fill: theme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(16,20,24,0.04)' }}
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#161C24' : '#FFFFFF',
                    borderColor: theme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(16,20,24,0.1)',
                    color: theme === 'dark' ? '#F3F5F7' : '#101418',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Registered Users Directory */}
      <div className="rounded-2xl surface-card overflow-hidden">
        <div className="px-6 py-5 border-b border-black/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold tracking-tight">
              Registered Users Directory
            </h2>
            <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-0.5">
              {supabaseEnabled
                ? 'Live registered accounts stored in Supabase profiles.'
                : 'Includes fictional demo profiles and any newly registered accounts stored locally.'}
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#525B65] dark:text-[#98A2AE] tabular-nums">
            {db.users.length} total users
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-black/8 dark:border-white/8 text-left text-[11px] text-[#707A85] dark:text-[#7E8995]">
                <th className="py-3 px-6 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Joined</th>
                <th className="py-3 px-6 font-medium text-right">Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6 dark:divide-white/6 tabular-nums">
              {db.users.map((u) => (
                <tr key={u.id} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors">
                  <td className="py-3.5 px-6 font-semibold text-[#101418] dark:text-[#F3F5F7]">
                    {u.name}
                  </td>
                  <td className="py-3.5 px-4 capitalize text-[#525B65] dark:text-[#98A2AE]">
                    {u.role}
                  </td>
                  <td className="py-3.5 px-4 text-[#525B65] dark:text-[#98A2AE]">
                    {u.email}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[#707A85] dark:text-[#7E8995]">
                    {u.joinedAt}
                  </td>
                  <td className="py-3.5 px-6 text-right font-medium text-[#525B65] dark:text-[#98A2AE]">
                    {u.isDemo ? 'Demo' : 'Registered'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
