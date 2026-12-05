import {
  ArrowRight,
  Check,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { CivicLogoMark } from './LandingNavbar';

const CITIZEN_BENEFITS = [
  'Report issues conveniently using photos, voice notes, or plain text.',
  'Track complaint progress across transparent workflow stages.',
  'Review and edit AI-generated complaint details before final submission.',
  'Receive clear status updates including reasons if a ticket is rejected.',
] as const;

const ADMIN_BENEFITS = [
  'Review incoming complaints with attached photographic and audio evidence.',
  'Identify potential duplicates using semantic similarity and proximity.',
  'Assess issue priority with transparent risk-factor explanations.',
  'Assign or override responsible municipal departments.',
  'Track resolution progress across every status transition.',
  'View civic reporting insights and query SQLite data with CivicLens Copilot.',
] as const;

const GEMINI_CAPABILITIES = [
  {
    title: 'Multimodal image understanding',
    text: 'Interprets uploaded street, waste, lighting, water, and drainage photographs to extract observable visual evidence.',
  },
  {
    title: 'Voice complaint interpretation',
    text: 'Processes spoken Urdu and English complaints and provides editable transcripts and summaries for citizen confirmation.',
  },
  {
    title: 'Structured AI-generated reports',
    text: 'Produces schema-validated JSON containing title, category, potential impact, and recommended corrective action.',
  },
  {
    title: 'Contextual issue assessment',
    text: 'Combines citizen descriptions with visual signals while flagging blurry or ambiguous details for human verification.',
  },
  {
    title: 'Intelligent complaint processing',
    text: 'Supports embedding-based duplicate comparisons and grounded database lookups via CivicLens Copilot tool calls.',
  },
] as const;

const TRUST_PRINCIPLES = [
  {
    title: 'Citizen records remain identifiable and traceable',
    text: 'Submitted complaints keep their citizen-provided text, media, coordinates, and timestamps distinct from demonstration data.',
  },
  {
    title: 'AI assessments are advisory recommendations',
    text: 'Gemini classifications, severity estimates, and duplicate matches are clearly labeled as provisional and require human verification.',
  },
  {
    title: 'Administrators control official complaint decisions',
    text: 'Municipal staff confirm or override department assignments, priority levels, duplicate links, and final status transitions.',
  },
  {
    title: 'Trackable status visibility across the lifecycle',
    text: 'Every status transition is recorded in SQLite history with timestamps and the responsible administrator.',
  },
] as const;

const FOOTER_CATEGORIES = [
  'Road infrastructure',
  'Waste management',
  'Water supply',
  'Drainage',
  'Street lighting',
  'Public infrastructure',
] as const;

export function SolutionsTrustAndFooter() {
  return (
    <>
      {/* 9. Two-Sided Platform Section */}
      <section
        id="solutions"
        className="border-b border-[#DCE5DF] bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#145C46] uppercase">
              Two-Sided Platform
            </p>
            <h2 className="font-editorial mt-3 text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl">
              Designed for both citizens on the street and teams at city hall.
            </h2>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-2">
            {/* Citizens */}
            <div className="flex flex-col justify-between rounded-lg border border-[#DCE5DF] bg-[#F8FAF7] p-7">
              <div>
                <div className="inline-flex items-center gap-2 rounded border border-[#C3DBD0] bg-[#DCEDE5] px-2.5 py-1 text-xs font-semibold text-[#145C46]">
                  <Users className="h-3.5 w-3.5" />
                  <span>For Citizens</span>
                </div>
                <h3 className="font-editorial mt-4 text-xl font-bold text-[#172B3A]">
                  Submit clear evidence in under a minute
                </h3>
                <ul className="mt-5 space-y-3">
                  {CITIZEN_BENEFITS.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm text-[#172B3A]"
                    >
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#145C46]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-7 border-t border-[#DCE5DF] pt-5">
                <Link
                  to="/report"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#145C46] hover:underline"
                >
                  <span>Go to Report Submission</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Administrators */}
            <div className="flex flex-col justify-between rounded-lg border border-[#172B3A]/15 bg-white p-7">
              <div>
                <div className="inline-flex items-center gap-2 rounded border border-[#172B3A]/20 bg-[#172B3A] px-2.5 py-1 text-xs font-semibold text-white">
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>For Administrators</span>
                </div>
                <h3 className="font-editorial mt-4 text-xl font-bold text-[#172B3A]">
                  Triage, deduplicate, and route with full oversight
                </h3>
                <ul className="mt-5 space-y-3">
                  {ADMIN_BENEFITS.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm text-[#172B3A]"
                    >
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#145C46]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-7 border-t border-[#E5ECE8] pt-5">
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#172B3A] hover:underline"
                >
                  <span>Open Administrative Dashboard</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10. Gemini AI Section */}
      <section className="border-b border-[#DCE5DF] bg-[#DCEDE5]/45 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-1.5 rounded border border-[#B8D4C7] bg-white px-2.5 py-1 text-xs font-semibold text-[#145C46]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Powered by Google Gemini</span>
              </div>
              <h2 className="font-editorial mt-4 text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl">
                Practical AI assistance—grounded in evidence, never overstated.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#667085]">
                CivicLens AI uses the Google Gemini API strictly to structure
                citizen-submitted evidence, compare semantic similarity, and
                answer grounded operational questions.
              </p>

              <div className="mt-6 rounded-md border border-[#B8D4C7] bg-white p-4 text-xs leading-relaxed text-[#172B3A]">
                <span className="font-bold text-[#145C46]">
                  Scope boundary:{' '}
                </span>
                Gemini does not independently verify physical infrastructure,
                guarantee severity accuracy, or automatically dispatch field
                crews to repair public infrastructure.
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {GEMINI_CAPABILITIES.map((cap) => (
                <div
                  key={cap.title}
                  className="rounded-lg border border-[#C3DBD0] bg-white p-5"
                >
                  <h3 className="text-sm font-bold text-[#172B3A]">
                    {cap.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#667085]">
                    {cap.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 11. Trust & Transparency Section */}
      <section
        id="about"
        className="border-b border-[#DCE5DF] bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#145C46] uppercase">
              <ShieldCheck className="h-4 w-4" />
              <span>Trust &amp; Governance</span>
            </div>
            <h2 className="font-editorial mt-3 text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl">
              Human accountability at every decision point.
            </h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {TRUST_PRINCIPLES.map((item) => (
              <div
                key={item.title}
                className="rounded-lg border border-[#E5ECE8] bg-[#F8FAF7] p-6"
              >
                <h3 className="text-base font-bold text-[#172B3A]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#667085]">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 12. Final CTA */}
      <section className="bg-[#F8FAF7] py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="font-editorial text-2xl font-bold tracking-tight text-[#172B3A] sm:text-3xl lg:text-4xl">
            Make your city&apos;s problems visible. Make their resolution
            trackable.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#667085] sm:text-base">
            Submit a photograph, voice note, or description to see CivicLens AI
            structure evidence for municipal review.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              to="/report"
              className="inline-flex items-center gap-2 rounded-md bg-[#145C46] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#104A38]"
            >
              <span>Submit Your First Report</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-md border border-[#172B3A]/20 bg-white px-6 py-3 text-sm font-semibold text-[#172B3A] transition-colors hover:bg-[#DCEDE5]/40"
            >
              <span>Sign In to Portal</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#172B3A] text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="flex items-center gap-2.5">
                <CivicLogoMark />
                <span className="font-editorial text-lg font-bold tracking-tight">
                  CivicLens AI
                </span>
              </div>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-300">
                Turning citizen evidence into intelligent civic action. Built to
                transform public infrastructure photos, voice notes, and text
                into structured municipal workflows.
              </p>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-xs font-semibold tracking-wider text-[#DCEDE5] uppercase">
                Navigation
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-300">
                <li>
                  <a href="#home" className="hover:text-white">
                    Home
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-white">
                    How it works
                  </a>
                </li>
                <li>
                  <a href="#solutions" className="hover:text-white">
                    Solutions
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-white">
                    Features
                  </a>
                </li>
                <li>
                  <Link to="/report" className="hover:text-white">
                    Report an issue
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-white">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link to="/signup" className="hover:text-white">
                    Citizen Sign up
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4">
              <h3 className="text-xs font-semibold tracking-wider text-[#DCEDE5] uppercase">
                Reporting Categories
              </h3>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-slate-300">
                {FOOTER_CATEGORIES.map((cat) => (
                  <li key={cat}>
                    <Link to="/report" className="hover:text-white">
                      {cat}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-white/15 pt-6 text-xs text-slate-400">
            CivicLens AI · Public Infrastructure Intelligence Platform
          </div>
        </div>
      </footer>
    </>
  );
}
