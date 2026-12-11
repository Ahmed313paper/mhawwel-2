import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Download,
  Laptop,
  RefreshCw,
  Share,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import { DetectedOS, MUHAWWIL_APK_URL } from '../hooks/useInstallDetector';
import { MuhawwilIcon } from './BrandGraphics';

interface InstallCenterModalProps {
  open: boolean;
  onClose: () => void;
  t: Translations;
  detectedOS: DetectedOS;
  isInstalledApp: boolean;
  canPromptPwa: boolean;
  isCheckingUpdate: boolean;
  onTriggerPwaInstall: () => Promise<boolean>;
  onForceUpdate: () => Promise<'updated' | 'latest'>;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
  pushLayer: (id: string, onClose: () => void) => void;
  popLayer: (id: string) => void;
}

export const InstallCenterModal: React.FC<InstallCenterModalProps> = ({
  open,
  onClose,
  t,
  detectedOS,
  isInstalledApp,
  canPromptPwa,
  isCheckingUpdate,
  onTriggerPwaInstall,
  onForceUpdate,
  onNotify,
  pushLayer,
  popLayer,
}) => {
  const [otherOpen, setOtherOpen] = useState(false);

  useEffect(() => {
    if (open) {
      pushLayer('install-center-modal', onClose);
      return () => popLayer('install-center-modal');
    } else {
      setOtherOpen(false);
    }
  }, [open, pushLayer, popLayer, onClose]);

  if (!open) return null;

  const osLabel = t.installCenter.osNames[detectedOS];
  const isMobileOS =
    detectedOS === 'android' || detectedOS === 'harmony' || detectedOS === 'ios';

  const handleInstallClick = async () => {
    const accepted = await onTriggerPwaInstall();
    if (!accepted) {
      onNotify(t.installCenter.desktopGuideHint, 'info');
    }
  };

  const handleApkClick = () => {
    if (MUHAWWIL_APK_URL) {
      const a = document.createElement('a');
      a.href = MUHAWWIL_APK_URL;
      a.download = 'Muhawwil-v1.0.0.apk';
      a.click();
    } else {
      onNotify(t.installCenter.apkComingSoon, 'info');
    }
  };

  const handleCheckUpdates = async () => {
    const res = await onForceUpdate();
    if (res === 'updated') {
      window.location.reload();
    } else {
      onNotify(t.settings.upToDateToast, 'success');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: 'var(--overlay-scrim)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.installCenter.modalTitle}
    >
      <div
        className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl p-5 safe-bottom border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-main)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <MuhawwilIcon size={40} roundedClass="rounded-xl" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold truncate">
                {t.installCenter.modalTitle}
              </h2>
              <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                {t.installCenter.deviceDetectedPrefix} {osLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.installCenter.closeBtn}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl shrink-0"
            style={{ backgroundColor: 'var(--bg-subcard)', color: 'var(--text-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Device Status Banner */}
        <div
          className="rounded-xl p-3.5 mb-4 border flex items-center gap-3"
          style={{
            backgroundColor: 'var(--bg-subcard)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {isMobileOS ? (
            <Smartphone className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-strong)' }} />
          ) : (
            <Laptop className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-strong)' }} />
          )}
          <div className="text-xs leading-relaxed">
            <div className="font-semibold" style={{ color: 'var(--text-main)' }}>
              {osLabel}
            </div>
            <div style={{ color: 'var(--text-muted)' }}>
              {isInstalledApp
                ? t.installCenter.installedStatus
                : t.installCenter.desktopGuideHint}
            </div>
          </div>
        </div>

        {/* Primary OS Action */}
        <div className="flex flex-col gap-2.5 mb-4">
          {isInstalledApp ? (
            <div
              className="flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium"
              style={{
                backgroundColor: 'var(--success-bg)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--success)',
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.installCenter.installedStatus}</span>
            </div>
          ) : detectedOS === 'ios' ? (
            <div
              className="rounded-xl p-4 border space-y-2"
              style={{
                backgroundColor: 'var(--bg-subcard)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                <Share className="w-4 h-4" style={{ color: 'var(--accent-strong)' }} />
                <span>{t.installCenter.iosGuideTitle}</span>
              </div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t.installCenter.iosStep1}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t.installCenter.iosStep2}
              </p>
            </div>
          ) : (
            <>
              {(canPromptPwa || detectedOS === 'windows' || detectedOS === 'macos' || detectedOS === 'linux' || detectedOS === 'android' || detectedOS === 'harmony') && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="min-h-[48px] w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>{t.installCenter.installPwaBtn}</span>
                </button>
              )}

              {(detectedOS === 'android' || detectedOS === 'harmony') && (
                <button
                  type="button"
                  onClick={handleApkClick}
                  className="min-h-[44px] w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-subcard)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-main)',
                  }}
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>{t.installCenter.downloadApkBtn}</span>
                </button>
              )}
            </>
          )}

          {/* Force Check Updates */}
          <button
            type="button"
            onClick={handleCheckUpdates}
            disabled={isCheckingUpdate}
            className="min-h-[44px] w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-60"
            style={{
              backgroundColor: 'var(--bg-subcard)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-main)',
            }}
          >
            <RefreshCw className={`w-4 h-4 shrink-0 ${isCheckingUpdate ? 'animate-spin' : ''}`} />
            <span>
              {isCheckingUpdate ? t.installCenter.checkingUpdates : t.installCenter.checkUpdatesBtn}
            </span>
          </button>
        </div>

        {/* What's New v1.0.0 */}
        <div
          className="rounded-xl p-4 border mb-3"
          style={{
            backgroundColor: 'var(--bg-subcard)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 text-sm font-bold mb-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-strong)' }} />
            <span>{t.installCenter.whatsNewTitle}</span>
          </div>
          <ul className="space-y-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            {t.installCenter.whatsNewItems.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span aria-hidden="true">·</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Collapsed-by-default "Download for Another System" accordion */}
        <div
          className="rounded-xl border overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-subcard)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setOtherOpen((prev) => !prev)}
            aria-expanded={otherOpen}
            className="min-h-[44px] w-full flex items-center justify-between px-4 py-3 text-sm font-semibold"
            style={{ color: 'var(--text-main)' }}
          >
            <span>{t.installCenter.otherSystemsTitle}</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                otherOpen ? 'rotate-180' : ''
              }`}
              style={{ color: 'var(--text-muted)' }}
            />
          </button>

          {otherOpen && (
            <div
              className="px-4 pb-4 pt-1 border-t grid grid-cols-1 sm:grid-cols-2 gap-2"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={handleApkClick}
                className="min-h-[44px] px-3 py-2 rounded-lg border text-xs font-medium text-start"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                }}
              >
                {t.installCenter.osNames.android} / {t.installCenter.osNames.harmony} (APK)
              </button>
              <button
                type="button"
                onClick={handleInstallClick}
                className="min-h-[44px] px-3 py-2 rounded-lg border text-xs font-medium text-start"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                }}
              >
                {t.installCenter.osNames.windows} / {t.installCenter.osNames.macos} / {t.installCenter.osNames.linux} (PWA)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
