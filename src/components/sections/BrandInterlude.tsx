'use client';

import { useEffect, useId } from 'react';
import { useLenis } from 'lenis/react';
import { useIntroLifecycle } from '@/components/ui/IntroLifecycle';
import { useLanguage } from '@/contexts/LanguageContext';
import { useDissolveStage } from '@/hooks/useDissolveStage';
import { ScenePortal, usePinnedScene } from './service-world/PinnedScene';
import styles from './BrandInterlude.module.css';

export default function BrandInterlude({ inFlow = false }: { inFlow?: boolean }) {
  const { runway, stage } = useDissolveStage({ inFlow });
  const scene = usePinnedScene();
  const lenis = useLenis();
  const { released } = useIntroLifecycle();
  const { locale } = useLanguage();
  const title = useId();
  const french = locale === 'fr';

  // The initial hash can resolve against the reading layout before the
  // shared scene pins. Restore it using the ready scroll owner's geometry.
  useEffect(() => {
    if (inFlow || !scene?.target || !released || location.hash !== '#brand-principle') return;
    let next = 0;
    const frame = requestAnimationFrame(() => { next = requestAnimationFrame(() => {
      const marker = runway.current;
      if (!marker || location.hash !== '#brand-principle') return;
      const top = scrollY + marker.getBoundingClientRect().top;
      if (lenis) {
        lenis.resize();
        lenis.scrollTo(top, { immediate: true, force: true, userData: { navigation: true } });
      } else window.scrollTo({ top, behavior: 'instant' });
    }); });
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(next); };
  }, [lenis, released, runway, scene?.target, inFlow]);

  const chapter = <div ref={stage} role="region" aria-labelledby={title} className={styles.chapter}
        data-scene-chapter="interlude" data-brand-statement data-nav-surface="light">
        <div className={styles.copy}>
          <h2 id={title}>
            {french ? 'Votre marque fait une promesse.' : 'Your brand makes the promise.'}{' '}
            <em>{french ? 'Vos systèmes vous aident à la tenir.' : 'Your systems help you keep it.'}</em>
          </h2>
          <p>{french
            ? 'Nous relions stratégie, design, contenu et technologie pour offrir une expérience cohérente à chaque point de contact.'
            : 'We connect strategy, design, content and technology so customers get the same experience wherever they meet your brand.'}</p>
        </div>
      </div>;
  return <div ref={runway} id="brand-principle" className={styles.runway} data-brand-in-flow={inFlow}>
    {inFlow ? chapter : <ScenePortal>{chapter}</ScenePortal>}
  </div>;
}
