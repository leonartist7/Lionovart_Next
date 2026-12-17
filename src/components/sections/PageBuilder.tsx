import BrandInterlude from "./BrandInterlude";
import ServiceWorld from "./service-world/ServiceWorld";
import { HeroCompositionProvider } from "./hero-background/HeroComposition";
import HeroBackground from "@/components/sections/hero-background/HeroBackground";
import HeroOpening from "@/components/sections/lion-journey/HeroOpening";
import LionJourney from "@/components/sections/lion-journey/LionJourney";
import { WorkBrowseProvider } from "./selected-work/WorkBrowse";

import AboutScene from "./AboutScene";
import ClosingCTA from "./ClosingCTA";
import ServicesSwitcher from "@/components/sections/ServicesSwitcher";
import SelectedWork from "@/components/sections/SelectedWork";
import ProcessExperience from "@/components/sections/ProcessExperience";
import Testimonials from "@/components/sections/Testimonials";
import { TrailAttractionProvider } from "@/contexts/TrailAttractionContext";

/**
 * Wraps a section for NOVA's in-view tracker and `scroll_to_section` tool.
 * Ids must stay in sync with `NOVA_KNOWLEDGE.page_sections` and prompts.
 */
function NovaSection({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <div data-nova-section={id}>
      {children}
    </div>
  );
}

/** Static landing layout — CMS block map removed (unused; restore from git if needed). */
export function PageBuilder() {
  return (
    <TrailAttractionProvider>
      <div className="relative z-[2]">
        <HeroCompositionProvider>
          <LionJourney>
            <HeroBackground />
            <HeroOpening inFlow />
            <span data-voice-reveal-boundary aria-hidden="true" />
          </LionJourney>
        </HeroCompositionProvider>
        <BrandInterlude />
        <WorkBrowseProvider>
          <ServiceWorld mediaFirst>
            <NovaSection id="services"><ServicesSwitcher /></NovaSection>
            <SelectedWork compact servicesCurves />
          </ServiceWorld>
        </WorkBrowseProvider>
        <AboutScene />
        <ProcessExperience />
        <div id="client-experience">
          <NovaSection id="testimonials"><Testimonials /></NovaSection>
        </div>
        <div id="closing-studio" className="relative bg-bg-closing" data-nav-surface="dark" data-nova-section="closing-cta">
          <ClosingCTA workShowcase />
        </div>
      </div>
    </TrailAttractionProvider>
  );
}
