import React from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { AppProvider, useApp } from './components/AppContext';
import { ViewState } from './data/i18n';
import { VillageHub } from './components/VillageHub';
import { ChallengePage } from './components/ChallengePage';

const GameShell: React.FC = () => {
  const { currentView } = useApp();

  const renderView = () => {
    switch (currentView) {
      case ViewState.HUB:
        return <VillageHub />;
      case ViewState.PORTFOLIO:
        return <ChallengePage variant="PORTFOLIO" />;
      case ViewState.ARCADE:
        return <ChallengePage variant="ARCADE" />;
      case ViewState.GALLERY:
        return <ChallengePage variant="GALLERY" />;
      default:
        return <VillageHub />;
    }
  };

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-gray-900 font-sans text-white">
      <AnimatePresence mode="wait">
        <motion.main
          key={currentView}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="relative h-full w-full"
        >
          {renderView()}
        </motion.main>
      </AnimatePresence>
    </div>
  );
};

export const App: React.FC = () => (
  <MotionConfig reducedMotion="user">
    <AppProvider>
      <GameShell />
    </AppProvider>
  </MotionConfig>
);

export default App;
