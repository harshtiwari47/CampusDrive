import {
  ArrowRight,
  ArrowUpRight,
  Clock,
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
  ShieldCheck,
  Sun,
  UploadCloud,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { VaultConstellationSvg } from '@/components/BrandAssets';
import { BrandLogo } from '@/components/BrandLogo';
import { EmptyStateBox } from '@/components/EmptyStateBox';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

export function LandingPage() {
  const { session } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'top' | 'features' | 'how-it-works' | 'privacy'>('top');

  // Track active section deterministically without double-highlighting or missing short footer sections
  useEffect(() => {
    const ids = ['top', 'features', 'how-it-works', 'privacy'] as const;
    let raf = 0;

    const updateActive = () => {
      raf = 0;
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 48;
      if (nearBottom) {
        setActiveSection('privacy');
        return;
      }
      let current: (typeof ids)[number] = 'top';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 160) {
          current = id;
        }
      }
      setActiveSection(current);
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(updateActive);
    };

    updateActive();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const navLinkClass = (id: 'top' | 'features' | 'how-it-works' | 'privacy') =>
    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors ${
      activeSection === id
        ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-800 dark:text-stone-50'
        : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white'
    }`;

  const primaryHref = session ? '/orgs' : '/auth?mode=register';
  const primaryLabel = session ? 'Open Vault' : 'Get Started';

  return (
    <div className="bg-dot-grid min-h-screen overflow-x-hidden bg-[#F5F4F0] text-stone-900 dark:bg-[#0D0C0B] dark:text-stone-100">
      <div className="bg-landing-canvas">
        {/* Top Floating Navigation Bar */}
        <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-white/80 backdrop-blur-md dark:border-stone-800/80 dark:bg-stone-950/80">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <Link to="/" className="flex items-center">
              <BrandLogo variant="full" size="sm" />
            </Link>

            <nav
              aria-label="Primary"
              className="hidden items-center gap-1 rounded-full border border-stone-200/80 bg-stone-100/70 p-1 text-xs font-medium md:flex dark:border-stone-800 dark:bg-stone-900/80"
            >
              <a
                href="#top"
                aria-current={activeSection === 'top' ? 'location' : undefined}
                className={navLinkClass('top')}
              >
                <Home className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                <span>Home</span>
              </a>
              <a
                href="#features"
                aria-current={activeSection === 'features' ? 'location' : undefined}
                className={navLinkClass('features')}
              >
                Features
              </a>
              <a
                href="#how-it-works"
                aria-current={activeSection === 'how-it-works' ? 'location' : undefined}
                className={navLinkClass('how-it-works')}
              >
                How it works
              </a>
              <a
                href="#privacy"
                aria-current={activeSection === 'privacy' ? 'location' : undefined}
                className={navLinkClass('privacy')}
              >
                Privacy
              </a>
            </nav>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-900 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <Link
                to={session ? '/orgs' : '/auth'}
                className="hidden items-center gap-1.5 rounded-full bg-gradient-to-r from-stone-900 via-stone-800 to-orange-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-95 sm:inline-flex dark:from-orange-600 dark:via-orange-600 dark:to-amber-600"
              >
                <span>{session ? 'Open Vault' : 'Login / Register'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((o) => !o)}
                aria-label="Toggle navigation menu"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 md:hidden dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="animate-fade-in border-t border-stone-200 bg-white px-4 py-3 md:hidden dark:border-stone-800 dark:bg-stone-950">
              <div className="flex flex-col gap-1 text-sm">
                <a
                  href="#features"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 font-medium text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-900"
                >
                  Features
                </a>
                <a
                  href="#how-it-works"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 font-medium text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-900"
                >
                  How it works
                </a>
                <a
                  href="#privacy"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 font-medium text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-900"
                >
                  Privacy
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
              <div className="inline-flex max-w-full items-center gap-2.5 rounded-full border border-stone-200/90 bg-white/80 py-1 pr-3.5 pl-1.5 shadow-xs backdrop-blur-sm dark:border-stone-800 dark:bg-stone-900/75">
                <div className="flex shrink-0 -space-x-2">
                  {[
                    { code: 'CS', bg: 'bg-orange-600' },
                    { code: 'IT', bg: 'bg-stone-800' },
                    { code: 'AC', bg: 'bg-amber-600' },
                    { code: 'EC', bg: 'bg-stone-600' },
                  ].map((b) => (
                    <span
                      key={b.code}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-[9px] font-bold tracking-tight text-white dark:border-stone-900 ${b.bg}`}
                    >
                      {b.code}
                    </span>
                  ))}
                </div>
                <span className="truncate text-xs font-medium text-stone-700 dark:text-stone-300">
                  For ABES Clubs &amp; Departments
                </span>
              </div>

              <h1 className="mt-7 text-3xl leading-[1.1] font-medium tracking-tight text-stone-900 sm:text-5xl lg:text-[3.4rem] dark:text-stone-50">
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
                <span className="font-editorial bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500 bg-clip-text pr-1 text-4xl italic text-transparent sm:text-6xl lg:text-[4rem]">
                  organized
                </span>
                .
              </h1>

              <p className="mt-5 max-w-xl break-words text-base leading-relaxed text-stone-600 dark:text-stone-400">
                Keep event photos, notes, and department documents in one shared space — with
                automatic backups of older versions and simple expiring links.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to={primaryHref}
                  className="inline-flex items-center gap-2 rounded-full bg-stone-950 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-stone-800 dark:bg-orange-600 dark:hover:bg-orange-700"
                >
                  <span>{primaryLabel}</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white/85 px-6 py-3 text-sm font-medium text-stone-700 backdrop-blur-sm transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900/80 dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  <span>Learn more</span>
                </a>
              </div>

              {/* Bottom 3-Column Feature Highlights */}
              <div className="mt-12 grid gap-6 border-t border-stone-200/85 pt-7 sm:grid-cols-3 dark:border-stone-800">
                <div>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400">
                    <Clock className="h-4 w-4" />
                  </div>
                  <h2 className="ts-title mt-3 text-sm font-semibold text-stone-900 dark:text-stone-100">
                    Find files fast
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                    Search, filter by file type, and sort club folders in seconds.
                  </p>
                </div>

                <div className="sm:border-l sm:border-stone-200/85 sm:pl-6 dark:sm:border-stone-800">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                    <HardDrive className="h-4 w-4" />
                  </div>
                  <h2 className="ts-title mt-3 text-sm font-semibold text-stone-900 dark:text-stone-100">
                    Clear space limits
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                    Every club gets its own storage allowance so space stays fair.
                  </p>
                </div>

                <div className="sm:border-l sm:border-stone-200/85 sm:pl-6 dark:sm:border-stone-800">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                    <Lock className="h-4 w-4" />
                  </div>
                  <h2 className="ts-title mt-3 text-sm font-semibold text-stone-900 dark:text-stone-100">
                    Private to your team
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                    Only members of your club or department can view your files.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Visual Showcase Rail */}
            <div className="space-y-5 lg:col-span-5">
              {/* Showcase Card 1: Effortless Navigation */}
              <div className="animate-fade-in stagger-2 rounded-2xl border border-stone-200/90 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-stone-800 dark:bg-stone-900/80">
                <div className="rounded-xl border border-stone-100 bg-stone-50/90 p-3 dark:border-stone-800 dark:bg-stone-950/70">
                  <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                    <span className="font-medium text-stone-700 dark:text-stone-300">
                      CSE Dept / Semester Notes
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-stone-600 shadow-2xs dark:bg-stone-900 dark:text-stone-300">
                      <Search className="h-3 w-3" /> Quick find
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-1.5">
                    {[
                      { name: 'OS_Unit3_Handout.pdf', meta: 'v2 · 2.4 MB', color: 'text-orange-600' },
                      { name: 'Lab_Evaluation_Sheet.xlsx', meta: 'v4 · 640 KB', color: 'text-stone-600 dark:text-stone-300' },
                    ].map((row) => (
                      <div
                        key={row.name}
                        className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs shadow-2xs dark:bg-stone-900"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className={`h-3.5 w-3.5 shrink-0 ${row.color}`} />
                          <span className="truncate font-medium text-stone-800 dark:text-stone-200">
                            {row.name}
                          </span>
                        </div>
                        <span className="tabular-nums shrink-0 font-mono text-[11px] text-stone-400">
                          {row.meta}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <h3 className="ts-title mt-4 text-sm font-semibold text-stone-900 dark:text-stone-100">
                  Effortless navigation
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                  Quickly filter folders, switch between club vaults, and restore older file
                  revisions without breaking your flow.
                </p>
              </div>

              {/* Showcase Card 2: Share with Ease (Dark translucent glass over warm orange glow) */}
              <div className="animate-fade-in stagger-3 rounded-2xl border border-stone-200/90 bg-white/85 p-5 shadow-xs backdrop-blur-md dark:border-stone-800 dark:bg-stone-900/80">
                <div className="relative overflow-hidden rounded-xl bg-stone-950 p-4 text-white">
                  <div className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full bg-amber-500/30 blur-2xl" />
                  <div className="pointer-events-none absolute -bottom-12 -left-8 h-36 w-36 rounded-full bg-orange-600/35 blur-2xl" />

                  <div className="relative space-y-2.5">
                    <div className="flex items-center justify-between rounded-full bg-white/95 py-1 pr-1 pl-3 text-[11px] text-stone-700 shadow-sm">
                      <span className="truncate font-mono">coordinator@abes.ac.in</span>
                      <span className="rounded-full bg-stone-900 px-3 py-1 text-[10px] font-semibold text-white">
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
                            <div className="text-[10px] text-stone-300">Org Admin · Upload &amp; Share</div>
                          </div>
                        </div>
                        <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-stone-200">
                          Active
                        </span>
                      </div>

                      <div className="flex items-center justify-between border-t border-white/10 pt-1.5 text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-stone-950">
                            RG
                          </span>
                          <div>
                            <div className="font-medium text-white">Rohan Gupta</div>
                            <div className="text-[10px] text-stone-300">Member · Read &amp; Download</div>
                          </div>
                        </div>
                        <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-stone-200">
                          24h TTL
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-0.5">
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-medium text-stone-100 backdrop-blur-sm">
                        <FileCheck2 className="h-3 w-3 text-orange-300" /> Auto-expiring link
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-medium text-stone-100 backdrop-blur-sm">
                        <Link2 className="h-3 w-3 text-orange-200" /> Revoke anytime
                      </span>
                    </div>
                  </div>
                </div>
                <h3 className="ts-title mt-4 text-sm font-semibold text-stone-900 dark:text-stone-100">
                  Share with ease
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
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
        className="border-t border-stone-200/80 bg-white py-16 dark:border-stone-800 dark:bg-stone-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                <UploadCloud className="h-3.5 w-3.5" /> Clean workspace experience
              </span>
              <h2 className="ts-title mt-4 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
                Built to invite action, not overwhelm.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                Every new club folder starts clean and ready for drag-and-drop uploads, so your
                team always knows where to drop posters, reports, and class handouts.
              </p>

              <div className="mt-6 space-y-3">
                {[
                  {
                    icon: History,
                    title: 'Keep older versions safe',
                    text: 'Uploaded an updated sheet by mistake? View history and restore any earlier copy in one click.',
                  },
                  {
                    icon: Database,
                    title: 'See your space at a glance',
                    text: 'Track how much space your club uses and how much remains — including saved older versions.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3 rounded-xl border border-stone-200/80 bg-stone-50/70 p-3.5 dark:border-stone-800 dark:bg-stone-900/70"
                    >
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-orange-600 shadow-2xs dark:bg-stone-800 dark:text-orange-400">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          {item.title}
                        </div>
                        <div className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                          {item.text}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-3xl border border-stone-200/90 bg-gradient-to-br from-stone-50 via-orange-50/30 to-amber-50/30 p-5 sm:p-7 dark:border-stone-800 dark:from-stone-950 dark:via-orange-950/20 dark:to-stone-900">
                <EmptyStateBox
                  variant="vault"
                  compact
                  title="This folder is ready for your files"
                  description="Drag and drop event posters, syllabus PDFs, or lab reports directly here. Only your club or department members can see them."
                  badges={['Up to 50 MB per file', 'Old versions saved', 'Private to your club']}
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

      {/* How It Works Section */}
      <section id="how-it-works" className="border-t border-stone-200/80 py-16 dark:border-stone-800">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid items-end gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="text-xs font-semibold tracking-wider text-orange-600 uppercase dark:text-orange-400">
                How It Works
              </span>
              <h2 className="ts-title mt-2 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
                Simple for every club, coordinator, and student.
              </h2>
              <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
                No setup headaches. Get your team organized and sharing files in minutes.
              </p>
            </div>
            <div className="hidden lg:col-span-5 lg:flex lg:justify-end">
              <VaultConstellationSvg className="w-72 opacity-90" />
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: KeyRound, title: 'Create your account', desc: 'Sign in with your college email to get started.' },
              { icon: Globe, title: 'Open your club or dept', desc: 'Switch smoothly between every team you belong to.' },
              { icon: UploadCloud, title: 'Upload & organize', desc: 'Create folders, star key files, and track versions.' },
              { icon: Link2, title: 'Share with a timer', desc: 'Send a download link that expires automatically.' },
            ].map((node, i) => {
              const Icon = node.icon;
              return (
                <div
                  key={node.title}
                  className="relative flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    {i < 3 && (
                      <ArrowRight className="hidden h-3.5 w-3.5 text-stone-300 lg:block dark:text-stone-600" />
                    )}
                  </div>
                  <div className="mt-3.5">
                    <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      {node.title}
                    </div>
                    <div className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                      {node.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Privacy & Peace of Mind */}
      <section
        id="privacy"
        className="border-t border-stone-200/80 bg-white py-16 dark:border-stone-800 dark:bg-stone-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: ShieldCheck,
                title: 'Private by default',
                desc: 'Files uploaded inside one club stay completely invisible to every other club.',
              },
              {
                icon: Clock,
                title: 'Links that expire',
                desc: 'Choose 1 hour, 24 hours, 7 days, or 30 days — and cancel any link anytime.',
              },
              {
                icon: Lock,
                title: 'Control team access',
                desc: 'Club admins decide who can upload new files, share links, or just download.',
              },
              {
                icon: HardDrive,
                title: 'Never lose a file',
                desc: 'Every update saves the previous version so you can restore it whenever needed.',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-xl border border-stone-200 bg-stone-50/70 p-5 dark:border-stone-800 dark:bg-stone-900/70"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="ts-title mt-3.5 text-sm font-semibold text-stone-900 dark:text-stone-100">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <footer className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-stone-200 pt-8 sm:flex-row sm:items-center dark:border-stone-800">
            <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
              <BrandLogo variant="full" size="sm" />
              <span>· ABES Clubs &amp; Departments Cloud Vault</span>
            </div>

            <div className="flex items-center gap-4 text-xs font-medium">
              <Link
                to="/auth"
                className="text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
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
