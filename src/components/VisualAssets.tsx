import { useEffect, useState } from 'react';

interface CircularQuotaGaugeProps {
  usedBytes: number;
  quotaBytes: number;
  size?: number;
  strokeWidth?: number;
  darkSurface?: boolean;
}

/**
 * Animated SVG circular storage indicator with accessible exact percentage
 * (displays "<0.1%" for non-zero tiny usage instead of showing a misleading "0%").
 */
export function CircularQuotaGauge({
  usedBytes,
  quotaBytes,
  size = 64,
  strokeWidth = 5.5,
  darkSurface = false,
}: CircularQuotaGaugeProps) {
  const rawPct = quotaBytes > 0 ? (usedBytes / quotaBytes) * 100 : 0;
  const clampedPct = Math.min(100, Math.max(0, rawPct));
  // Ensure tiny non-zero uploads still animate a subtle visible arc on the ring
  const visualPct = usedBytes > 0 ? Math.max(clampedPct, 3) : 0;

  const [animatedPct, setAnimatedPct] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setAnimatedPct(visualPct));
    return () => cancelAnimationFrame(id);
  }, [visualPct]);

  const center = size / 2;
  const radius = center - strokeWidth;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (animatedPct / 100) * circumference;

  const strokeColor =
    clampedPct >= 90 ? '#e11d48' : clampedPct >= 75 ? '#d97706' : '#ea580c';

  const displayLabel =
    usedBytes === 0
      ? '0%'
      : rawPct < 0.1
        ? '<0.1%'
        : rawPct < 10
          ? `${rawPct.toFixed(1)}%`
          : `${Math.round(rawPct)}%`;

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={`Storage usage ${displayLabel}`}
    >
      <svg className="-rotate-90" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className={
            darkSurface ? 'text-white/12' : 'text-stone-200/80 dark:text-stone-800'
          }
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <span
        className={`tabular-nums absolute font-mono font-semibold ${
          size >= 100 ? 'text-lg' : size >= 70 ? 'text-xs' : 'text-[11px]'
        } ${darkSurface ? 'text-white' : 'text-stone-900 dark:text-stone-100'}`}
      >
        {displayLabel}
      </span>
    </div>
  );
}

/**
 * Transparent layered architectural SVG artwork tailored to tenant type/slug,
 * giving cards subtle visual identity without dark edge bleed or opaque boxes.
 */
export function TenantCornerArtwork({ slug, orgType }: { slug: string; orgType: string }) {
  const s = slug.toLowerCase();

  if (s.includes('robotics') || s.includes('iot')) {
    // Circuit & node constellation SVG (transparent background)
    return (
      <svg
        viewBox="0 0 120 120"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 -right-2 h-28 w-28 text-emerald-600/12 dark:text-emerald-400/15"
      >
        <circle cx="88" cy="32" r="22" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" />
        <circle cx="88" cy="32" r="10" stroke="currentColor" strokeWidth="1.4" />
        <path d="M88 10V22M88 42V54M66 32H78M98 32H110" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M40 24H60L68 32M48 50H66" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="38" cy="24" r="2.5" fill="currentColor" />
        <circle cx="46" cy="50" r="2.5" fill="currentColor" />
      </svg>
    );
  }

  if (s.includes('acm') || orgType === 'club') {
    // Geometric connected graph / community mesh SVG (transparent)
    return (
      <svg
        viewBox="0 0 120 120"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 -right-2 h-28 w-28 text-amber-600/14 dark:text-amber-400/15"
      >
        <polygon points="86,16 106,36 96,60 72,56 64,30" stroke="currentColor" strokeWidth="1.2" />
        <line x1="86" y1="16" x2="72" y2="56" stroke="currentColor" strokeWidth="1" strokeDasharray="2.5 2.5" />
        <line x1="64" y1="30" x2="106" y2="36" stroke="currentColor" strokeWidth="1" strokeDasharray="2.5 2.5" />
        <circle cx="86" cy="16" r="3" fill="currentColor" />
        <circle cx="106" cy="36" r="3" fill="currentColor" />
        <circle cx="72" cy="56" r="3" fill="currentColor" />
        <circle cx="64" cy="30" r="3" fill="currentColor" />
      </svg>
    );
  }

  if (s.includes('placement') || s.includes('cell')) {
    // Ascending trajectory stairs & summit arc SVG (transparent)
    return (
      <svg
        viewBox="0 0 120 120"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 -right-2 h-28 w-28 text-orange-600/14 dark:text-orange-400/15"
      >
        <path
          d="M44 68L62 52L76 60L102 28"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M90 28H102V40" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="62" cy="52" r="2.5" fill="currentColor" />
        <circle cx="76" cy="60" r="2.5" fill="currentColor" />
        <rect x="44" y="76" width="12" height="16" rx="3" stroke="currentColor" strokeWidth="1.1" />
        <rect x="64" y="68" width="12" height="24" rx="3" stroke="currentColor" strokeWidth="1.1" />
        <rect x="84" y="56" width="12" height="36" rx="3" stroke="currentColor" strokeWidth="1.1" />
      </svg>
    );
  }

  // Default Department: Layered isometric folder/vault blueprint SVG (transparent)
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute -top-2 -right-2 h-28 w-28 text-orange-600/12 dark:text-orange-400/15"
    >
      <rect x="52" y="18" width="46" height="34" rx="8" stroke="currentColor" strokeWidth="1.2" />
      <rect x="62" y="28" width="46" height="34" rx="8" stroke="currentColor" strokeWidth="1.2" />
      <path d="M72 40H96M72 48H88" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
