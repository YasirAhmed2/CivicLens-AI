import { ArrowRight, Building2, MapPin, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export function HeroSection() {
  return (
    <section
      id="home"
      className="relative isolate overflow-hidden bg-[#172B3A]"
    >
      {/* Full-cover urban infrastructure background photograph */}
      <img
        src="/images/public_infrastructure.jpg"
        alt="Urban street intersection with sidewalks, crosswalks, and municipal infrastructure"
        className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
      />
      {/* Editorial readability scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-r from-[#172B3A]/92 via-[#172B3A]/78 to-[#145C46]/55"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-12 lg:gap-12 lg:py-32">
        {/* Content on top of full-cover background */}
        <div className="animate-hero-enter lg:col-span-6">
          <h1 className="font-editorial text-3xl font-bold tracking-tight text-[#F8FAF7] sm:text-4xl lg:text-[3rem] lg:leading-[1.12]">
            Your city&apos;s problems deserve more than another complaint form.
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
            Report public infrastructure issues through photos, voice or text.
            CivicLens AI transforms citizen reports into structured, prioritized
            actions for the right departments.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link
              to="/report"
              className="btn-civic-primary group inline-flex items-center gap-2 rounded-md px-6 py-3.5 text-sm font-semibold text-white"
            >
              <span>Report an Issue</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 rounded-md border border-white/30 bg-white/12 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/22"
            >
              <span>Explore How It Works</span>
            </a>
          </div>
        </div>

        {/* Light frosted glass triage preview over hero background */}
        <div className="animate-hero-enter-delayed lg:col-span-6">
          <div className="overflow-hidden rounded-xl border border-white/60 bg-white/92 backdrop-blur-xl shadow-[0_24px_56px_-16px_rgba(15,23,42,0.38)] transition-transform duration-300 hover:-translate-y-1">
            <div className="flex items-center justify-between border-b border-[#E5ECE8] bg-[#F8FAF7]/85 px-5 py-3 text-xs">
              <span className="font-mono font-semibold text-[#172B3A]">
                Ticket CL-1011
              </span>
              <span className="rounded border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                Under Review
              </span>
            </div>

            <div className="grid sm:grid-cols-5">
              <div className="overflow-hidden bg-[#172B3A] sm:col-span-2">
                <img
                  src="/images/pothole.jpg"
                  alt="Citizen-submitted photograph of an asphalt pothole on an urban road"
                  className="h-56 w-full object-cover transition-transform duration-500 hover:scale-105 sm:h-full"
                />
              </div>

              <div className="flex flex-col justify-between space-y-4 p-5 sm:col-span-3 sm:p-6">
                <div>
                  <h2 className="font-editorial text-base font-bold text-[#172B3A]">
                    Deep asphalt crater in active commuter lane
                  </h2>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#667085]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#145C46]" />
                    <span>Jinnah Avenue near Sector G-9</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-[#E5ECE8] bg-[#F8FAF7] p-3">
                    <span className="block text-[11px] text-[#667085]">
                      Category
                    </span>
                    <span className="mt-0.5 block font-semibold text-[#172B3A]">
                      Road Infrastructure
                    </span>
                  </div>
                  <div className="rounded-lg border border-orange-200 bg-orange-50/75 p-3">
                    <span className="block text-[11px] text-orange-800">
                      Priority
                    </span>
                    <span className="mt-0.5 inline-flex items-center gap-1 font-semibold text-orange-800">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      High
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-[#DCEDE5] bg-[#F3F8F5] p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[#145C46]">
                    <Building2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Road Maintenance</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#667085]">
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
