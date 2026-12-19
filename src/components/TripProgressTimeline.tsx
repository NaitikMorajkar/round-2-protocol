import React from 'react';
import { Check } from 'lucide-react';
import { TripStatus } from '../types';

interface TripProgressTimelineProps {
  status: TripStatus;
  hasAcceptedRequest?: boolean;
  hasRated?: boolean;
}

const STEPS = [
  { key: 'scheduled', label: 'Booked' },
  { key: 'accepted', label: 'Matched' },
  { key: 'in_progress', label: 'En Route' },
  { key: 'completed', label: 'Completed' },
  { key: 'rated', label: 'Rated' },
];

export function TripProgressTimeline({
  status,
  hasAcceptedRequest = true,
  hasRated = false,
}: TripProgressTimelineProps) {
  let activeIndex = 0;
  if (status === 'scheduled' && hasAcceptedRequest) activeIndex = 1;
  if (status === 'in_progress') activeIndex = 2;
  if (status === 'completed') activeIndex = hasRated ? 4 : 3;

  if (status === 'cancelled') {
    return (
      <div className="text-xs font-semibold text-red-600 dark:text-red-400">
        Trip cancelled
      </div>
    );
  }

  return (
    <div className="w-full py-1" aria-label="Trip progress timeline">
      <div className="flex items-center justify-between">
        {STEPS.map((step, idx) => {
          const isDone = idx < activeIndex || (idx === 4 && hasRated);
          const isCurrent = idx === activeIndex && !hasRated;
          return (
            <React.Fragment key={step.key}>
              <div className="flex flex-col items-center gap-2 min-w-[54px]">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold transition-all duration-300 ${
                    isDone
                      ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                      : isCurrent
                        ? 'bg-[#101418] dark:bg-emerald-500 text-white dark:text-[#0A0D11] ring-4 ring-emerald-500/20'
                        : 'bg-[#ECECE6] dark:bg-[#1E2630] text-[#525B65] dark:text-[#98A2AE]'
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : idx + 1}
                </div>
                <span
                  className={`text-[11px] tracking-tight whitespace-nowrap ${
                    isDone || isCurrent
                      ? 'font-semibold text-[#101418] dark:text-[#F3F5F7]'
                      : 'text-[#707A85] dark:text-[#7E8995]'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <div className="flex-1 h-[2px] -mt-5 mx-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-500"
                    style={{ width: idx < activeIndex ? '100%' : '0%' }}
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
