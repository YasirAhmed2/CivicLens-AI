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
    <div className="flex min-h-screen flex-col justify-between bg-[#F8FAF7] px-4 py-10 text-[#172B3A]">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <CivicLogoMark />
            <span className="font-editorial text-lg font-bold tracking-tight text-[#172B3A]">
              CivicLens AI
            </span>
          </Link>
          <Link
            to="/"
            className="text-xs font-semibold text-[#145C46] hover:underline"
          >
            &larr; Public Home
          </Link>
        </div>

        <div className="rounded-lg border border-[#DCE5DF] bg-white p-7 shadow-xs">
          <h1 className="font-editorial text-2xl font-bold text-[#172B3A]">
            Sign in to CivicLens AI
          </h1>
          <p className="mt-1.5 text-sm text-[#667085]">
            Access your citizen complaint tracker or municipal administration
            portal.
          </p>

          {error ? (
            <div className="mt-4 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-[#172B3A]"
              >
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#667085]" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-md border border-[#CFDAD3] bg-white py-2 pr-3 pl-9 text-sm text-[#172B3A] placeholder:text-slate-400 focus:border-[#145C46] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[#172B3A]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#667085]" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-md border border-[#CFDAD3] bg-white py-2 pr-10 pl-9 text-sm text-[#172B3A] placeholder:text-slate-400 focus:border-[#145C46] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-2 right-2.5 rounded p-1 text-[#667085] hover:text-[#172B3A]"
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
              <label className="inline-flex items-center gap-2 text-xs text-[#667085]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-[#145C46] focus:ring-[#145C46]"
                />
                <span>Remember me for 30 days</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#145C46] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#104A38] disabled:opacity-60"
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

          <p className="mt-6 border-t border-[#E5ECE8] pt-5 text-center text-xs text-[#667085]">
            New to CivicLens AI?{' '}
            <Link
              to="/signup"
              className="font-semibold text-[#145C46] hover:underline"
            >
              Create a citizen account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
