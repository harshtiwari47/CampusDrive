import { FolderPlus, Link2, RotateCcw, Search, UploadCloud } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

type EmptyVariant = 'vault' | 'search' | 'shares' | 'uploads' | 'orgs';

interface EmptyStateBoxProps {
  variant: EmptyVariant;
  title: string;
  description: string;
  primaryAction?: {
    label: string;
    onClick?: () => void;
    to?: string;
  };
  secondaryAction?: {
    label: string;
    onClick?: () => void;
    to?: string;
  };
  badges?: string[];
  compact?: boolean;
}

function GlassEmptyVaultArtwork({ variant }: { variant: EmptyVariant }) {
  if (variant === 'search') {
    return (
      <div className="relative mx-auto flex h-28 w-44 items-center justify-center">
        <div className="absolute inset-x-4 top-3 bottom-3 rounded-full bg-orange-500/12 blur-xl dark:bg-orange-400/15" />
        <svg
          viewBox="0 0 180 112"
          fill="none"
          aria-hidden="true"
          className="relative h-28 w-44 drop-shadow-sm"
        >
          {/* Floating frosted card back */}
          <rect
            x="28"
            y="18"
            width="104"
            height="68"
            rx="14"
            className="fill-white/60 stroke-stone-300/80 dark:fill-stone-800/50 dark:stroke-stone-700/80"
            strokeWidth="1.2"
          />
          <rect x="44" y="34" width="52" height="6" rx="3" className="fill-stone-300/70 dark:fill-stone-600/70" />
          <rect x="44" y="47" width="38" height="5" rx="2.5" className="fill-stone-200/80 dark:fill-stone-700/80" />
          <rect x="44" y="59" width="60" height="5" rx="2.5" className="fill-stone-200/60 dark:fill-stone-700/60" />
          {/* Frosted magnifying glass overlay */}
          <circle
            cx="118"
            cy="64"
            r="24"
            className="fill-orange-50/75 stroke-orange-500/70 dark:fill-orange-950/60 dark:stroke-orange-400/70"
            strokeWidth="1.5"
          />
          <path
            d="M135 81L149 95"
            className="stroke-orange-600 dark:stroke-orange-400"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="112" cy="58" r="5" className="fill-orange-500/20" />
        </svg>
      </div>
    );
  }

  if (variant === 'shares') {
    return (
      <div className="relative mx-auto flex h-28 w-44 items-center justify-center">
        <div className="absolute inset-x-4 top-3 bottom-3 rounded-full bg-orange-500/12 blur-xl dark:bg-orange-400/15" />
        <svg
          viewBox="0 0 180 112"
          fill="none"
          aria-hidden="true"
          className="relative h-28 w-44 drop-shadow-sm"
        >
          <rect
            x="22"
            y="28"
            width="136"
            height="56"
            rx="16"
            className="fill-white/60 stroke-stone-300/80 dark:fill-stone-800/50 dark:stroke-stone-700/80"
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />
          <rect
            x="40"
            y="42"
            width="100"
            height="28"
            rx="14"
            className="fill-orange-50/85 stroke-orange-300 dark:fill-orange-950/60 dark:stroke-orange-800"
            strokeWidth="1.2"
          />
          <circle cx="57" cy="56" r="7" className="fill-orange-600/90" />
          <rect x="72" y="53" width="52" height="6" rx="3" className="fill-orange-400/50 dark:fill-orange-400/40" />
        </svg>
      </div>
    );
  }

  if (variant === 'orgs') {
    return (
      <div className="relative mx-auto flex h-28 w-44 items-center justify-center">
        <div className="absolute inset-x-4 top-3 bottom-3 rounded-full bg-orange-500/12 blur-xl dark:bg-orange-400/15" />
        <svg
          viewBox="0 0 180 112"
          fill="none"
          aria-hidden="true"
          className="relative h-28 w-44 drop-shadow-sm"
        >
          <rect
            x="32"
            y="20"
            width="50"
            height="68"
            rx="10"
            className="fill-white/70 stroke-stone-300/80 dark:fill-stone-800/60 dark:stroke-stone-700"
            strokeWidth="1.2"
          />
          <rect
            x="76"
            y="14"
            width="70"
            height="78"
            rx="12"
            className="fill-white/85 stroke-orange-300/80 dark:fill-stone-900/75 dark:stroke-orange-700/70"
            strokeWidth="1.2"
          />
          <rect x="90" y="30" width="42" height="8" rx="4" className="fill-orange-500/25" />
          <rect x="90" y="46" width="28" height="6" rx="3" className="fill-stone-300/70 dark:fill-stone-700" />
          <rect x="90" y="58" width="36" height="6" rx="3" className="fill-stone-200/80 dark:fill-stone-800" />
        </svg>
      </div>
    );
  }

  /* Default: Translucent frosted isometric empty vault box with lifting floating file cards */
  return (
    <div className="relative mx-auto flex h-32 w-48 items-center justify-center">
      <div className="absolute inset-4 rounded-full bg-gradient-to-tr from-orange-100/60 via-white/40 to-orange-200/45 blur-xl dark:from-orange-950/35 dark:via-stone-900/20 dark:to-orange-800/20" />
      <svg
        viewBox="0 0 200 132"
        fill="none"
        aria-hidden="true"
        className="animate-float-gentle relative h-32 w-48"
      >
        {/* Back open box flap */}
        <path
          d="M52 54L100 32L148 54L100 74L52 54Z"
          className="fill-stone-200/55 stroke-stone-300/90 dark:fill-stone-800/60 dark:stroke-stone-700"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Floating translucent card left */}
        <g transform="rotate(-10 74 38)">
          <rect
            x="56"
            y="18"
            width="40"
            height="48"
            rx="8"
            className="fill-white/75 stroke-stone-300/85 dark:fill-stone-800/70 dark:stroke-stone-600/80"
            strokeWidth="1.2"
          />
          <rect x="64" y="29" width="22" height="4" rx="2" className="fill-orange-500/45" />
          <rect x="64" y="38" width="16" height="3.5" rx="1.75" className="fill-stone-300 dark:fill-stone-600" />
        </g>

        {/* Floating translucent card center-right */}
        <g transform="rotate(8 122 36)">
          <rect
            x="98"
            y="12"
            width="44"
            height="54"
            rx="9"
            className="fill-white/85 stroke-orange-300/90 dark:fill-stone-800/80 dark:stroke-orange-500/50"
            strokeWidth="1.2"
          />
          <circle cx="112" cy="28" r="5.5" className="fill-orange-500/25 stroke-orange-500/70" strokeWidth="1.2" />
          <rect x="106" y="40" width="26" height="4" rx="2" className="fill-stone-300/90 dark:fill-stone-600" />
          <rect x="106" y="48" width="18" height="3.5" rx="1.75" className="fill-stone-200 dark:fill-stone-700" />
        </g>

        {/* Front translucent frosted box body (left & right facets) */}
        <path
          d="M52 54L100 74V114L52 93V54Z"
          className="fill-white/65 stroke-stone-300/90 dark:fill-stone-900/65 dark:stroke-stone-600/80"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M148 54L100 74V114L148 93V54Z"
          className="fill-stone-100/65 stroke-stone-300/90 dark:fill-stone-800/65 dark:stroke-stone-600/80"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Subtle front rim highlight */}
        <path
          d="M52 54L100 74L148 54"
          className="stroke-white dark:stroke-stone-500/70"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Dashed upload guide arc */}
        <path
          d="M100 58V44"
          className="stroke-orange-600/75 dark:stroke-orange-400/80"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeDasharray="2.5 3"
        />
      </svg>
    </div>
  );
}

function ActionButton({
  label,
  onClick,
  to,
  primary,
  icon,
}: {
  label: string;
  onClick?: () => void;
  to?: string;
  primary?: boolean;
  icon?: ReactNode;
}) {
  const cls = primary
    ? 'inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-orange-700'
    : 'inline-flex items-center gap-1.5 rounded-lg border border-stone-200/90 bg-white/80 px-3.5 py-2 text-xs font-medium text-stone-700 backdrop-blur-sm transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900/80 dark:text-stone-200 dark:hover:bg-stone-800';

  if (to) {
    return (
      <Link to={to} className={cls}>
        {icon}
        <span>{label}</span>
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

export function EmptyStateBox({
  variant,
  title,
  description,
  primaryAction,
  secondaryAction,
  badges,
  compact = false,
}: EmptyStateBoxProps) {
  const primaryIcon =
    variant === 'vault' || variant === 'uploads' ? (
      <UploadCloud className="h-3.5 w-3.5" />
    ) : variant === 'shares' ? (
      <Link2 className="h-3.5 w-3.5" />
    ) : variant === 'search' ? (
      <RotateCcw className="h-3.5 w-3.5" />
    ) : (
      <Search className="h-3.5 w-3.5" />
    );

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-dashed border-stone-300/90 bg-white/55 text-center backdrop-blur-md dark:border-stone-700/80 dark:bg-stone-900/45 ${
        compact ? 'px-5 py-8' : 'px-6 py-12 sm:py-14'
      }`}
    >
      {/* Subtle translucent corner highlights */}
      <div className="pointer-events-none absolute -top-16 left-1/2 h-40 w-80 -translate-x-1/2 rounded-full bg-orange-500/8 blur-2xl dark:bg-orange-500/12" />

      <div className="relative mx-auto max-w-md">
        <GlassEmptyVaultArtwork variant={variant} />

        <h2 className="ts-title mt-2 text-base font-semibold text-stone-900 dark:text-stone-100">
          {title}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
          {description}
        </p>

        {badges && badges.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
            {badges.map((badge) => (
              <span
                key={badge}
                className="rounded-full border border-stone-200/80 bg-white/75 px-2.5 py-0.5 text-[11px] font-medium text-stone-600 backdrop-blur-sm dark:border-stone-700/80 dark:bg-stone-800/70 dark:text-stone-300"
              >
                {badge}
              </span>
            ))}
          </div>
        )}

        {(primaryAction || secondaryAction) && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {primaryAction && (
              <ActionButton
                label={primaryAction.label}
                onClick={primaryAction.onClick}
                to={primaryAction.to}
                primary
                icon={primaryIcon}
              />
            )}
            {secondaryAction && (
              <ActionButton
                label={secondaryAction.label}
                onClick={secondaryAction.onClick}
                to={secondaryAction.to}
                icon={variant === 'vault' ? <FolderPlus className="h-3.5 w-3.5" /> : undefined}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
