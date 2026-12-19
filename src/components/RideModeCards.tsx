import React from 'react';
import { ArrowUpRight, Car, ShieldCheck, Users } from 'lucide-react';
import { RIDE_MODE_META, RideMode } from '../types';
import { formatINR } from '../engines/fareEngine';

interface RideModeCardsProps {
  selectedMode?: RideMode | 'all';
  onSelectMode?: (mode: RideMode) => void;
  sampleDistanceKm?: number;
}

const MODE_ORDER: RideMode[] = ['personal_cab', 'shared_cab', 'private_carpool'];

export function RideModeCards({
  selectedMode,
  onSelectMode,
  sampleDistanceKm = 12,
}: RideModeCardsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {MODE_ORDER.map((mode) => {
        const meta = RIDE_MODE_META[mode];
        const soloPrice = sampleDistanceKm * RIDE_MODE_META.personal_cab.ratePerKm;
        const estimatedPrice =
          mode === 'personal_cab'
            ? soloPrice
            : mode === 'shared_cab'
              ? Math.round(soloPrice * 0.54)
              : Math.round(sampleDistanceKm * meta.ratePerKm * 0.58);
        const savings = Math.max(0, soloPrice - estimatedPrice);
        const isActive = selectedMode === mode;

        const Icon =
          mode === 'personal_cab'
            ? Car
            : mode === 'shared_cab'
              ? Users
              : ShieldCheck;

        return (
          <button
            key={mode}
            type="button"
            onClick={() => onSelectMode?.(mode)}
            className={`group text-left rounded-2xl overflow-hidden flex flex-col cursor-pointer surface-card surface-card-hover ${
              isActive
                ? 'border-emerald-600 ring-2 ring-emerald-600/20'
                : 'hover:border-emerald-600/45'
            }`}
          >
            <div className="relative h-48 w-full overflow-hidden bg-[#EAECEF] dark:bg-[#181F27]">
              <img
                src={meta.imageUrl}
                alt={meta.label}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A0D11]/80 via-[#0A0D11]/20 to-transparent" />
              <div className="absolute bottom-3.5 left-5 right-5 flex items-end justify-between text-white">
                <div>
                  <span className="inline-flex items-center gap-2 font-display font-bold text-lg tracking-tight">
                    <Icon className="w-4 h-4 text-emerald-400" />
                    {meta.label}
                  </span>
                </div>
                <span className="font-mono text-xs font-medium tabular-nums text-white/90">
                  {formatINR(meta.ratePerKm)}/km
                </span>
              </div>
            </div>

            <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
              <p className="text-sm text-[#525B65] dark:text-[#98A2AE] leading-[1.6]">
                {meta.description}
              </p>

              <div className="pt-4 border-t border-black/8 dark:border-white/8 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] text-[#707A85] dark:text-[#7E8995]">
                    Est. {sampleDistanceKm} km fare
                  </p>
                  <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-[#101418] dark:text-[#F3F5F7] mt-0.5">
                    {formatINR(estimatedPrice)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#707A85] dark:text-[#7E8995]">
                    Up to {meta.defaultSeats} seats
                  </p>
                  <p className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                    {savings > 0 ? `Save ${formatINR(savings)}` : 'Direct solo'}
                    <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </p>
                </div>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
