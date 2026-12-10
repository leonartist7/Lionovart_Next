"use client";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLionJourney } from "./lion-journey/LionJourney";
import HeroClientProof from "./HeroClientProof";
import HeroTrustLine from "./HeroTrustLine";

export default function TrustPlacement({ slot }: { slot: "video" }) {
  const { t } = useLanguage();
  const journey = useLionJourney();
  return <div ref={journey?.proof} className="trust-placement" data-trust-slot={slot}>
    <div className="trust-placement-content">
      <HeroClientProof linked={false} compact />
      <HeroTrustLine text={t.hero.trustLine} />
    </div>
  </div>;
}
