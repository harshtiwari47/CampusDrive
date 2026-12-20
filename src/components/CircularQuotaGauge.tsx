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
  const viewSize = isLarge ? 100 : 54;
  const strokeWidth = isLarge ? 8 : 5;
  const radius = (viewSize - strokeWidth) / 2 - 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (animatedPct / 100) * circumference;

  const arcColor =
    exactPct >= 90 ? '#e11d48' : exactPct >= 75 ? '#d97706' : '#ea580c';

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center ${
        isLarge ? 'h-[100px] w-[100px]' : 'h-[54px] w-[54px]'
      }`}
    >
      <svg
        width={viewSize}
        height={viewSize}
        viewBox={`0 0 ${viewSize} ${viewSize}`}
        className="-rotate-90"
        aria-label={`Storage usage ${label}`}
      >
        {/* Adaptive track for light mesh and dark mesh */}
        <circle
          cx={viewSize / 2}
          cy={viewSize / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-stone-900/10 dark:stroke-white/15"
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
          className={`block font-semibold tracking-tight text-stone-900 dark:text-white ${
            isLarge ? 'text-xl' : 'text-[10px]'
          }`}
        >
          {label}
        </span>
        {isLarge && (
          <span className="block text-[10px] font-medium text-stone-500 dark:text-stone-400">
            used
          </span>
        )}
      </div>
    </div>
  );
}
