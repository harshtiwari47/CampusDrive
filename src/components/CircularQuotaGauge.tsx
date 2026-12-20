import { useEffect, useId, useState } from 'react';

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
  const visualPct = Math.max(2.5, exactPct);
  return { exactPct, label, visualPct };
}

export function CircularQuotaGauge({
  usedBytes,
  quotaBytes,
  size = 'sm',
}: CircularQuotaGaugeProps) {
  const { exactPct, label, visualPct } = formatQuotaPercentage(usedBytes, quotaBytes);
  const [animatedPct, setAnimatedPct] = useState(0);
  const gradId = useId().replace(/:/g, '');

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
  const viewSize = isLarge ? 116 : 68;
  const strokeWidth = isLarge ? 8 : 6;
  const cx = viewSize / 2;
  const radius = (viewSize - strokeWidth) / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (animatedPct / 100) * circumference;

  // Rotate the tip bead with the exact same easing curve & duration as the arc
  // so it rides smoothly on the leading edge instead of snapping ahead.
  const sweepDeg = (animatedPct / 100) * 360 - 90;

  const gradStart = exactPct >= 90 ? '#fb7185' : exactPct >= 75 ? '#fbbf24' : '#fdba74';
  const gradEnd = exactPct >= 90 ? '#e11d48' : exactPct >= 75 ? '#d97706' : '#ea580c';

  const tickCount = isLarge ? 24 : 16;

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center ${
        isLarge ? 'h-[116px] w-[116px]' : 'h-[68px] w-[68px]'
      }`}
    >
      <svg
        width={viewSize}
        height={viewSize}
        viewBox={`0 0 ${viewSize} ${viewSize}`}
        aria-label={`Storage usage ${label}`}
      >
        <defs>
          <linearGradient id={`gauge-${gradId}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={gradStart} />
            <stop offset="100%" stopColor={gradEnd} />
          </linearGradient>
        </defs>

        {/* Subtle dial tick ring around perimeter */}
        {Array.from({ length: tickCount }).map((_, idx) => {
          const deg = (idx / tickCount) * 360;
          const rad = ((deg - 90) * Math.PI) / 180;
          const rOuter = radius + strokeWidth / 2 + 2.5;
          const rInner = rOuter - 2;
          return (
            <line
              key={idx}
              x1={cx + rInner * Math.cos(rad)}
              y1={cx + rInner * Math.sin(rad)}
              x2={cx + rOuter * Math.cos(rad)}
              y2={cx + rOuter * Math.sin(rad)}
              strokeWidth={1}
              className={
                idx % 4 === 0
                  ? 'stroke-stone-400/60 dark:stroke-stone-500/60'
                  : 'stroke-stone-300/45 dark:stroke-stone-700/60'
              }
            />
          );
        })}

        {/* Recessed track */}
        <circle
          cx={cx}
          cy={cx}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-stone-900/8 dark:stroke-white/12"
        />

        {/* Inner hairline dial bezel */}
        <circle
          cx={cx}
          cy={cx}
          r={radius - strokeWidth / 2 - 2.5}
          fill="none"
          strokeWidth={1}
          className="stroke-stone-900/6 dark:stroke-white/8"
        />

        {/* Animated gradient progress arc */}
        <g transform={`rotate(-90 ${cx} ${cx})`}>
          <circle
            cx={cx}
            cy={cx}
            r={radius}
            fill="none"
            stroke={`url(#gauge-${gradId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
          />
        </g>

        {/* Endpoint indicator bead rotates in lockstep with the progress arc */}
        {visualPct > 0 && (
          <g
            style={{
              transform: `rotate(${sweepDeg}deg)`,
              transformOrigin: `${cx}px ${cx}px`,
              opacity: animatedPct > 0 ? 1 : 0,
            }}
            className="transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
          >
            <circle
              cx={cx + radius}
              cy={cx}
              r={isLarge ? 4.5 : 3.2}
              fill={gradEnd}
              stroke="white"
              strokeWidth={1.5}
            />
          </g>
        )}
      </svg>

      <div className="tabular-nums absolute text-center">
        <span
          className={`block font-bold tracking-tight text-stone-900 dark:text-white ${
            isLarge ? 'text-xl' : 'text-[11px]'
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
