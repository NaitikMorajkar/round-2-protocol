import React from 'react';

interface BrandLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export function BrandLogo({
  size = 30,
  showWordmark = true,
  className = '',
}: BrandLogoProps) {
  return (
    <span className={`group inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 transition-transform duration-200 group-hover:scale-105"
      >
        <rect
          width="36"
          height="36"
          rx="10"
          className="fill-[#101418] dark:fill-emerald-500"
        />
        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="9.25"
          className="stroke-white/10 dark:stroke-black/10"
          strokeWidth="1.5"
        />
        <path
          d="M8 24.5C12.5 24.5 13.2 18 18 18C22.8 18 23.5 11.5 28 11.5"
          stroke="#10B981"
          className="dark:stroke-[#0A0D11] animate-logo-path"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M8 11.5C12.5 11.5 13.2 18 18 18C22.8 18 23.5 18 28 18"
          stroke="#FFFFFF"
          className="dark:stroke-[#0A0D11]/65 animate-logo-path"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle
          cx="18"
          cy="18"
          r="3.2"
          className="fill-emerald-400 dark:fill-[#0A0D11]"
        />
      </svg>
      {showWordmark && (
        <span className="font-display text-[17px] font-bold tracking-[-0.02em] text-[#101418] dark:text-[#F3F5F7] whitespace-nowrap shrink-0">
          Ride<span className="text-emerald-600 dark:text-emerald-400">Sync</span>
        </span>
      )}
    </span>
  );
}
