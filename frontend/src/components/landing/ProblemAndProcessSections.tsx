import { AlertTriangle } from 'lucide-react';
import { Reveal } from './Reveal';

const REPORTING_CHALLENGES = [
  {
    title: 'Unstructured citizen complaints',
    detail:
      'Free-form text messages and unorganized photos arrive without standardized categories, severity signals, or actionable summaries.',
  },
  {
    title: 'Repeated and duplicate reports',
    detail:
      'Multiple residents report the same pothole or burst pipe separately, creating redundant tickets across municipal queues.',
  },
  {
    title: 'Delayed issue prioritization',
    detail:
      'Urgent public-safety hazards sit behind routine maintenance requests when staff must manually read every submission first.',
  },
  {
    title: 'Complaints reaching the wrong departments',
    detail:
      'Misrouted tickets bounce between sanitation, water, drainage, and electrical teams before field inspection even begins.',
  },
  {
    title: 'Limited complaint status visibility',
    detail:
      'Once submitted, citizens rarely see whether their report was reviewed, assigned, resolved, or rejected with a clear reason.',
  },
] as const;

const PROCESS_STEPS = [
  {
    num: '01',
    title: 'Report an issue',
    detail:
      'Submit a photograph, a voice note in Urdu or English, or a text description alongside the street location.',
  },
  {
    num: '02',
    title: 'Gemini understands the evidence',
    detail:
      'Multimodal Gemini models interpret visual cues, spoken audio complaints, and written context without inventing unseen facts.',
  },
  {
    num: '03',
    title: 'AI categorizes and assesses the issue',
    detail:
      'Structured JSON validation extracts the civic category, visible evidence, uncertainties, and provisional urgency score.',
  },
  {
    num: '04',
    title: 'Potential duplicates are identified and departments recommended',
    detail:
      'Embedding similarity checks surface related complaints, while configurable rules recommend the responsible municipal unit.',
  },
  {
    num: '05',
    title: 'Administrators review and manage resolution',
    detail:
      'Authorized staff verify AI recommendations, confirm or override routing, and record every status change through resolution.',
  },
] as const;

export function ProblemAndProcessSections() {
  return (
    <>
      {/* Problem Section */}
      <section className="border-b border-[#DCE5DF] bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid items-start gap-14 lg:grid-cols-12">
            <Reveal className="lg:col-span-5">
              <h2 className="font-editorial text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl lg:leading-tight">
                Small infrastructure problems become bigger when reporting fails.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#667085] sm:text-base">
                Cities rarely suffer from a lack of citizen willingness to report
                issues—they struggle to turn fragmented evidence into clear,
                prioritized work across departments.
              </p>

              <div className="mt-8 grid grid-cols-2 gap-4">
                <div className="group overflow-hidden rounded-lg border border-[#DCE5DF] shadow-xs">
                  <img
                    src="/images/blocked_drain.jpg"
                    alt="Blocked roadside stormwater drain with debris and standing water"
                    loading="lazy"
                    className="h-44 w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="group overflow-hidden rounded-lg border border-[#DCE5DF] shadow-xs">
                  <img
                    src="/images/water_leak.jpg"
                    alt="Active municipal water pipe leakage flowing along road shoulder"
                    loading="lazy"
                    className="h-44 w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
              </div>
            </Reveal>

            <Reveal
              delayMs={90}
              className="divide-y divide-[#E5ECE8] rounded-xl border border-[#E5ECE8] bg-[#FAFBF9] px-4 lg:col-span-7"
            >
              {REPORTING_CHALLENGES.map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-4 py-5 transition-colors hover:bg-white/70 sm:px-3"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#DCE5DF] bg-white text-[#145C46] shadow-2xs">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#172B3A] sm:text-base">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#667085]">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </Reveal>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section
        id="how-it-works"
        className="border-b border-[#DCE5DF] bg-[#F8FAF7] py-20 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal className="max-w-2xl">
            <h2 className="font-editorial text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl">
              From a citizen&apos;s observation to an actionable civic report.
            </h2>
          </Reveal>

          <ol className="mt-12 grid gap-8 border-l-2 border-[#C3DBD0] pl-6 lg:grid-cols-5 lg:gap-7 lg:border-l-0 lg:border-t-2 lg:pl-0 lg:pt-9">
            {PROCESS_STEPS.map((step, idx) => (
              <li key={step.num}>
                <Reveal delayMs={idx * 60}>
                  <span className="font-editorial inline-flex h-8 w-8 items-center justify-center rounded border border-[#145C46] bg-[#DCEDE5] text-xs font-bold text-[#145C46]">
                    {step.num}
                  </span>
                  <h3 className="mt-4 text-sm font-bold text-[#172B3A] sm:text-base">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#667085]">
                    {step.detail}
                  </p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
