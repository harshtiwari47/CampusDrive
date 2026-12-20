import { useId } from 'react';

interface BrandMarkProps {
  size?: number;
  surface?: 'transparent' | 'dark';
  className?: string;
}

/**
 * Custom geometric multi-tenant vault mark available in two clean variants:
 * - "transparent": floating layered orange emblem with no background box
 * - "dark": same emblem framed inside an obsidian dark rounded tile
 */
export function BrandMark({
  size = 32,
  surface = 'transparent',
  className = '',
}: BrandMarkProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `cd-bg-${uid}`;
  const glowId = `cd-glow-${uid}`;
  const topId = `cd-top-${uid}`;
  const midId = `cd-mid-${uid}`;

  if (surface === 'dark') {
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
            <stop offset="0%" stopColor="#1C1917" />
            <stop offset="100%" stopColor="#0F0E0D" />
          </linearGradient>
          <radialGradient
            id={glowId}
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform="translate(28 10) rotate(135) scale(28)"
          >
            <stop offset="0%" stopColor="#F97316" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={topId} x1="10" y1="8" x2="30" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDBA74" />
            <stop offset="52%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>
          <linearGradient id={midId} x1="10" y1="16" x2="30" y2="27" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FED7AA" />
            <stop offset="100%" stopColor="#FB923C" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="10" fill={`url(#${bgId})`} />
        <rect width="40" height="40" rx="10" fill={`url(#${glowId})`} />
        <rect
          x="0.75"
          y="0.75"
          width="38.5"
          height="38.5"
          rx="9.25"
          stroke="white"
          strokeOpacity="0.12"
          strokeWidth="1.2"
        />
        <path
          d="M10.5 24.4L20 29.8L29.5 24.4L20 19.2L10.5 24.4Z"
          fill="#FB923C"
          fillOpacity="0.24"
          stroke="#FDBA74"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M10.5 20L20 25.2L29.5 20L20 14.8L10.5 20Z"
          fill={`url(#${midId})`}
          fillOpacity="0.68"
        />
        <path
          d="M10.5 15.6L20 20.8L29.5 15.6L20 10.4L10.5 15.6Z"
          fill={`url(#${topId})`}
        />
        <path
          d="M14.2 15.3L20 12.1L25.8 15.3"
          stroke="white"
          strokeOpacity="0.72"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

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
        <linearGradient id={topId} x1="8" y1="6" x2="32" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="52%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <linearGradient id={midId} x1="8" y1="15" x2="32" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FED7AA" />
          <stop offset="100%" stopColor="#FB923C" />
        </linearGradient>
      </defs>
      <path
        d="M7.5 25.5L20 32.5L32.5 25.5L20 18.8L7.5 25.5Z"
        fill="#EA580C"
        fillOpacity="0.2"
        stroke="#EA580C"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 20L20 26.8L32.5 20L20 13.4L7.5 20Z"
        fill={`url(#${midId})`}
        fillOpacity="0.72"
      />
      <path
        d="M7.5 14.5L20 21.2L32.5 14.5L20 7.6L7.5 14.5Z"
        fill={`url(#${topId})`}
      />
      <path
        d="M12.2 14.2L20 10L27.8 14.2"
        stroke="white"
        strokeOpacity="0.78"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface BrandLogoProps {
  variant?: 'full' | 'mark' | 'wordmark';
  size?: 'sm' | 'md' | 'lg';
  tone?: 'auto' | 'light';
  surface?: 'transparent' | 'dark';
  subtitle?: string;
}

/**
 * Full SVG Logo combining BrandMark and an inline SVG wordmark "Campus Drive".
 */
export function BrandLogo({
  variant = 'full',
  size = 'md',
  tone = 'auto',
  surface = 'transparent',
  subtitle,
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const driveGradId = `cd-word-${uid}`;

  const markSize = size === 'lg' ? 40 : size === 'sm' ? 28 : 34;
  const wordWidth = size === 'lg' ? 140 : size === 'sm' ? 104 : 120;
  const wordHeight = size === 'lg' ? 28 : size === 'sm' ? 22 : 24;

  if (variant === 'mark') {
    return <BrandMark size={markSize} surface={surface} />;
  }

  return (
    <span className="inline-flex items-center gap-2 select-none">
      {variant === 'full' && <BrandMark size={markSize} surface={surface} />}
      <span className="flex flex-col leading-none">
        <svg
          width={wordWidth}
          height={wordHeight}
          viewBox="0 0 134 28"
          fill="none"
          role="img"
          aria-label="Campus Drive"
          className="overflow-visible"
        >
          <defs>
            <linearGradient id={driveGradId} x1="80" y1="4" x2="132" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={tone === 'light' ? '#FDBA74' : '#EA580C'} />
              <stop offset="55%" stopColor={tone === 'light' ? '#FB923C' : '#F97316'} />
              <stop offset="100%" stopColor={tone === 'light' ? '#F97316' : '#FB923C'} />
            </linearGradient>
          </defs>
          <text
            x="0"
            y="21"
            fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
            fontSize="20"
            fontWeight="800"
            letterSpacing="-0.7"
            className={tone === 'light' ? 'fill-white' : 'fill-stone-900 dark:fill-stone-50'}
          >
            Campus
          </text>
          <text
            x="81"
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
