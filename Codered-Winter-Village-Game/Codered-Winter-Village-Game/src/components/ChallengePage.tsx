import React from 'react';
import { useApp } from './AppContext';
import { ViewState } from '../data/i18n';
import { Eyebrow, InteriorShell } from './PixelDrawings';

interface ChallengeConfig {
  num: string;
  title: string;
  markWord: string;
  subtitle: string;
  lastView: string;
}

const CHALLENGES: Record<'PORTFOLIO' | 'ARCADE' | 'GALLERY', ChallengeConfig> = {
  PORTFOLIO: {
    num: '01',
    title: 'Challenge 1',
    markWord: 'Challenge 1',
    subtitle: 'Codered’26 — Challenge 1.',
    lastView: 'PORTFOLIO',
  },
  ARCADE: {
    num: '02',
    title: 'Challenge 2',
    markWord: 'Challenge 2',
    subtitle: 'Codered’26 — Challenge 2.',
    lastView: 'ARCADE',
  },
  GALLERY: {
    num: '03',
    title: 'Challenge 3',
    markWord: 'Challenge 3',
    subtitle: 'Codered’26 — Challenge 3.',
    lastView: 'GALLERY',
  },
};

export const ChallengePage: React.FC<{ variant: 'PORTFOLIO' | 'ARCADE' | 'GALLERY' }> = ({
  variant,
}) => {
  const { setCurrentView } = useApp();
  const cfg = CHALLENGES[variant];

  const handleBack = () => {
    sessionStorage.setItem('lastView', cfg.lastView);
    setCurrentView(ViewState.HUB);
  };

  return (
    <InteriorShell
      title={cfg.title}
      markWord={cfg.markWord}
      subtitle={cfg.subtitle}
      eyebrow={<Eyebrow n={cfg.num}>CODERED’26</Eyebrow>}
      onBack={handleBack}
    >
      <a href="/winter-challenges" target="_top" className="inline-block rounded-lg bg-amber-100 px-8 py-4 text-lg font-bold text-green-950">Open challenges &amp; submit proof</a>
    </InteriorShell>
  );
};
