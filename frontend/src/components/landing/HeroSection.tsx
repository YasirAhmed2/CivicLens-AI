import { ArrowRight, Building2, MapPin, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export function HeroSection() {
  return (
    <section
      id="home"
      className="relative isolate overflow-hidden border-b border-white/10"
    >
      {/* Full-cover urban infrastructure background photograph */}
      <img
        src="/images/public_infrastructure.jpg"
        alt="Urban street intersection with sidewalks, crosswalks, and municipal infrastructure"
        className="absolute inset-0 -z-30 h-full w-full object-cover object-center opacity-35"
      />
      {/* Dark glass atmospheric scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20 bg-gradient-to-br from-[#060a13]/95 via-[#07111e]/85 to-[#06181a]/80"
      />
      {/* Radial gradient orbs behind glass card */}
      <div
        aria-hidden="true"
        className="animate-orb-a pointer-events-none absolute top-12 right-12 -z-10 h-80 w-80 rounded-full blur-[110px]"
        style={{
          background:
            'radial-gradient(circle, rgba(20,184,166,0.34) 0%, rgba(56,189,248,0.12) 60%, transparent 78%)',
        }}
      />
      <div
        aria-hidden="true"
        className="animate-orb-b pointer-events-none absolute -bottom-16 left-10 -z-10 h-72 w-72 rounded-full blur-[110px]"
        style={{
          background:
            'radial-gradient(circle, rgba(99,102,241,0.22) 0%, rgba(16,185,129,0.12) 60%, transparent 78%)',
        }}
      />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-12 lg:gap-12 lg:py-32">
        {/* Content on top of full-cover background */}
        <div className="animate-hero-enter lg:col-span-6">
          <h1 className="font-editorial text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[3.1rem] lg:leading-[1.12]">
            Your city&apos;s problems deserve more than another complaint form.
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Report public infrastructure issues through photos, voice or text.
            CivicLens AI transforms citizen reports into structured, prioritized
            actions for the right departments.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link
              to="/report"
              className="btn-glass-primary group inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white"
            >
              <span>Report an Issue</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <a
              href="#how-it-works"
              className="btn-glass-secondary inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-slate-100"
            >
              <span>Explore How It Works</span>
            </a>
          </div>
        </div>

        {/* Frosted Dark-Glass Triage Card over glowing orbs */}
        <div className="animate-hero-enter-delayed lg:col-span-6">
          <div className="glass-surface glass-interactive overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-5 py-3 text-xs">
              <span className="font-mono font-semibold text-teal-300">
                Ticket CL-1011
              </span>
              <span className="rounded-md border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-200">
                Under Review
              </span>
            </div>

            <div className="grid sm:grid-cols-5">
              <div className="overflow-hidden bg-slate-950/60 sm:col-span-2">
                <img
                  src="/images/pothole.jpg"
                  alt="Citizen-submitted photograph of an asphalt pothole on an urban road"
                  className="h-56 w-full object-cover opacity-90 transition-transform duration-500 hover:scale-105 sm:h-full"
                />
              </div>

              <div className="flex flex-col justify-between space-y-4 p-5 sm:col-span-3 sm:p-6">
                <div>
                  <h2 className="font-editorial text-base font-bold text-white">
                    Deep asphalt crater in active commuter lane
                  </h2>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-300">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-400" />
                    <span>Jinnah Avenue near Sector G-9</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <span className="block text-[11px] text-slate-400">
                      Category
                    </span>
                    <span className="mt-0.5 block font-semibold text-white">
                      Road Infrastructure
                    </span>
                  </div>
                  <div className="rounded-xl border border-orange-400/30 bg-orange-500/15 p-3">
                    <span className="block text-[11px] text-orange-200">
                      Priority
                    </span>
                    <span className="mt-0.5 inline-flex items-center gap-1 font-semibold text-orange-200">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      High
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-teal-400/25 bg-teal-500/10 p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-teal-300">
                    <Building2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Road Maintenance</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    Visual evidence: crumbling pavement edge and pooled water.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
