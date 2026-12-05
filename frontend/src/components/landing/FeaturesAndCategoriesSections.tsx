import {
  Building2,
  Camera,
  ClipboardCheck,
  CopyCheck,
  Droplets,
  Gauge,
  Landmark,
  Lightbulb,
  Route,
  ScanEye,
  Trash2,
  Waves,
  Wrench,
} from 'lucide-react';

const SECONDARY_FEATURES = [
  {
    code: 'C',
    title: 'Intelligent prioritization',
    description:
      'Provisional urgency scoring weighs visible physical danger, accessibility impact, infrastructure damage, citizen urgency, and visual confidence—preventing duplicate volume alone from inflating severity.',
    icon: Gauge,
  },
  {
    code: 'D',
    title: 'Duplicate intelligence',
    description:
      'Gemini text embeddings, category matching, and geographic proximity surface potentially similar complaints for administrator review without automatically merging records.',
    icon: CopyCheck,
  },
  {
    code: 'E',
    title: 'Department recommendation',
    description:
      'Configurable routing rules map each complaint category to the responsible municipal department while allowing staff to confirm or override every assignment.',
    icon: Building2,
  },
  {
    code: 'F',
    title: 'Complaint tracking',
    description:
      'Each submission receives a structured ticket ID and audit-logged status lifecycle from Submitted through Under Review, Assigned, In Progress, and Resolved.',
    icon: ClipboardCheck,
  },
  {
    code: 'G',
    title: 'Administrative management',
    description:
      'Authorized municipal teams filter complaints, inspect evidence, view geographic maps, export PDF briefs, and query records through CivicLens Copilot.',
    icon: Wrench,
  },
] as const;

const ISSUE_CATEGORIES = [
  {
    name: 'Road infrastructure',
    subtitle: 'Potholes, cracked asphalt, damaged carriageways',
    image: '/images/pothole.jpg',
    icon: Route,
  },
  {
    name: 'Waste management',
    subtitle: 'Overflowing municipal bins, uncollected refuse',
    image: '/images/garbage.jpg',
    icon: Trash2,
  },
  {
    name: 'Water supply',
    subtitle: 'Pressurized pipe leaks, damaged valves, bursts',
    image: '/images/water_leak.jpg',
    icon: Droplets,
  },
  {
    name: 'Drainage',
    subtitle: 'Clogged storm grates, blocked culverts, standing water',
    image: '/images/blocked_drain.jpg',
    icon: Waves,
  },
  {
    name: 'Street lighting',
    subtitle: 'Broken lamp poles, dark walkways, feeder outages',
    image: '/images/streetlight.jpg',
    icon: Lightbulb,
  },
  {
    name: 'Public infrastructure',
    subtitle: 'Sidewalks, curb ramps, crosswalks, guardrails, civic facilities',
    image: '/images/public_infrastructure.jpg',
    icon: Landmark,
  },
] as const;

export function FeaturesAndCategoriesSections() {
  return (
    <>
      {/* 7. Core Features Section */}
      <section
        id="features"
        className="border-b border-[#DCE5DF] bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#145C46] uppercase">
              Platform Capabilities
            </p>
            <h2 className="font-editorial mt-3 text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl">
              Built for structured civic intake and accountable municipal triage.
            </h2>
          </div>

          {/* Primary multimodal + AI understanding row */}
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF7] p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#C3DBD0] bg-[#DCEDE5] text-[#145C46]">
                  <Camera className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs font-semibold text-[#667085]">
                  01 · Multimodal Reporting
                </span>
              </div>
              <h3 className="font-editorial mt-4 text-lg font-bold text-[#172B3A]">
                Photo, voice and text-based submissions
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#667085]">
                Citizens can upload scene photographs, record or attach voice
                complaints in Urdu or English, type brief descriptions, and pin
                location coordinates without guessing technical categories.
              </p>
            </div>

            <div className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF7] p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#C3DBD0] bg-[#DCEDE5] text-[#145C46]">
                  <ScanEye className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs font-semibold text-[#667085]">
                  02 · Gemini AI Understanding
                </span>
              </div>
              <h3 className="font-editorial mt-4 text-lg font-bold text-[#172B3A]">
                Visual issue recognition and contextual interpretation
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#667085]">
                Gemini extracts visible evidence, flags uncertain observations
                when images or audio are unclear, translates spoken complaints
                for citizen review, and produces Zod-validated JSON records.
              </p>
            </div>
          </div>

          {/* Secondary features editorial grid */}
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SECONDARY_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.code}
                  className="rounded-lg border border-[#E5ECE8] bg-white p-6"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#DCE5DF] bg-[#F8FAF7] text-[#145C46]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#667085]">
                      {feat.code}
                    </span>
                  </div>
                  <h3 className="mt-3.5 text-base font-bold text-[#172B3A]">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#667085]">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. Issue Categories Section */}
      <section className="border-b border-[#DCE5DF] bg-[#F8FAF7] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#145C46] uppercase">
                Supported Categories
              </p>
              <h2 className="font-editorial mt-3 text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl">
                Built around the everyday infrastructure cities maintain.
              </h2>
            </div>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {ISSUE_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <div
                  key={cat.name}
                  className="overflow-hidden rounded-lg border border-[#DCE5DF] bg-white"
                >
                  {cat.image ? (
                    <div className="h-44 w-full overflow-hidden border-b border-[#E5ECE8] bg-[#172B3A]">
                      <img
                        src={cat.image}
                        alt={cat.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex h-44 w-full flex-col items-center justify-center border-b border-[#E5ECE8] bg-[#DCEDE5]/60 px-6 text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-md border border-[#B8D4C7] bg-white text-[#145C46]">
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className="mt-3 text-xs font-semibold text-[#145C46]">
                        Sidewalks · Guardrails · Public Facilities
                      </span>
                    </div>
                  )}
                  <div className="p-5">
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-[#145C46]" />
                      <h3 className="text-base font-bold text-[#172B3A]">
                        {cat.name}
                      </h3>
                    </div>
                    <p className="mt-1 text-sm text-[#667085]">
                      {cat.subtitle}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
