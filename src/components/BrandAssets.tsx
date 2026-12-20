import { useId } from 'react';
import { BrandLogo, BrandMark } from './BrandLogo';

/**
 * Compact dual-arc SVG sync spinner harmonizing sage green and warm orange.
 */
export function CloudSyncSpinner({ size = 18 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `cd-spin-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="animate-spin shrink-0"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22C55E" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
      </defs>
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeOpacity="0.14"
        strokeWidth="2.5"
      />
      <path
        d="M12 3a9 9 0 0 1 9 9"
        stroke={`url(#${gradId})`}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Branded animated SVG splash / session loading screen used on first landing
 * and during async session verification.
 */
export function BrandSplashLoader({
  label = 'Preparing your workspace...',
  exiting = false,
}: {
  label?: string;
  exiting?: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#F6F8F5] transition-opacity duration-350 ease-out dark:bg-[#0D100E] ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(at 20% 20%, rgba(187, 247, 208, 0.35) 0px, transparent 48%), radial-gradient(at 80% 80%, rgba(254, 215, 170, 0.32) 0px, transparent 48%)',
      }}
    >
      {/* Orbiting SVG rings around custom BrandMark */}
      <div className="relative flex h-36 w-36 items-center justify-center">
        <svg
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
          className="animate-orbit-slow absolute inset-0 h-full w-full"
        >
          <circle
            cx="80"
            cy="80"
            r="68"
            stroke="#22C55E"
            strokeOpacity="0.28"
            strokeWidth="1.4"
            strokeDasharray="6 8"
          />
          <circle cx="80" cy="12" r="4" fill="#22C55E" fillOpacity="0.85" />
        </svg>

        <svg
          viewBox="0 0 160 160"
          fill="none"
          aria-hidden="true"
          className="animate-orbit-reverse absolute inset-0 h-full w-full"
        >
          <circle
            cx="80"
            cy="80"
            r="50"
            stroke="#F97316"
            strokeOpacity="0.32"
            strokeWidth="1.4"
            strokeDasharray="10 10"
          />
          <circle cx="130" cy="80" r="3.5" fill="#F97316" fillOpacity="0.9" />
        </svg>

        <div className="animate-float-gentle relative rounded-2xl p-2 shadow-lg shadow-emerald-950/10">
          <BrandMark size={52} />
        </div>
      </div>

      {/* SVG Text Wordmark only (mark is rendered inside orbiting rings above) */}
      <div className="mt-4 flex flex-col items-center gap-3">
        <BrandLogo size="lg" variant="wordmark" />

        {/* Shimmer progress bar */}
        <div className="relative h-1 w-44 overflow-hidden rounded-full bg-stone-900/8 dark:bg-white/10">
          <div className="animate-shimmer-track absolute inset-y-0 w-24 rounded-full bg-gradient-to-r from-emerald-400 via-amber-300 to-orange-500" />
        </div>

        <p className="text-xs font-medium text-stone-500 dark:text-stone-400">{label}</p>
      </div>
    </div>
  );
}

/**
 * Custom decorative isometric multi-tenant SVG node constellation for
 * auth / landing backdrops.
 */
export function VaultConstellationSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 160"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      {/* Connector paths */}
      <path
        d="M52 106C104 42 152 132 198 76C236 30 282 94 322 52"
        stroke="url(#vc-line)"
        strokeWidth="1.5"
        strokeDasharray="4 6"
      />
      <defs>
        <linearGradient id="vc-line" x1="40" y1="80" x2="330" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#86EFAC" stopOpacity="0.6" />
          <stop offset="50%" stopColor="#FDBA74" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#F97316" stopOpacity="0.6" />
        </linearGradient>
      </defs>

      {/* Isometric Mini Vault Nodes */}
      {[
        { x: 52, y: 106, color: '#22C55E', label: 'CSE' },
        { x: 198, y: 76, color: '#F97316', label: 'ACM' },
        { x: 322, y: 52, color: '#86EFAC', label: 'IOT' },
      ].map((node) => (
        <g key={node.label} transform={`translate(${node.x}, ${node.y})`}>
          <circle r="22" fill={node.color} fillOpacity="0.12" />
          <rect
            x="-16"
            y="-16"
            width="32"
            height="32"
            rx="10"
            fill="#141815"
            stroke={node.color}
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
          <text
            x="0"
            y="4"
            textAnchor="middle"
            fontFamily="'JetBrains Mono', monospace"
            fontSize="9"
            fontWeight="600"
            fill={node.color}
          >
            {node.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
