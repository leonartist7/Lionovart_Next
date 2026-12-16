"use client";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLionJourney } from "./lion-journey/LionJourney";
import OpeningProof from "./OpeningProof";
import HeroTrustLine from "./HeroTrustLine";

export default function TrustPlacement({ slot }: { slot: "hero" | "video" }) {
  const { t } = useLanguage();
  const journey = useLionJourney();
  const laurels = slot === "hero";
  return <div ref={slot === "video" ? journey?.proof : undefined} className="trust-placement" data-trust-slot={slot} data-trust-content={laurels ? "laurels" : "brands"}>
    <div className="trust-placement-content">
      <OpeningProof standalone={false} />
      {!laurels && <HeroTrustLine text={t.hero.trustLine} />}
    </div>
  </div>;
}
