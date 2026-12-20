import { AlertCircle, ArrowLeft, Lock, Mail, Moon, Sun, User } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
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
      <div className="animate-fade-in mx-auto grid w-full max-w-4xl overflow-hidden rounded-3xl border border-stone-200/90 bg-white shadow-sm lg:grid-cols-12 dark:border-stone-800 dark:bg-stone-900">
        {/* Left Minimal Showcase Panel */}
        <div
          className="relative hidden flex-col justify-between overflow-hidden bg-[#141210] p-10 text-stone-100 lg:col-span-5 lg:flex"
          style={{
            backgroundImage:
              'radial-gradient(circle at 88% 14%, rgba(249, 115, 22, 0.22) 0%, rgba(20, 18, 16, 0) 52%), radial-gradient(circle at 12% 92%, rgba(234, 88, 12, 0.14) 0%, rgba(20, 18, 16, 0) 48%)',
          }}
        >
          <Link to="/" className="inline-flex w-fit items-center">
            <BrandLogo variant="full" size="md" tone="light" surface="dark" />
          </Link>

          <div className="my-12 space-y-6">
            <h2 className="ts-title text-3xl leading-[1.15] tracking-tight text-white">
              Simple file storage for every campus team.
            </h2>
            <p className="text-sm leading-relaxed text-stone-400">
              Keep club folders, past versions, and timed links neatly organized in one private place.
            </p>

            <ul className="space-y-3 pt-2 text-sm text-stone-300">
              {[
                'Private to each club or department',
                'Older file versions kept safe',
                'Links that expire automatically',
              ].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-stone-500">ABES Engineering College</p>
        </div>

        {/* Right Auth Form */}
        <div className="p-7 sm:p-10 lg:col-span-7">
          <div className="mb-8 flex items-center justify-between">
            <div className="lg:hidden">
              <BrandLogo variant="full" size="sm" />
            </div>
            <Link
              to="/"
              className="hidden items-center gap-1.5 text-xs font-medium text-stone-500 transition-colors hover:text-stone-900 lg:inline-flex dark:text-stone-400 dark:hover:text-stone-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to home</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl border border-stone-200 p-2 text-stone-600 transition-colors hover:bg-stone-100 dark:border-stone-800 dark:text-stone-300 dark:hover:bg-stone-800"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <div>
            <h1 className="ts-title text-2xl tracking-tight text-stone-900 dark:text-stone-50">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="mt-1.5 text-sm text-stone-500 dark:text-stone-400">
              {mode === 'login'
                ? 'Sign in with your registered email.'
                : 'Use your email to join a club or department.'}
            </p>
          </div>

          <div className="mt-6 flex rounded-xl border border-stone-200 bg-stone-50 p-1 dark:border-stone-800 dark:bg-stone-950">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-800 dark:text-stone-100'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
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
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-800 dark:text-stone-100'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              Create account
            </button>
          </div>

          {!configured && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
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
            <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
              {error}
            </div>
          )}

          {infoMessage && (
            <div className="mt-5 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-xs text-orange-900 dark:border-orange-900/60 dark:bg-orange-950/50 dark:text-orange-200">
              {infoMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Full name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-stone-400" />
                    <input
                      id="auth-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pr-3 pl-9 text-sm outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950 dark:focus:border-orange-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-roll"
                    className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Roll number (optional)
                  </label>
                  <input
                    id="auth-roll"
                    type="text"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="e.g. 2500320100001"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950 dark:focus:border-orange-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-stone-400" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@abes.ac.in"
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pr-3 pl-9 text-sm outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950 dark:focus:border-orange-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-stone-400" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pr-3 pl-9 text-sm outline-none transition-colors focus:border-orange-600 dark:border-stone-700 dark:bg-stone-950 dark:focus:border-orange-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !configured}
              className="mt-2 w-full rounded-xl bg-stone-900 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-orange-600 dark:hover:bg-orange-500"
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
