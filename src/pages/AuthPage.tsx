import { AlertCircle, Cloud, Lock, Mail, Moon, Sun, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useFeedback } from '@/components/ToastAndConfirm';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

export function AuthPage() {
  const { session, configured, signIn, signUp } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notify } = useFeedback();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/orgs';

  const [mode, setMode] = useState<'login' | 'register'>('login');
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
          throw new Error('Enter your full name to register.');
        }
        const res = await signUp({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          rollNumber: rollNumber.trim() || undefined,
        });
        if (res.needsEmailConfirmation) {
          setInfoMessage(
            'Account created. Confirm your email from your inbox before signing in.'
          );
          setMode('login');
        } else {
          notify('Account created and signed in.', 'success');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Check your email and password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-stone-50 px-4 py-8 dark:bg-[#0b0d11]">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
            <Cloud className="h-5 w-5" />
          </div>
          <div>
            <div className="ts-title text-base text-slate-900 dark:text-slate-100">CampusDrive</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              ABES Club & Department File Vault
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-lg border border-stone-200 bg-white p-2 text-slate-600 hover:bg-stone-100 dark:border-slate-800 dark:bg-[#11141a] dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <div className="mx-auto my-8 w-full max-w-md rounded-xl border border-stone-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-[#11141a]">
        <div className="mb-5">
          <h1 className="ts-title text-lg text-slate-900 dark:text-slate-100">
            {mode === 'login' ? 'Sign in to your organization vault' : 'Create your CampusDrive account'}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Access isolated files, version history, and expiring share links for your ABES club or department.
          </p>
        </div>

        {!configured && (
          <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Supabase Environment Not Configured</span>
            </div>
            <p className="mt-1 leading-relaxed">
              Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to <code className="font-mono">.env</code>{' '}
              and run the migrations in <code className="font-mono">supabase/migrations/</code>.
            </p>
          </div>
        )}

        <div className="mb-5 flex rounded-lg border border-stone-200 bg-stone-50 p-1 dark:border-slate-800 dark:bg-[#0b0d11]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-sm font-medium transition-colors ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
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
            className={`flex-1 rounded-md py-1.5 text-sm font-medium transition-colors ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Create account
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-200">
            {error}
          </div>
        )}

        {infoMessage && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-200">
            {infoMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Harsh Tiwari"
                    className="w-full rounded-lg border border-stone-200 bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-[#0b0d11]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  ABES Roll Number (Optional)
                </label>
                <input
                  type="text"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="e.g. 2200320100047"
                  className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-[#0b0d11]"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@abes.ac.in"
                className="w-full rounded-lg border border-stone-200 bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-[#0b0d11]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-lg border border-stone-200 bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-[#0b0d11]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !configured}
            className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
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

      <p className="mx-auto text-center text-xs text-slate-500 dark:text-slate-400">
        Tenant isolation enforced by PostgreSQL Row Level Security and private signed storage URLs.
      </p>
    </div>
  );
}
