import React from 'react';
import { ArrowRight, PlayCircle, RotateCcw, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface DemoGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function DemoGuideModal({ open, onClose }: DemoGuideModalProps) {
  const { setView, openDashboardAs, resetDemoData } = useApp();

  if (!open) return null;

  const steps = [
    {
      time: '0:00 – 0:25',
      title: '01. Transparent ₹160 Fare Benchmark',
      desc: 'Show the landing page Fare Sandbox: 8 km cab at ₹20/km, 3 km shared splits into ₹130 (A) and ₹30 (B). Drag the detour slider to prove detours bill strictly to the requesting rider.',
      actionLabel: 'Open Landing Sandbox',
      onClick: () => {
        setView('landing');
        onClose();
        setTimeout(() => {
          document.querySelector('input[type="range"]')?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }, 120);
      },
    },
    {
      time: '0:25 – 0:50',
      title: '02. Smart Ride Matching (Passenger)',
      desc: 'Search Andheri West → Lower Parel, compare weighted factor bars (35% overlap, 20% pickup, 20% drop, 15% time, 10% detour), inspect the Leaflet corridor route, and click Request Ride.',
      actionLabel: 'Go to Ride Matcher',
      onClick: () => {
        openDashboardAs('passenger', 'find', 'all');
        onClose();
      },
    },
    {
      time: '0:50 – 1:10',
      title: '03. Simulated Driver Verification (Admin)',
      desc: 'Approve Vikram Joshi (pending) in the Verification Queue, inspect the Registered Users Directory, and check the CO₂ & mode distribution chart.',
      actionLabel: 'Open Admin Console',
      onClick: () => {
        openDashboardAs('admin', 'verify');
        onClose();
      },
    },
    {
      time: '1:10 – 1:40',
      title: '04. Accept Request & Live Tracking (Driver)',
      desc: 'Accept Siddharth Rao’s (or Aarav’s) pending request on the Andheri → Lower Parel ride. Click Start Trip to launch the animated vehicle marker—switch back to Passenger to see it stay live!',
      actionLabel: 'Open Driver Queue',
      onClick: () => {
        openDashboardAs('driver', 'requests');
        onClose();
      },
    },
    {
      time: '1:40 – 2:00',
      title: '05. Rate Completed Trip & Refresh Proof',
      desc: 'Open Passenger History to submit a star rating on the unrated Bandra West → Fort / CSMT trip, then refresh the browser tab to confirm full localStorage persistence.',
      actionLabel: 'Open Passenger History',
      onClick: () => {
        openDashboardAs('passenger', 'history');
        onClose();
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[1060] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Two-minute hackathon demonstration guide"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl surface-card shadow-2xl overflow-hidden animate-enter"
      >
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-black/8 dark:border-white/8">
          <div className="flex items-center gap-2.5">
            <PlayCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight">
                2-Minute Judge Demo Flow
              </h2>
              <p className="text-xs text-[#525B65] dark:text-[#98A2AE]">
                Jump directly to each milestone during your live presentation.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close demo guide"
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 max-h-[70vh] overflow-y-auto space-y-3">
          {steps.map((step) => (
            <div
              key={step.title}
              className="rounded-xl border border-black/8 dark:border-white/8 bg-[#F8F8F5] dark:bg-[#0E1217] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
            >
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {step.time}
                </p>
                <h3 className="font-display text-sm font-bold mt-0.5">{step.title}</h3>
                <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mt-1 leading-relaxed">
                  {step.desc}
                </p>
              </div>
              <button
                type="button"
                onClick={step.onClick}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#101418] dark:bg-emerald-500 text-white dark:text-[#0A0D11] text-xs font-semibold hover:bg-emerald-700 dark:hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {step.actionLabel}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="px-6 py-4 border-t border-black/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#707A85] dark:text-[#7E8995]">
            Tip: Reset restores fresh Mumbai demo data before each judge run.
          </p>
          <button
            type="button"
            onClick={() => {
              resetDemoData();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-black/12 dark:border-white/12 text-xs font-semibold hover:bg-[#F1F1EC] dark:hover:bg-[#181F27] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo State
          </button>
        </div>
      </div>
    </div>
  );
}
