import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CivicLogoMark } from '../components/landing/LandingNavbar';
import { useAuth } from '../context/AuthContext';

export function SignupPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      navigate(user.role === 'ADMIN' ? '/admin' : '/dashboard', {
        replace: true,
      });
    }
  }, [user, navigate]);

  const rules = [
    { label: 'At least 8 characters', met: password.length >= 8 },
    { label: 'One uppercase letter', met: /[A-Z]/.test(password) },
    { label: 'One lowercase letter', met: /[a-z]/.test(password) },
    { label: 'One number', met: /[0-9]/.test(password) },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (rules.some((r) => !r.met)) {
      setError(
        'Password must be at least 8 characters with uppercase, lowercase, and a number.',
      );
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        confirm_password: confirmPassword,
      });
      setSuccess('Citizen account created. Redirecting to your dashboard...');
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to create account.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#F7F9F7] px-4 py-10 text-[#172B3A]">
      {/* Subtle daylight sage backdrop wash behind frosted card */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="absolute -top-24 right-1/4 h-[26rem] w-[26rem] rounded-full blur-[120px]"
          style={{
            background:
              'radial-gradient(circle, rgba(20,92,70,0.10) 0%, rgba(220,237,229,0.35) 55%, transparent 78%)',
          }}
        />
        <div
          className="absolute -bottom-24 left-1/4 h-[26rem] w-[26rem] rounded-full blur-[120px]"
          style={{
            background:
              'radial-gradient(circle, rgba(23,43,58,0.08) 0%, rgba(226,232,240,0.28) 55%, transparent 78%)',
          }}
        />
      </div>

      <div className="animate-hero-enter relative z-10 mx-auto my-auto w-full max-w-md">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/" className="group inline-flex items-center gap-2.5">
            <CivicLogoMark />
            <span className="font-editorial text-lg font-bold tracking-tight text-[#172B3A] transition-colors group-hover:text-[#145C46]">
              CivicLens AI
            </span>
          </Link>
          <Link
            to="/"
            className="btn-civic-secondary rounded-lg px-3 py-1.5 text-xs font-semibold text-[#145C46]"
          >
            &larr; Public Home
          </Link>
        </div>

        <div className="glass-surface rounded-2xl p-7">
          <h1 className="font-editorial text-2xl font-bold text-[#172B3A]">
            Create a Citizen Account
          </h1>
          <p className="mt-1.5 text-sm text-[#667085]">
            Register to submit civic reports, attach evidence, and track
            resolution updates.
          </p>

          {error ? (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          ) : null}

          {success ? (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>{success}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="signup-name"
                className="block text-xs font-semibold text-[#172B3A]"
              >
                Full Name
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#667085]" />
                <input
                  id="signup-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ayesha Khan"
                  className="w-full rounded-lg border border-[#CFDAD3] bg-white/90 py-2 pr-3 pl-9 text-sm text-[#172B3A] placeholder:text-slate-400 focus:border-[#145C46] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="block text-xs font-semibold text-[#172B3A]"
              >
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#667085]" />
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ayesha@example.com"
                  className="w-full rounded-lg border border-[#CFDAD3] bg-white/90 py-2 pr-3 pl-9 text-sm text-[#172B3A] placeholder:text-slate-400 focus:border-[#145C46] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-password"
                className="block text-xs font-semibold text-[#172B3A]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#667085]" />
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full rounded-lg border border-[#CFDAD3] bg-white/90 py-2 pr-10 pl-9 text-sm text-[#172B3A] placeholder:text-slate-400 focus:border-[#145C46] focus:outline-none"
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

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {rules.map((r) => (
                  <div
                    key={r.label}
                    className={`flex items-center gap-1.5 text-[11px] ${
                      r.met ? 'font-medium text-[#145C46]' : 'text-[#667085]'
                    }`}
                  >
                    <CheckCircle2
                      className={`h-3 w-3 shrink-0 ${
                        r.met ? 'text-[#145C46]' : 'text-slate-300'
                      }`}
                    />
                    <span>{r.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-confirm"
                className="block text-xs font-semibold text-[#172B3A]"
              >
                Confirm Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#667085]" />
                <input
                  id="signup-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full rounded-lg border border-[#CFDAD3] bg-white/90 py-2 pr-3 pl-9 text-sm text-[#172B3A] placeholder:text-slate-400 focus:border-[#145C46] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-civic-primary inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating account...</span>
                </>
              ) : (
                <span>Create Citizen Account</span>
              )}
            </button>
          </form>

          <p className="mt-6 border-t border-[#E5ECE8] pt-5 text-center text-xs text-[#667085]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#145C46] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
