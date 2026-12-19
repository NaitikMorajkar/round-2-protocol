import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2 } from 'lucide-react';
import { TripFareBreakdown } from '../types';
import { formatINR } from '../engines/fareEngine';
import { useApp } from '../context/AppContext';

interface FareBreakdownPanelProps {
  breakdown: TripFareBreakdown;
  highlightPassengerId?: string;
  showComparisonChart?: boolean;
}

export function FareBreakdownPanel({
  breakdown,
  highlightPassengerId,
  showComparisonChart = true,
}: FareBreakdownPanelProps) {
  const { theme } = useApp();
  const passengerSumBeforeFees = breakdown.passengers.reduce(
    (acc, p) => acc + p.subtotalBeforeFees,
    0
  );
  const sumDiff = Math.abs(passengerSumBeforeFees - breakdown.totalBeforeFees);

  const chartData = breakdown.passengers.map((p) => ({
    name: p.label,
    Solo: Number(p.soloReferenceFare.toFixed(0)),
    RideSync: Number(p.totalPayable.toFixed(0)),
    isHighlight: p.passengerId === highlightPassengerId,
  }));

  const soloSegmentColors = ['#334155', '#0284C7', '#475569'];

  return (
    <div className="space-y-6">
      {/* Visual proportional segment strip */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2.5">
          <span className="font-semibold text-[#101418] dark:text-[#F3F5F7]">
            Road segment split ({breakdown.totalRouteKm.toFixed(1)} km total)
          </span>
          <div className="flex items-center gap-3 text-[11px] text-[#525B65] dark:text-[#98A2AE]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
              Shared
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-700" />
              Solo
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-600" />
              Detour
            </span>
            <span className="font-mono font-medium tabular-nums text-[#101418] dark:text-[#F3F5F7]">
              {formatINR(breakdown.ratePerKm)}/km
            </span>
          </div>
        </div>

        <div className="flex w-full h-11 rounded-xl overflow-hidden border border-black/10 dark:border-white/10 shadow-inner bg-black/[0.03] dark:bg-white/[0.03]">
          {breakdown.segments.map((seg, idx) => {
            const widthPct =
              breakdown.totalRouteKm > 0
                ? (seg.distanceKm / breakdown.totalRouteKm) * 100
                : 0;
            const bg = seg.isDetour
              ? '#D97706'
              : seg.occupants.length > 1
                ? '#059669'
                : soloSegmentColors[idx % soloSegmentColors.length];
            return (
              <div
                key={seg.id}
                style={{ width: `${Math.max(widthPct, 7)}%`, backgroundColor: bg }}
                title={`${seg.label}: ${seg.distanceKm} km · ${formatINR(seg.segmentCost)} split ${seg.occupants.length} ways`}
                className="flex flex-col items-center justify-center text-[11px] font-mono font-semibold text-white px-1.5 truncate border-r border-white/25 last:border-r-0 transition-all duration-300"
              >
                <span className="leading-none">{seg.distanceKm.toFixed(1)} km</span>
                {widthPct >= 18 && (
                  <span className="text-[9px] font-normal text-white/80 leading-tight mt-0.5">
                    {seg.occupants.length > 1 ? `÷${seg.occupants.length}` : seg.isDetour ? 'detour' : 'solo'}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-3 divide-y divide-black/6 dark:divide-white/6">
          {breakdown.segments.map((seg) => (
            <div
              key={seg.id}
              className="flex items-center justify-between text-xs py-2"
            >
              <div className="min-w-0 pr-3">
                <span className="font-medium text-[#101418] dark:text-[#F3F5F7]">
                  {seg.label}
                </span>
                <span className="text-[#707A85] dark:text-[#7E8995] ml-2">
                  {seg.occupants.length === 1
                    ? seg.isDetour
                      ? 'Detour · sole rider'
                      : 'Solo segment'
                    : `Shared by ${seg.occupants.length}`}
                </span>
              </div>
              <div className="font-mono tabular-nums text-right whitespace-nowrap shrink-0 text-[#101418] dark:text-[#F3F5F7]">
                {seg.distanceKm.toFixed(1)} km · {formatINR(seg.segmentCost, 2)}
                {seg.occupants.length > 1 && (
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                    {' '}
                    ({formatINR(seg.costPerOccupant, 2)} ea)
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Passenger-by-passenger transparent ledger */}
      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-black/10 dark:border-white/10 text-left text-[11px] text-[#707A85] dark:text-[#7E8995]">
              <th className="py-2.5 pr-3 font-medium">Rider</th>
              <th className="py-2.5 px-2 font-medium text-right">Shared</th>
              <th className="py-2.5 px-2 font-medium text-right">Solo</th>
              <th className="py-2.5 px-2 font-medium text-right">Detour</th>
              <th className="py-2.5 px-2 font-medium text-right">Pre-fee</th>
              <th className="py-2.5 px-2 font-medium text-right">Fees</th>
              <th className="py-2.5 px-2 font-medium text-right">Payable</th>
              <th className="py-2.5 pl-2 font-medium text-right">Saved</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {breakdown.passengers.map((p) => {
              const isHighlighted = highlightPassengerId === p.passengerId;
              const fees = p.platformFee + p.driverIncentiveShare;
              return (
                <tr
                  key={p.passengerId}
                  className={`border-b border-black/6 dark:border-white/6 transition-colors ${
                    isHighlighted
                      ? 'bg-emerald-50/75 dark:bg-emerald-950/30 font-medium'
                      : 'hover:bg-black/[0.015] dark:hover:bg-white/[0.02]'
                  }`}
                >
                  <td className="py-3 pr-3 text-[#101418] dark:text-[#F3F5F7] font-semibold">
                    {p.label}
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-[#525B65] dark:text-[#98A2AE]">
                    {p.sharedDistanceKm.toFixed(1)} km
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-[#525B65] dark:text-[#98A2AE]">
                    {p.soloDistanceKm.toFixed(1)} km
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-[#525B65] dark:text-[#98A2AE]">
                    {p.detourDistanceKm.toFixed(1)} km
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-[#101418] dark:text-[#F3F5F7]">
                    {formatINR(p.subtotalBeforeFees, 2)}
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-[#707A85] dark:text-[#7E8995]">
                    {formatINR(fees, 2)}
                  </td>
                  <td className="py-3 px-2 text-right font-mono font-bold text-[#101418] dark:text-[#F3F5F7]">
                    {formatINR(p.totalPayable, 2)}
                  </td>
                  <td className="py-3 pl-2 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {p.netSavings >= 0
                      ? formatINR(p.netSavings, 2)
                      : `-${formatINR(Math.abs(p.netSavings), 2)}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="font-semibold text-[#101418] dark:text-[#F3F5F7] bg-[#F8F8F5] dark:bg-white/[0.02]">
              <td className="py-3 pl-2 pr-3 rounded-l-lg">Trip Total</td>
              <td
                colSpan={3}
                className="py-3 px-2 text-right text-[11px] font-normal text-emerald-700 dark:text-emerald-400"
              >
                {sumDiff < 0.01 && (
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Exact pre-fee reconciliation
                  </span>
                )}
              </td>
              <td className="py-3 px-2 text-right font-mono font-bold">
                {formatINR(breakdown.totalBeforeFees, 2)}
              </td>
              <td className="py-3 px-2 text-right font-mono">
                {formatINR(breakdown.totalPlatformFee + breakdown.totalDriverIncentive, 2)}
              </td>
              <td className="py-3 px-2 text-right font-mono font-bold">
                {formatINR(breakdown.totalCollectible, 2)}
              </td>
              <td className="py-3 pl-2 pr-2 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400 rounded-r-lg">
                {formatINR(breakdown.totalPoolingSavings, 2)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Recharts Solo vs RideSync comparison */}
      {showComparisonChart && chartData.length > 0 && (
        <div className="pt-2">
          <div className="flex items-center justify-between text-[11px] text-[#707A85] dark:text-[#7E8995] mb-2">
            <span>Solo reference fare vs RideSync pooled fare</span>
            <span className="inline-flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-400/70" />
                Solo
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
                RideSync
              </span>
            </span>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barGap={8}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(16,20,24,0.08)'}
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: theme === 'dark' ? '#98A2AE' : '#525B65' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `₹${v}`}
                  tick={{ fontSize: 11, fill: theme === 'dark' ? '#98A2AE' : '#525B65' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  cursor={{ fill: theme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(16,20,24,0.04)' }}
                  formatter={(val, name) => [`₹${Number(val ?? 0).toFixed(0)}`, name]}
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#161C24' : '#FFFFFF',
                    borderColor: theme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(16,20,24,0.1)',
                    color: theme === 'dark' ? '#F3F5F7' : '#101418',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Solo" fill={theme === 'dark' ? '#475569' : '#CBD5E1'} radius={[6, 6, 0, 0]} maxBarSize={42} />
                <Bar dataKey="RideSync" radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {chartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.isHighlight ? '#047857' : '#10B981'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
