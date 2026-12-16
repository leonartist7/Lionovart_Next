'use client';

import { useId } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useDissolveStage } from '@/hooks/useDissolveStage';
import { ScenePortal } from './service-world/PinnedScene';
import styles from './BrandInterlude.module.css';

export default function BrandInterlude() {
  const { runway, stage } = useDissolveStage();
  const { locale } = useLanguage();
  const title = useId();
  const french = locale === 'fr';

  return <div ref={runway} id="brand-principle" className={styles.runway}>
    <ScenePortal>
      <div ref={stage} role="region" aria-labelledby={title} className={styles.chapter}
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
      </div>
    </ScenePortal>
  </div>;
}
