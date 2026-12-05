import { FeaturesAndCategoriesSections } from '../components/landing/FeaturesAndCategoriesSections';
import { HeroSection } from '../components/landing/HeroSection';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { ProblemAndProcessSections } from '../components/landing/ProblemAndProcessSections';
import { SolutionsTrustAndFooter } from '../components/landing/SolutionsTrustAndFooter';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F8FAF7] text-[#172B3A]">
      <LandingNavbar />
      <main>
        <HeroSection />
        <ProblemAndProcessSections />
        <FeaturesAndCategoriesSections />
        <SolutionsTrustAndFooter />
      </main>
    </div>
  );
}
