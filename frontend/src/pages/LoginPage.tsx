import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CivicLogoMark } from '../components/landing/LandingNavbar';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fromPath = (location.state as { from?: { pathname?: string } } | null)
    ?.from?.pathname;

  useEffect(() => {
    if (user) {
      navigate(user.role === 'ADMIN' ? '/admin' : '/dashboard', {
        replace: true,
      });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const authenticated = await login({
        email: email.trim(),
        password,
        remember_me: rememberMe,
      });

      const defaultDest =
        authenticated.role === 'ADMIN' ? '/admin' : '/dashboard';
      const canUseFrom =
        fromPath &&
        fromPath !== '/login' &&
        fromPath !== '/signup' &&
        (authenticated.role === 'ADMIN' ||
          fromPath === '/report' ||
          fromPath.startsWith('/issues/') ||
          fromPath === '/dashboard');

      navigate(canUseFrom ? fromPath : defaultDest, { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="civic-dark-shell relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#060a13] px-4 py-10 text-slate-100">
      {/* Blurred radial gradient orbs behind glass card */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="animate-orb-a absolute -top-24 left-1/4 h-[26rem] w-[26rem] rounded-full blur-[130px]"
          style={{
            background:
              'radial-gradient(circle, rgba(20,184,166,0.28) 0%, rgba(16,185,129,0.10) 60%, transparent 78%)',
          }}
        />
        <div
          className="animate-orb-b absolute -bottom-24 right-1/4 h-[26rem] w-[26rem] rounded-full blur-[130px]"
          style={{
            background:
              'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(99,102,241,0.12) 60%, transparent 78%)',
          }}
        />
      </div>

      <div className="animate-hero-enter relative z-10 mx-auto my-auto w-full max-w-md">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/" className="group inline-flex items-center gap-2.5">
            <CivicLogoMark />
            <span className="font-editorial text-lg font-bold tracking-tight text-white transition-colors group-hover:text-teal-300">
              CivicLens AI
            </span>
          </Link>
          <Link
            to="/"
            className="btn-glass-secondary rounded-lg px-3 py-1.5 text-xs font-semibold text-teal-300"
          >
            &larr; Public Home
          </Link>
        </div>

        <div className="rounded-2xl border border-white/10 border-t-white/25 bg-white/5 p-7 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_25px_60px_-15px_rgba(2,6,23,0.82)]">
          <h1 className="font-editorial text-2xl font-bold text-white">
            Sign in to CivicLens AI
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Access your citizen complaint tracker or municipal administration
            portal.
          </p>

          {error ? (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-slate-200"
              >
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 pr-3 pl-9 text-sm text-white placeholder:text-slate-400 focus:border-teal-400/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-200"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 pr-10 pl-9 text-sm text-white placeholder:text-slate-400 focus:border-teal-400/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-2.5 right-2.5 rounded p-1 text-slate-400 hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-white/25 bg-white/10 text-teal-500 focus:ring-teal-500"
                />
                <span>Remember me for 30 days</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-glass-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </form>

          <p className="mt-6 border-t border-white/10 pt-5 text-center text-xs text-slate-400">
            New to CivicLens AI?{' '}
            <Link
              to="/signup"
              className="font-semibold text-teal-300 hover:text-teal-200 hover:underline"
            >
              Create a citizen account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
