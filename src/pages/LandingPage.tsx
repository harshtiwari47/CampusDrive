import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  Cloud,
  Database,
  FileCheck2,
  FileText,
  FolderOpen,
  Globe,
  HardDrive,
  History,
  Home,
  KeyRound,
  Link2,
  Lock,
  Menu,
  Moon,
  Search,
  Server,
  ShieldCheck,
  Sun,
  UploadCloud,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

export function LandingPage() {
  const { session } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const primaryHref = session ? '/orgs' : '/auth?mode=register';
  const primaryLabel = session ? 'Open Vault' : 'Get Started';

  return (
    <div className="bg-dot-grid min-h-screen overflow-x-hidden bg-[#F5F4F0] text-stone-900 dark:bg-[#0D0C0B] dark:text-stone-100">
      <div className="bg-landing-canvas">
        {/* Top Floating Navigation Bar */}
        <header className="sticky top-0 z-40 border-b border-zinc-200/70 bg-white/80 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/80">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-white shadow-sm">
                <Cloud className="h-4 w-4" />
              </div>
              <span className="ts-title text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                CampusDrive
              </span>
            </Link>

            <nav
              aria-label="Primary"
              className="hidden items-center gap-1 rounded-full border border-zinc-200/80 bg-zinc-100/70 p-1 text-xs font-medium md:flex dark:border-zinc-800 dark:bg-zinc-900/80"
            >
              <a
                href="#top"
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100"
              >
                <Home className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                <span>Home</span>
              </a>
              <a
                href="#features"
                className="rounded-full px-3.5 py-1.5 text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                Features
              </a>
              <a
                href="#architecture"
                className="rounded-full px-3.5 py-1.5 text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                Architecture
              </a>
              <a
                href="#security"
                className="rounded-full px-3.5 py-1.5 text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                Security
              </a>
            </nav>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <Link
                to={session ? '/orgs' : '/auth'}
                className="hidden items-center gap-1.5 rounded-full bg-gradient-to-r from-zinc-900 via-slate-800 to-orange-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-95 sm:inline-flex dark:from-orange-600 dark:via-orange-600 dark:to-indigo-600"
              >
                <span>{session ? 'Open Vault' : 'Login / Register'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((o) => !o)}
                aria-label="Toggle navigation menu"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 md:hidden dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="animate-fade-in border-t border-zinc-200 bg-white px-4 py-3 md:hidden dark:border-zinc-800 dark:bg-zinc-950">
              <div className="flex flex-col gap-1 text-sm">
                <a
                  href="#features"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  Features
                </a>
                <a
                  href="#architecture"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  Architecture
                </a>
                <a
                  href="#security"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  Security
                </a>
                <Link
                  to={session ? '/orgs' : '/auth'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-3 py-2 text-xs font-semibold text-white"
                >
                  <span>{session ? 'Open Workspace' : 'Login / Register'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </header>

        {/* Hero Split Showcase (Editorial Left + Visual Preview Rail Right) */}
        <main id="top" className="mx-auto max-w-6xl px-4 pt-10 pb-16 sm:px-6 lg:pt-14 lg:pb-20">
          <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Editorial Column */}
            <div className="animate-fade-in min-w-0 lg:col-span-7 lg:pt-4">
              <div className="inline-flex max-w-full items-center gap-2.5 rounded-full border border-zinc-200/90 bg-white/80 py-1 pr-3.5 pl-1.5 shadow-xs backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/75">
                <div className="flex shrink-0 -space-x-2">
                  {[
                    { code: 'CS', bg: 'bg-orange-600' },
                    { code: 'IT', bg: 'bg-emerald-600' },
                    { code: 'AC', bg: 'bg-amber-600' },
                    { code: 'EC', bg: 'bg-indigo-600' },
                  ].map((b) => (
                    <span
                      key={b.code}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-[9px] font-bold tracking-tight text-white dark:border-zinc-900 ${b.bg}`}
                    >
                      {b.code}
                    </span>
                  ))}
                </div>
                <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  ABES Multi-Tenant Vault
                </span>
              </div>

              <h1 className="mt-7 text-3xl leading-[1.1] font-medium tracking-tight text-zinc-900 sm:text-5xl lg:text-[3.4rem] dark:text-zinc-50">
                Keep club{' '}
                <span className="whitespace-nowrap">
                  files
                  <span
                    aria-hidden="true"
                    className="ml-2 inline-flex h-8 w-8 -translate-y-1 rotate-6 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 via-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/20 sm:h-11 sm:w-11 sm:rounded-2xl"
                  >
                    <FolderOpen className="h-4 w-4 sm:h-5 sm:w-5" />
                  </span>
                </span>
                <br />
                clean and{' '}
                <span className="font-editorial bg-gradient-to-r from-orange-600 via-rose-500 to-amber-500 bg-clip-text pr-1 text-4xl italic text-transparent sm:text-6xl lg:text-[4rem]">
                  organized
                </span>
                .
              </h1>

              <p className="mt-5 max-w-xl break-words text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
                Organize department folders, enforce club storage quotas, preserve file versions, and share time-limited links from a stateless vault.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to={primaryHref}
                  className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800 dark:bg-orange-600 dark:hover:bg-orange-700"
                >
                  <span>{primaryLabel}</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white/85 px-6 py-3 text-sm font-medium text-zinc-700 backdrop-blur-sm transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900/80 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <span>Learn more</span>
                </a>
              </div>

              {/* Bottom 3-Column Feature Highlights */}
              <div className="mt-12 grid gap-6 border-t border-zinc-200/85 pt-7 sm:grid-cols-3 dark:border-zinc-800">
                <div>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400">
                    <Clock className="h-4 w-4" />
                  </div>
                  <h2 className="ts-title mt-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Save time
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    Search, filter by media type, and sort club documents instantly.
                  </p>
                </div>

                <div className="sm:border-l sm:border-zinc-200/85 sm:pl-6 dark:sm:border-zinc-800">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                    <HardDrive className="h-4 w-4" />
                  </div>
                  <h2 className="ts-title mt-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Enforce quotas
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    Atomic storage checks stop concurrent uploads at each MB/GB cap.
                  </p>
                </div>

                <div className="sm:border-l sm:border-zinc-200/85 sm:pl-6 dark:sm:border-zinc-800">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400">
                    <Lock className="h-4 w-4" />
                  </div>
                  <h2 className="ts-title mt-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Tenant isolated
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    Row-Level Security prevents any cross-organization metadata access.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Visual Showcase Rail */}
            <div className="animate-fade-in space-y-5 lg:col-span-5">
              {/* Showcase Card 1: Effortless Navigation */}
              <div className="rounded-2xl border border-zinc-200/90 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/80">
                <div className="rounded-xl border border-zinc-100 bg-zinc-50/90 p-3 dark:border-zinc-800 dark:bg-zinc-950/70">
                  <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      CSE Dept / Semester Notes
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-zinc-600 shadow-2xs dark:bg-zinc-900 dark:text-zinc-300">
                      <Search className="h-3 w-3" /> Quick find
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-1.5">
                    {[
                      { name: 'OS_Unit3_Handout.pdf', meta: 'v2 Â· 2.4 MB', color: 'text-orange-600' },
                      { name: 'Lab_Evaluation_Sheet.xlsx', meta: 'v4 Â· 640 KB', color: 'text-emerald-600' },
                    ].map((row) => (
                      <div
                        key={row.name}
                        className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs shadow-2xs dark:bg-zinc-900"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className={`h-3.5 w-3.5 shrink-0 ${row.color}`} />
                          <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                            {row.name}
                          </span>
                        </div>
                        <span className="tabular-nums shrink-0 font-mono text-[11px] text-zinc-400">
                          {row.meta}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <h3 className="ts-title mt-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Effortless navigation
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  Quickly filter folders, switch between club vaults, and restore older file
                  revisions without breaking your flow.
                </p>
              </div>

              {/* Showcase Card 2: Share with Ease (Dark translucent glass over warm/blue glow) */}
              <div className="rounded-2xl border border-zinc-200/90 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/80">
                <div className="relative overflow-hidden rounded-xl bg-zinc-950 p-4 text-white">
                  <div className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full bg-amber-500/30 blur-2xl" />
                  <div className="pointer-events-none absolute -bottom-12 -left-8 h-36 w-36 rounded-full bg-orange-600/35 blur-2xl" />

                  <div className="relative space-y-2.5">
                    <div className="flex items-center justify-between rounded-full bg-white/95 py-1 pr-1 pl-3 text-[11px] text-zinc-700 shadow-sm">
                      <span className="truncate font-mono">coordinator@abes.ac.in</span>
                      <span className="rounded-full bg-zinc-900 px-3 py-1 text-[10px] font-semibold text-white">
                        Invite
                      </span>
                    </div>

                    <div className="space-y-1.5 rounded-xl border border-white/15 bg-white/10 p-2.5 backdrop-blur-md">
                      <div className="flex items-center justify-between text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 text-[10px] font-bold">
                            AV
                          </span>
                          <div>
                            <div className="font-medium text-white">Ananya Verma</div>
                            <div className="text-[10px] text-zinc-300">Org Admin Â· Upload &amp; Share</div>
                          </div>
                        </div>
                        <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-zinc-200">
                          Active
                        </span>
                      </div>

                      <div className="flex items-center justify-between border-t border-white/10 pt-1.5 text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-zinc-950">
                            RG
                          </span>
                          <div>
                            <div className="font-medium text-white">Rohan Gupta</div>
                            <div className="text-[10px] text-zinc-300">Member Â· Read &amp; Download</div>
                          </div>
                        </div>
                        <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-zinc-200">
                          24h TTL
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-0.5">
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-medium text-zinc-100 backdrop-blur-sm">
                        <FileCheck2 className="h-3 w-3 text-emerald-400" /> 60s Signed URL
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-medium text-zinc-100 backdrop-blur-sm">
                        <Link2 className="h-3 w-3 text-sky-400" /> SHA-256 Token
                      </span>
                    </div>
                  </div>
                </div>
                <h3 className="ts-title mt-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Share with ease
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  Manage club roles or create expiring links (1h, 24h, 7d, 30d) and revoke access
                  in one click.
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Features & Live Empty Vault Showcase */}
      <section
        id="features"
        className="border-t border-zinc-200/80 bg-white py-16 dark:border-zinc-800 dark:bg-zinc-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                <UploadCloud className="h-3.5 w-3.5" /> Clean workspace experience
              </span>
              <h2 className="ts-title mt-4 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
                Built to invite action, not overwhelm.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                Every newly created club vault or subfolder opens with a clear, frosted upload
                spaceâ€”guiding coordinators with drag-and-drop uploads, size guardrails, and
                automatic revision tracking from day one.
              </p>

              <div className="mt-6 space-y-3">
                {[
                  {
                    icon: History,
                    title: 'Immutable version history',
                    text: 'Every re-upload increments v1 â†’ v2 without overwriting previous objects in Storage.',
                  },
                  {
                    icon: Database,
                    title: 'Real-time storage accounting',
                    text: 'All versions count transparently toward your MB/GB organization allocation.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/70"
                    >
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-orange-600 shadow-2xs dark:bg-zinc-800 dark:text-orange-400">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.title}
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                          {item.text}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-3xl border border-zinc-200/90 bg-gradient-to-br from-zinc-50 via-orange-50/30 to-amber-50/30 p-5 sm:p-7 dark:border-zinc-800 dark:from-zinc-950 dark:via-orange-950/20 dark:to-zinc-900">
                <EmptyStateBox
                  variant="vault"
                  compact
                  title="This vault folder is ready for files"
                  description="Drag and drop handouts, event assets, or lab reports directly here. Files are stored under tenant-isolated paths."
                  badges={['Max 50 MB / file', 'Auto-versioned', 'Tenant isolated']}
                  primaryAction={{
                    label: session ? 'Open Explorer to Upload' : 'Sign in to Upload',
                    to: session ? '/orgs' : '/auth',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architecture Pipeline Section */}
      <section id="architecture" className="border-t border-zinc-200/80 py-16 dark:border-zinc-800">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold tracking-wider text-orange-600 uppercase dark:text-orange-400">
              Stateless Cloud Architecture
            </span>
            <h2 className="ts-title mt-2 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
              Multi-tenant isolation from browser to object bucket.
            </h2>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Zero server memory state. Every HTTP request carries a verified JWT through REST
              endpoints into PostgreSQL RLS and private Supabase Storage.
            </p>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { icon: Globe, title: 'React Frontend', desc: 'SPA on Vercel with responsive UI' },
              { icon: KeyRound, title: 'Supabase Auth', desc: 'JWT session & role claims' },
              { icon: Server, title: 'REST API Layer', desc: 'Stateless validation & signed URLs' },
              { icon: Database, title: 'PostgreSQL RLS', desc: 'Tenant-scoped metadata & quotas' },
              { icon: HardDrive, title: 'Object Storage', desc: 'Private bucket isolated by org ID' },
            ].map((node, i) => {
              const Icon = node.icon;
              return (
                <div
                  key={node.title}
                  className="relative flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    {i < 4 && (
                      <ArrowRight className="hidden h-3.5 w-3.5 text-zinc-300 lg:block dark:text-zinc-600" />
                    )}
                  </div>
                  <div className="mt-3">
                    <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {node.title}
                    </div>
                    <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{node.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Security & Footer CTA */}
      <section
        id="security"
        className="border-t border-zinc-200/80 bg-white py-16 dark:border-zinc-800 dark:bg-zinc-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: ShieldCheck,
                title: 'Zero Public Bucket URLs',
                desc: 'All file downloads and previews mint short-lived 60-second signed URLs.',
              },
              {
                icon: Lock,
                title: 'Hashed Share Tokens',
                desc: 'Only SHA-256 hashes of 256-bit random tokens are persisted in the database.',
              },
              {
                icon: HardDrive,
                title: 'Row-Level Quota Locks',
                desc: 'Transactional RPCs lock the organization row so concurrent uploads stay under cap.',
              },
              {
                icon: Cloud,
                title: 'Zero-Cost Free Stack',
                desc: 'Built strictly on Vercel, Supabase, and GitHub free tiers with zero paid add-ons.',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5 dark:border-zinc-800 dark:bg-zinc-900/70"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="ts-title mt-3.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <footer className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-zinc-200 pt-8 sm:flex-row sm:items-center dark:border-zinc-800">
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-orange-600 text-white">
                <Cloud className="h-3.5 w-3.5" />
              </div>
              <span className="font-medium text-zinc-800 dark:text-zinc-200">CampusDrive</span>
              <span>Â· ABES Clubs &amp; Departments Cloud Vault</span>
            </div>

            <div className="flex items-center gap-4 text-xs font-medium">
              <Link
                to="/auth"
                className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                Sign in
              </Link>
              <Link
                to="/auth?mode=register"
                className="text-orange-600 hover:text-orange-700 dark:text-orange-400"
              >
                Create account
              </Link>
            </div>
          </footer>
        </div>
      </section>
    </div>
  );
}
