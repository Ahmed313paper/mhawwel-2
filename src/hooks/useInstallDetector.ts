import { useCallback, useEffect, useState } from 'react';

export const MUHAWWIL_APK_URL = 'https://github.com/Ahmed313paper/project/releases/download/v2.0/muhwwil.apk';

export type DetectedOS =
  | 'harmony'
  | 'android'
  | 'ios'
  | 'windows'
  | 'macos'
  | 'linux';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function detectUserOS(): DetectedOS {
  if (typeof navigator === 'undefined') return 'linux';
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const maxTouchPoints = navigator.maxTouchPoints || 0;

  if (/HarmonyOS|OpenHarmony|HMSCore/i.test(ua)) {
    return 'harmony';
  }
  if (/Android/i.test(ua)) {
    return 'android';
  }
  // iPhone, iPad, iPod, plus iPadOS reporting MacIntel with touch points > 1
  if (/iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/Win/i.test(platform) || /Windows/i.test(ua)) {
    return 'windows';
  }
  if (/Mac/i.test(platform) || /Macintosh/i.test(ua)) {
    return 'macos';
  }
  return 'linux';
}

export function checkIsInstalledApp(): boolean {
  if (typeof window === 'undefined') return false;
  const standaloneMedia = window.matchMedia?.('(display-mode: standalone)').matches;
  const iosStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  const androidApkBridge =
    typeof (window as unknown as { MuhawwilAndroid?: unknown }).MuhawwilAndroid !== 'undefined' ||
    document.referrer.startsWith('android-app://');
  return Boolean(standaloneMedia || iosStandalone || androidApkBridge);
}

export function useInstallDetector() {
  const [detectedOS, setDetectedOS] = useState<DetectedOS>(() => detectUserOS());
  const [isInstalledApp, setIsInstalledApp] = useState<boolean>(() => checkIsInstalledApp());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);

  useEffect(() => {
    setDetectedOS(detectUserOS());
    setIsInstalledApp(checkIsInstalledApp());

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalledApp(true);
      setDeferredPrompt(null);
    };

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    const handleDisplayChange = () => {
      setIsInstalledApp(checkIsInstalledApp());
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener?.('change', handleDisplayChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', handleDisplayChange);
    };
  }, []);

  const triggerPwaInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalledApp(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  /**
   * Clears Cache Storage and forces Service Worker update while preserving IndexedDB & localStorage.
   */
  const forceCheckAndUpdate = useCallback(async (): Promise<'updated' | 'latest'> => {
    setIsCheckingUpdate(true);
    try {
      let hadUpdate = false;
      if ('caches' in window) {
        const keys = await caches.keys();
        if (keys.length > 0) {
          await Promise.all(keys.map((key) => caches.delete(key)));
        }
      }
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            hadUpdate = true;
          }
        }
      }
      return hadUpdate ? 'updated' : 'latest';
    } finally {
      setIsCheckingUpdate(false);
    }
  }, []);

  return {
    detectedOS,
    isInstalledApp,
    canPromptPwa: Boolean(deferredPrompt),
    apkUrl: MUHAWWIL_APK_URL,
    isCheckingUpdate,
    triggerPwaInstall,
    forceCheckAndUpdate,
  };
}
