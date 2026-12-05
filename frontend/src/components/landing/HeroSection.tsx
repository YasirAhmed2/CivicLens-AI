import { ArrowRight, Building2, CheckCircle2, MapPin, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export function HeroSection() {
  return (
    <section
      id="home"
      className="border-b border-[#DCE5DF] bg-[#F8FAF7] py-14 sm:py-20 lg:py-24"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* Editorial Copy Column */}
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-md border border-[#C3DBD0] bg-[#DCEDE5] px-3 py-1 text-xs font-semibold tracking-wide text-[#145C46] uppercase">
            <span>CivicLens AI · Public Infrastructure Triage</span>
          </div>

          <h1 className="font-editorial mt-5 text-3xl font-bold tracking-tight text-[#172B3A] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.14]">
            Your city&apos;s problems deserve more than another complaint form.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#667085] sm:text-lg">
            Report public infrastructure issues through photos, voice or text.
            CivicLens AI transforms citizen reports into structured, prioritized
            actions for the right departments.
          </p>

          <p className="mt-3 text-xs font-semibold tracking-wide text-[#145C46] uppercase">
            Turning citizen evidence into intelligent civic action.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <Link
              to="/report"
              className="inline-flex items-center gap-2 rounded-md bg-[#145C46] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#104A38]"
            >
              <span>Report an Issue</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 rounded-md border border-[#172B3A]/20 bg-white px-5 py-3 text-sm font-semibold text-[#172B3A] transition-colors hover:bg-[#DCEDE5]/40"
            >
              <span>Explore How It Works</span>
            </a>
          </div>
        </div>

        {/* Realistic Product Triage Preview Column */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-lg border border-[#CFDAD3] bg-white shadow-sm">
            {/* Browser/Record Bar */}
            <div className="flex items-center justify-between border-b border-[#E5ECE8] bg-[#F3F7F4] px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-mono font-semibold text-[#172B3A]">
                <span>Ticket CL-1011</span>
                <span className="text-[#667085] font-sans font-normal">
                  · Structured Triage Preview
                </span>
              </div>
              <span className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                Under Review
              </span>
            </div>

            <div className="grid sm:grid-cols-5">
              {/* Real Civic Issue Photo */}
              <div className="sm:col-span-2 bg-[#172B3A]">
                <img
                  src="/images/pothole.jpg"
                  alt="Citizen-submitted photograph of an asphalt pothole on an urban road"
                  className="h-56 w-full object-cover sm:h-full"
                />
              </div>

              {/* Structured AI Record Fields */}
              <div className="space-y-3.5 p-5 sm:col-span-3">
                <div>
                  <div className="text-[11px] font-semibold tracking-wide text-[#667085] uppercase">
                    Citizen Evidence &amp; Location
                  </div>
                  <h2 className="mt-1 text-sm font-bold text-[#172B3A]">
                    Deep asphalt crater in active commuter lane
                  </h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#667085]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#145C46]" />
                    <span>Jinnah Avenue near Sector G-9</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 border-t border-[#E5ECE8] pt-3 text-xs">
                  <div className="rounded border border-[#E5ECE8] bg-[#F8FAF7] p-2.5">
                    <span className="block text-[10px] font-semibold text-[#667085] uppercase">
                      AI Classification
                    </span>
                    <span className="mt-0.5 block font-semibold text-[#172B3A]">
                      Road Infrastructure
                    </span>
                  </div>
                  <div className="rounded border border-orange-200 bg-orange-50/70 p-2.5">
                    <span className="block text-[10px] font-semibold text-orange-800 uppercase">
                      Provisional Priority
                    </span>
                    <span className="mt-0.5 inline-flex items-center gap-1 font-semibold text-orange-800">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      High (Advisory)
                    </span>
                  </div>
                </div>

                <div className="rounded border border-[#DCEDE5] bg-[#F3F8F5] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#145C46]">
                      <Building2 className="h-3.5 w-3.5" />
                      Recommended: Road Maintenance
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#667085]">
                    Visual evidence: crumbling pavement edge, pooled water.
                    Awaiting administrator confirmation.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#667085]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#145C46]" />
                  <span>
                    Actual output fields generated by CivicLens AI triage
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
