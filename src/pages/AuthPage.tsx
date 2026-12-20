import { AlertCircle, ArrowLeft, Cloud, HardDrive, History, Lock, Mail, Moon, ShieldCheck, Sun, User } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useFeedback } from '@/components/ToastAndConfirm';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

export function AuthPage() {
  const { session, configured, signIn, signUp } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notify } = useFeedback();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/orgs';

  const [mode, setMode] = useState<'login' | 'register'>(() =>
    searchParams.get('mode') === 'register' ? 'register' : 'login'
  );

  useEffect(() => {
    if (searchParams.get('mode') === 'register') {
      setMode('register');
    } else if (searchParams.get('mode') === 'login') {
      setMode('login');
    }
  }, [searchParams]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  if (session && configured) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signIn(email.trim(), password);
        notify('Signed in.', 'success');
      } else {
        if (!fullName.trim()) {
          throw new Error('Enter your full name.');
        }
        const res = await signUp({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          rollNumber: rollNumber.trim() || undefined,
        });
        if (res.needsEmailConfirmation) {
          setInfoMessage('Account created. Confirm your email from your inbox before signing in.');
          setMode('login');
        } else {
          notify('Account created.', 'success');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Check your email and password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-dot-grid flex min-h-screen flex-col justify-center bg-[#F5F4F0] px-4 py-10 dark:bg-[#0D0C0B]">
      <div className="animate-fade-in mx-auto grid w-full max-w-4xl overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm lg:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
        {/* Left Architectural Showcase */}
        <div className="hidden flex-col justify-between border-r border-zinc-200 bg-zinc-900 p-8 text-zinc-100 lg:flex dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-600 text-white">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <div className="ts-title text-base text-white">CampusDrive</div>
              <div className="text-xs text-zinc-400">ABES Multi-Tenant Cloud Vault</div>
            </div>
          </div>

          <div className="space-y-6">
            <h2 className="ts-title text-2xl leading-snug text-white">
              Shared file storage for ABES clubs and departments.
            </h2>
            <div className="space-y-4 text-xs text-zinc-300">
              <div className="flex items-start gap-3">
                <div className="rounded-md bg-zinc-800 p-1.5 text-orange-400">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-medium text-white">Separate organization vaults</div>
                  <div className="mt-0.5 text-zinc-400">
                    Members only see files, folders, and quotas for their own club or department.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="rounded-md bg-zinc-800 p-1.5 text-emerald-400">
                  <HardDrive className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-medium text-white">Enforced storage quotas</div>
                  <div className="mt-0.5 text-zinc-400">
                    Uploads stop automatically once an organization reaches its MB or GB limit.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="rounded-md bg-zinc-800 p-1.5 text-amber-400">
                  <History className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-medium text-white">Version history and expiring links</div>
                  <div className="mt-0.5 text-zinc-400">
                    Restore any previous file version or share time-limited download links.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div />
        </div>

        {/* Right Auth Form */}
        <div className="p-6 sm:p-8">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-2 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-white">
                <Cloud className="h-4 w-4" />
              </div>
              <span className="ts-title text-sm">CampusDrive</span>
            </div>
            <Link
              to="/"
              className="hidden items-center gap-1.5 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900 lg:inline-flex dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to home</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-zinc-200 p-2 text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <h1 className="ts-title text-xl text-zinc-900 dark:text-zinc-100">
            {mode === 'login' ? 'Sign in to CampusDrive' : 'Create your account'}
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {mode === 'login'
              ? 'Use your registered email and password.'
              : 'Register with your email to join an organization.'}
          </p>

          <div className="mt-5 flex rounded-lg border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'register'
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
              }`}
            >
              Create account
            </button>
          </div>

          {!configured && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-center gap-2 font-medium">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Supabase environment not configured</span>
              </div>
              <p className="mt-1">
                Set <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>.
              </p>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
              {error}
            </div>
          )}

          {infoMessage && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200">
              {infoMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Full name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-400" />
                    <input
                      id="auth-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Harsh Tiwari"
                      className="w-full rounded-lg border border-zinc-300 bg-white py-2 pr-3 pl-9 text-sm outline-none transition-colors focus:border-orange-600 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-roll"
                    className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Roll number (optional)
                  </label>
                  <input
                    id="auth-roll"
                    type="text"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="e.g. 2200320100047"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-orange-600 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-400" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@abes.ac.in"
                  className="w-full rounded-lg border border-zinc-300 bg-white py-2 pr-3 pl-9 text-sm outline-none transition-colors focus:border-orange-600 dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-400" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-lg border border-zinc-300 bg-white py-2 pr-3 pl-9 text-sm outline-none transition-colors focus:border-orange-600 dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !configured}
              className="w-full rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-medium text-white transition-[background-color,transform] hover:bg-orange-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
