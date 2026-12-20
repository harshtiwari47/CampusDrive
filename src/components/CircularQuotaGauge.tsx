import { useEffect, useState } from 'react';

interface CircularQuotaGaugeProps {
  usedBytes: number;
  quotaBytes: number;
  size?: 'sm' | 'lg';
}

export function formatQuotaPercentage(usedBytes: number, quotaBytes: number): {
  exactPct: number;
  label: string;
  visualPct: number;
} {
  if (quotaBytes <= 0 || usedBytes <= 0) {
    return { exactPct: 0, label: '0%', visualPct: 0 };
  }
  const exactPct = Math.min(100, (usedBytes / quotaBytes) * 100);
  const label =
    exactPct < 0.1
      ? `${exactPct.toFixed(2)}%`
      : exactPct < 10
        ? `${exactPct.toFixed(1)}%`
        : `${Math.round(exactPct)}%`;
  // Ensure tiny non-zero usage (e.g. 358 KB of 2 GB) displays a visible sliver cleanly distinct from 0%
  const visualPct = Math.max(2, exactPct);
  return { exactPct, label, visualPct };
}

export function CircularQuotaGauge({
  usedBytes,
  quotaBytes,
  size = 'sm',
}: CircularQuotaGaugeProps) {
  const { exactPct, label, visualPct } = formatQuotaPercentage(usedBytes, quotaBytes);
  const [animatedPct, setAnimatedPct] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setAnimatedPct(visualPct);
      return;
    }
    const id = requestAnimationFrame(() => setAnimatedPct(visualPct));
    return () => cancelAnimationFrame(id);
  }, [visualPct]);

  const isLarge = size === 'lg';
  const viewSize = isLarge ? 104 : 68;
  const strokeWidth = isLarge ? 8 : 6;
  const radius = (viewSize - strokeWidth) / 2 - 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (animatedPct / 100) * circumference;

  const arcColor =
    exactPct >= 90 ? '#f43f5e' : exactPct >= 75 ? '#f59e0b' : '#ea580c';

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center ${
        isLarge ? 'h-26 w-26' : 'h-[68px] w-[68px]'
      }`}
    >
      <svg
        width={viewSize}
        height={viewSize}
        viewBox={`0 0 ${viewSize} ${viewSize}`}
        className="-rotate-90"
        aria-label={`Storage usage ${label}`}
      >
        {/* Background track */}
        <circle
          cx={viewSize / 2}
          cy={viewSize / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth={strokeWidth}
        />
        {/* Animated progress arc */}
        <circle
          cx={viewSize / 2}
          cy={viewSize / 2}
          r={radius}
          fill="none"
          stroke={arcColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>

      <div className="tabular-nums absolute text-center">
        <span
          className={`block font-semibold tracking-tight text-white ${
            isLarge ? 'text-xl' : 'text-[11px]'
          }`}
        >
          {label}
        </span>
        {isLarge && (
          <span className="block text-[10px] font-medium text-stone-400">used</span>
        )}
      </div>
    </div>
  );
}
