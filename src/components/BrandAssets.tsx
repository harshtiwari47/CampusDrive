import { useId } from 'react';
import { BrandLogo, BrandMark } from './BrandLogo';

/**
 * Compact dual-tone orange SVG sync spinner.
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
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="100%" stopColor="#EA580C" />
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
 * Branded animated SVG splash / session loading screen using pure white major
 * and soft light orange minor radial gradient.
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
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white transition-opacity duration-350 ease-out dark:bg-[#11100F] ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 82% 18%, rgba(254, 215, 170, 0.28) 0%, transparent 48%), radial-gradient(circle at 18% 84%, rgba(255, 237, 213, 0.26) 0%, transparent 46%)',
      }}
    >
      {/* Orbiting SVG rings around transparent BrandMark */}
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
            stroke="#FDBA74"
            strokeOpacity="0.55"
            strokeWidth="1.4"
            strokeDasharray="6 8"
          />
          <circle cx="80" cy="12" r="4" fill="#FDBA74" />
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
            strokeOpacity="0.4"
            strokeWidth="1.4"
            strokeDasharray="10 10"
          />
          <circle cx="130" cy="80" r="3.5" fill="#F97316" />
        </svg>

        <div className="animate-float-gentle relative">
          <BrandMark size={56} surface="transparent" />
        </div>
      </div>

      {/* Centered SVG wordmark below orbiting mark */}
      <div className="mt-3 flex flex-col items-center gap-3">
        <BrandLogo size="lg" variant="wordmark" />

        <div className="relative h-1 w-44 overflow-hidden rounded-full bg-orange-100 dark:bg-white/10">
          <div className="animate-shimmer-track absolute inset-y-0 w-24 rounded-full bg-gradient-to-r from-orange-200 via-orange-400 to-orange-600" />
        </div>

        <p className="text-xs font-medium text-stone-500 dark:text-stone-400">{label}</p>
      </div>
    </div>
  );
}

/**
 * Custom decorative isometric multi-tenant SVG node constellation in white & orange.
 */
export function VaultConstellationSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 160"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <linearGradient id="vc-line" x1="40" y1="80" x2="330" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FED7AA" stopOpacity="0.8" />
          <stop offset="50%" stopColor="#FB923C" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#EA580C" stopOpacity="0.8" />
        </linearGradient>
      </defs>

      <path
        d="M52 106C104 42 152 132 198 76C236 30 282 94 322 52"
        stroke="url(#vc-line)"
        strokeWidth="1.5"
        strokeDasharray="4 6"
      />

      {[
        { x: 52, y: 106, color: '#FDBA74', label: 'CSE' },
        { x: 198, y: 76, color: '#F97316', label: 'ACM' },
        { x: 322, y: 52, color: '#FB923C', label: 'IOT' },
      ].map((node) => (
        <g key={node.label} transform={`translate(${node.x}, ${node.y})`}>
          <circle r="22" fill={node.color} fillOpacity="0.14" />
          <rect
            x="-16"
            y="-16"
            width="32"
            height="32"
            rx="10"
            fill="#1C1917"
            stroke={node.color}
            strokeOpacity="0.6"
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
