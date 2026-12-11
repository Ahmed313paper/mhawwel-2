import React, { useEffect } from 'react';
import { LanguageCode } from '../types/app';
import { MuhawwilIconAnimated, MuhawwilWordmark } from './BrandGraphics';

interface SplashScreenProps {
  language: LanguageCode;
  subtitle: string;
  onComplete: () => void;
}

/**
 * Exact 1.5s (1500ms) Cold-Launch Splash Screen on full-screen solid #5B6472.
 * Uses GPU-only transform & opacity choreography and unmounts cleanly at 1500ms.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({
  language,
  subtitle,
  onComplete,
}) => {
  useEffect(() => {
    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, 1500);

    return () => {
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      data-testid="splash-screen"
      className="fixed inset-0 h-[100dvh] w-full safe-top safe-bottom z-50 flex flex-col items-center justify-center pointer-events-none splash-overlay-exit"
      style={{ backgroundColor: '#5B6472' }}
    >
      <div className="flex flex-col items-center gap-5 px-6 text-white">
        <MuhawwilIconAnimated size={128} roundedClass="rounded-3xl" />

        <div className="splash-wordmark flex flex-col items-center gap-2 text-center">
          <MuhawwilWordmark
            language={language}
            height={42}
            accentColor="#CBD5E1"
            className="text-white"
          />
          <span className="text-xs font-medium tracking-wider text-white/90">
            {subtitle} · MIRVA
          </span>
        </div>
      </div>
    </div>
  );
};
