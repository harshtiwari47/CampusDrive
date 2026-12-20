import { useId } from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Custom geometric multi-tenant vault mark representing isolated stacked layers
 * inside a unified campus drive emblem (sage green + light orange).
 */
export function BrandMark({ size = 32, className = '' }: BrandMarkProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `cd-bg-${uid}`;
  const mintId = `cd-mint-${uid}`;
  const orangeId = `cd-orange-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#13221C" />
          <stop offset="100%" stopColor="#1F1B17" />
        </linearGradient>
        <linearGradient id={mintId} x1="8" y1="16" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#BBF7D0" />
          <stop offset="100%" stopColor="#22C55E" />
        </linearGradient>
        <linearGradient id={orangeId} x1="12" y1="10" x2="30" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FED7AA" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
      </defs>

      {/* Rounded emblem frame */}
      <rect width="40" height="40" rx="11" fill={`url(#${bgId})`} />
      <rect
        x="0.75"
        y="0.75"
        width="38.5"
        height="38.5"
        rx="10.25"
        stroke="white"
        strokeOpacity="0.12"
        strokeWidth="1.2"
      />

      {/* Base tenant vault layer (mint green) */}
      <path
        d="M10.5 23.2L20 18L29.5 23.2L20 28.4L10.5 23.2Z"
        fill={`url(#${mintId})`}
        fillOpacity="0.28"
        stroke={`url(#${mintId})`}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />

      {/* Upper active vault layer (light orange -> vibrant orange) */}
      <path
        d="M10.5 17.6L20 12.2L29.5 17.6L20 23L10.5 17.6Z"
        fill={`url(#${orangeId})`}
      />

      {/* Soft top sheen */}
      <path
        d="M13.5 17.3L20 13.7L26.5 17.3"
        stroke="white"
        strokeOpacity="0.6"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Bottom sync underline (mint) */}
      <path
        d="M14.5 27.6L20 30.6L27.5 26.5"
        stroke="#86EFAC"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface BrandLogoProps {
  variant?: 'full' | 'mark' | 'wordmark';
  size?: 'sm' | 'md' | 'lg';
  tone?: 'auto' | 'light';
  subtitle?: string;
}

/**
 * Full SVG Logo combining BrandMark and an inline SVG wordmark "Campus Drive".
 */
export function BrandLogo({
  variant = 'full',
  size = 'md',
  tone = 'auto',
  subtitle,
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const driveGradId = `cd-word-${uid}`;

  const markSize = size === 'lg' ? 40 : size === 'sm' ? 28 : 34;
  const wordWidth = size === 'lg' ? 156 : size === 'sm' ? 116 : 132;
  const wordHeight = size === 'lg' ? 30 : size === 'sm' ? 22 : 26;

  if (variant === 'mark') {
    return <BrandMark size={markSize} />;
  }

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {variant === 'full' && <BrandMark size={markSize} />}
      <span className="flex flex-col leading-none">
        <svg
          width={wordWidth}
          height={wordHeight}
          viewBox="0 0 152 28"
          fill="none"
          role="img"
          aria-label="Campus Drive"
          className="overflow-visible"
        >
          <defs>
            <linearGradient id={driveGradId} x1="84" y1="4" x2="148" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={tone === 'light' ? '#86EFAC' : '#16A34A'} />
              <stop offset="55%" stopColor={tone === 'light' ? '#FDBA74' : '#EA580C'} />
              <stop offset="100%" stopColor={tone === 'light' ? '#FB923C' : '#F97316'} />
            </linearGradient>
          </defs>
          <text
            x="0"
            y="21"
            fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
            fontSize="20"
            fontWeight="800"
            letterSpacing="-0.7"
            className={
              tone === 'light'
                ? 'fill-white'
                : 'fill-stone-900 dark:fill-stone-50'
            }
          >
            Campus
          </text>
          <text
            x="83"
            y="21"
            fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
            fontSize="20"
            fontWeight="700"
            letterSpacing="-0.5"
            fill={`url(#${driveGradId})`}
          >
            Drive
          </text>
        </svg>
        {subtitle && (
          <span
            className={`mt-0.5 text-[10px] font-medium tracking-wide ${
              tone === 'light' ? 'text-stone-400' : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
