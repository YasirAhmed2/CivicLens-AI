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
import { Reveal } from './Reveal';

const SECONDARY_FEATURES = [
  {
    title: 'Intelligent prioritization',
    description:
      'Provisional urgency scoring weighs visible physical danger, accessibility impact, infrastructure damage, citizen urgency, and visual confidence—preventing duplicate volume alone from inflating severity.',
    icon: Gauge,
  },
  {
    title: 'Duplicate intelligence',
    description:
      'Gemini text embeddings, category matching, and geographic proximity surface potentially similar complaints for administrator review without automatically merging records.',
    icon: CopyCheck,
  },
  {
    title: 'Department recommendation',
    description:
      'Configurable routing rules map each complaint category to the responsible municipal department while allowing staff to confirm or override every assignment.',
    icon: Building2,
  },
  {
    title: 'Complaint tracking',
    description:
      'Each submission receives a structured ticket ID and audit-logged status lifecycle from Submitted through Under Review, Assigned, In Progress, and Resolved.',
    icon: ClipboardCheck,
  },
  {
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
      {/* Core Features Section */}
      <section
        id="features"
        className="border-b border-[#DCE5DF] bg-white py-20 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal className="max-w-2xl">
            <h2 className="font-editorial text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl">
              Built for structured civic intake and accountable municipal triage.
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <Reveal className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF7] p-7 transition-colors hover:border-[#B8D4C7]">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded border border-[#C3DBD0] bg-[#DCEDE5] text-[#145C46]">
                <Camera className="h-5 w-5" />
              </span>
              <h3 className="font-editorial mt-5 text-lg font-bold text-[#172B3A]">
                Multimodal reporting
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#667085]">
                Citizens can upload scene photographs, record or attach voice
                complaints in Urdu or English, type brief descriptions, and pin
                location coordinates without guessing technical categories.
              </p>
            </Reveal>

            <Reveal
              delayMs={80}
              className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF7] p-7 transition-colors hover:border-[#B8D4C7]"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded border border-[#C3DBD0] bg-[#DCEDE5] text-[#145C46]">
                <ScanEye className="h-5 w-5" />
              </span>
              <h3 className="font-editorial mt-5 text-lg font-bold text-[#172B3A]">
                Gemini AI understanding
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#667085]">
                Gemini extracts visible evidence, flags uncertain observations
                when images or audio are unclear, translates spoken complaints
                for citizen review, and produces Zod-validated JSON records.
              </p>
            </Reveal>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SECONDARY_FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <Reveal
                  key={feat.title}
                  delayMs={idx * 50}
                  className="rounded-lg border border-[#E5ECE8] bg-white p-6 transition-colors hover:border-[#C3DBD0]"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#DCE5DF] bg-[#F8FAF7] text-[#145C46]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-[#172B3A]">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#667085]">
                    {feat.description}
                  </p>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Issue Categories Section */}
      <section className="border-b border-[#DCE5DF] bg-[#F8FAF7] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal className="max-w-2xl">
            <h2 className="font-editorial text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl">
              Built around the everyday infrastructure cities maintain.
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {ISSUE_CATEGORIES.map((cat, idx) => {
              const Icon = cat.icon;
              return (
                <Reveal
                  key={cat.name}
                  delayMs={idx * 45}
                  className="group overflow-hidden rounded-lg border border-[#DCE5DF] bg-white transition-shadow duration-200 hover:shadow-md"
                >
                  <div className="h-48 w-full overflow-hidden border-b border-[#E5ECE8] bg-[#172B3A]">
                    <img
                      src={cat.image}
                      alt={cat.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-[#145C46]" />
                      <h3 className="text-base font-bold text-[#172B3A]">
                        {cat.name}
                      </h3>
                    </div>
                    <p className="mt-1.5 text-sm text-[#667085]">
                      {cat.subtitle}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
