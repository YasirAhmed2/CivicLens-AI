import { FeaturesAndCategoriesSections } from '../components/landing/FeaturesAndCategoriesSections';
import { HeroSection } from '../components/landing/HeroSection';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { ProblemAndProcessSections } from '../components/landing/ProblemAndProcessSections';
import { SolutionsTrustAndFooter } from '../components/landing/SolutionsTrustAndFooter';

export function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#060a13] text-slate-100">
      {/* Ambient blurred radial gradient orbs behind glass containers */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="animate-orb-a absolute -top-32 left-1/4 h-[34rem] w-[34rem] rounded-full blur-[150px]"
          style={{
            background:
              'radial-gradient(circle, rgba(20,184,166,0.22) 0%, rgba(16,185,129,0.08) 55%, transparent 78%)',
          }}
        />
        <div
          className="animate-orb-b absolute top-1/2 -right-28 h-[36rem] w-[36rem] rounded-full blur-[150px]"
          style={{
            background:
              'radial-gradient(circle, rgba(56,189,248,0.18) 0%, rgba(99,102,241,0.10) 55%, transparent 78%)',
          }}
        />
        <div
          className="animate-orb-a absolute -bottom-32 -left-24 h-[30rem] w-[30rem] rounded-full blur-[140px]"
          style={{
            background:
              'radial-gradient(circle, rgba(16,185,129,0.18) 0%, rgba(45,212,191,0.06) 55%, transparent 78%)',
          }}
        />
      </div>

      <div className="relative z-10">
        <LandingNavbar />
        <main>
          <HeroSection />
          <ProblemAndProcessSections />
          <FeaturesAndCategoriesSections />
          <SolutionsTrustAndFooter />
        </main>
      </div>
    </div>
  );
}
