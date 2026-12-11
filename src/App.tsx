import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Plus,
  Settings,
  Upload,
} from 'lucide-react';
import { TRANSLATIONS } from './i18n/translations';
import {
  AppSettings,
  DocsLabMode,
  ImageTargetFormat,
  LanguageCode,
  MediaLabMode,
  PdfToolMode,
  PendingDocsRoute,
  PendingMediaRoute,
  TabId,
  ThemeMode,
} from './types/app';
import { detectFileInfo } from './utils/fileHelpers';
import {
  getConversionHistoryCount,
  loadSettingsAsync,
  loadSettingsSync,
  saveSettingsLocal,
} from './utils/storage';
import { useInstallDetector } from './hooks/useInstallDetector';
import { useBackGuard } from './hooks/useBackGuard';
import { SplashScreen } from './components/SplashScreen';
import { ImagesLabTab } from './components/ImagesLabTab';
import { DocsLabTab } from './components/DocsLabTab';
import { MediaLabTab } from './components/MediaLabTab';
import { SettingsTab } from './components/SettingsTab';
import { InstallCenterModal } from './components/InstallCenterModal';
import { ToastBar, ToastMessage } from './components/ToastBar';

const THEME_META_COLORS: Record<ThemeMode, string> = {
  [ThemeMode.TitaniumDark]: '#0F1318',
  [ThemeMode.OledBlack]: '#000000',
  [ThemeMode.PaperLight]: '#F4F6F9',
};

const SPLASH_SESSION_KEY = 'muhawwil_splash_shown_v1';
const GLOBAL_FILE_ACCEPT =
  'image/*,application/pdf,text/*,.md,.json,.csv,.srt,.vtt,audio/*,video/*';

function shouldShowInitialSplash(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return false;
  try {
    if (sessionStorage.getItem(SPLASH_SESSION_KEY) === '1') {
      return false;
    }
    sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

export default function App() {
  const uid = useId().replace(/:/g, '');
  const globalInputRef = useRef<HTMLInputElement>(null);

  const [settings, setSettings] = useState<AppSettings>(() => loadSettingsSync());
  const [activeTab, setActiveTab] = useState<TabId>(TabId.Images);
  const [showSplash, setShowSplash] = useState<boolean>(() => shouldShowInitialSplash());
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [historyCount, setHistoryCount] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isGlobalDragging, setIsGlobalDragging] = useState(false);
  const dragCounterRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  const [pendingQuickImages, setPendingQuickImages] = useState<{
    files: File[];
    target?: ImageTargetFormat;
    requestId: number;
  } | null>(null);
  const [pendingDocsRoute, setPendingDocsRoute] = useState<PendingDocsRoute | null>(null);
  const [pendingMediaRoute, setPendingMediaRoute] = useState<PendingMediaRoute | null>(null);
  const [activeMediaSubMode, setActiveMediaSubMode] = useState<MediaLabMode>(
    MediaLabMode.AudioConverter
  );

  const { pushLayer, popLayer } = useBackGuard();
  const {
    detectedOS,
    isInstalledApp,
    canPromptPwa,
    isCheckingUpdate,
    triggerPwaInstall,
    forceCheckAndUpdate,
  } = useInstallDetector();

  // Hydrate async IndexedDB settings & history count on mount
  useEffect(() => {
    void loadSettingsAsync().then((loaded) => {
      setSettings(loaded);
    });
    void getConversionHistoryCount().then(setHistoryCount);
  }, []);

  // Sync theme, RTL/LTR direction, lang, and <meta name="theme-color">
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('data-theme', settings.theme);
    html.setAttribute('lang', settings.language);
    html.setAttribute('dir', settings.language === LanguageCode.Arabic ? 'rtl' : 'ltr');

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', THEME_META_COLORS[settings.theme]);
    }
  }, [settings.theme, settings.language]);

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    void saveSettingsLocal(next);
  }, []);

  const notify = useCallback((text: string, tone: 'success' | 'info' | 'error' = 'success') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  const refreshHistoryCount = useCallback(() => {
    void getConversionHistoryCount().then(setHistoryCount);
  }, []);

  const t = TRANSLATIONS[settings.language];

  const routeIncomingFiles = useCallback(
    (incoming: File[]) => {
      if (incoming.length === 0) return;
      const firstInfo = detectFileInfo(incoming[0]);
      const reqId = Date.now() + Math.floor(Math.random() * 1000);

      if (firstInfo.category === 'image') {
        const imageFiles = incoming.filter((f) => detectFileInfo(f).category === 'image');
        setPendingQuickImages({
          files: imageFiles.length > 0 ? imageFiles : incoming,
          requestId: reqId,
        });
        setActiveTab(TabId.Images);
        return;
      }

      if (firstInfo.category === 'document') {
        if (firstInfo.subkind === 'pdf') {
          const pdfTool =
            incoming.length > 1 ? PdfToolMode.MergePdf : PdfToolMode.PdfToImages;
          setPendingDocsRoute({
            files: incoming,
            mode: DocsLabMode.Pdf,
            pdfTool,
            requestId: reqId,
          });
        } else if (firstInfo.subkind === 'subtitle') {
          setPendingDocsRoute({
            files: incoming,
            mode: DocsLabMode.SubtitlesQr,
            requestId: reqId,
          });
        } else {
          setPendingDocsRoute({
            files: incoming,
            mode: DocsLabMode.TextData,
            requestId: reqId,
          });
        }
        setActiveTab(TabId.Docs);
        return;
      }

      if (firstInfo.subkind === 'audio') {
        setActiveMediaSubMode(MediaLabMode.AudioConverter);
        setPendingMediaRoute({
          file: incoming[0],
          mode: MediaLabMode.AudioConverter,
          requestId: reqId,
        });
        setActiveTab(TabId.Media);
        return;
      }

      if (firstInfo.subkind === 'video') {
        const targetVideoMode =
          activeTab === TabId.Media && activeMediaSubMode === MediaLabMode.VideoToAudio
            ? MediaLabMode.VideoToAudio
            : MediaLabMode.ClipsAndGif;
        setActiveMediaSubMode(targetVideoMode);
        setPendingMediaRoute({
          file: incoming[0],
          mode: targetVideoMode,
          requestId: reqId,
        });
        setActiveTab(TabId.Media);
        return;
      }

      notify(t.globalDrop.unsupported, 'error');
    },
    [activeMediaSubMode, activeTab, notify, t.globalDrop.unsupported]
  );

  // Global Viewport Drag & Drop listener on window
  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types || []).includes('Files');

    const handleDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounterRef.current += 1;
      setIsGlobalDragging(true);
    };

    const handleDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
      setIsGlobalDragging(true);
    };

    const handleDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
      if (dragCounterRef.current === 0) {
        setIsGlobalDragging(false);
      }
    };

    const handleDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounterRef.current = 0;
      setIsGlobalDragging(false);
      const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
      if (files.length > 0) {
        routeIncomingFiles(files);
      }
    };

    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);
    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, [routeIncomingFiles]);

  const activeHeaderTitle =
    activeTab === TabId.Images
      ? t.tabs.images
      : activeTab === TabId.Docs
        ? t.tabs.docs
        : activeTab === TabId.Media
          ? t.tabs.media
          : '';

  const showTopHeader = activeTab !== TabId.Settings;

  const renderNavButton = (
    id: TabId,
    label: string,
    Icon: React.FC<{ className?: string }>
  ) => {
    const active = activeTab === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => setActiveTab(id)}
        aria-current={active ? 'page' : undefined}
        className="min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1 transition-colors"
        style={{
          backgroundColor: active ? 'var(--bg-subcard)' : 'transparent',
          borderColor: active ? 'var(--border-subtle)' : 'transparent',
          color: active ? 'var(--text-main)' : 'var(--text-muted)',
        }}
      >
        <Icon className="w-5 h-5 shrink-0" />
        <span className="text-[11px] font-semibold leading-none whitespace-nowrap truncate max-w-full">
          {label}
        </span>
      </button>
    );
  };

  return (
    <div
      className="h-[100dvh] w-full flex flex-col overflow-hidden relative"
      style={{
        backgroundColor: 'var(--bg-app)',
        color: 'var(--text-main)',
      }}
      data-active-tab={activeTab}
      data-theme-mode={settings.theme}
    >
      {/* Hidden Global Multi-File Picker triggered by Center Smart '+' Button */}
      <input
        ref={globalInputRef}
        type="file"
        multiple
        accept={GLOBAL_FILE_ACCEPT}
        name={`mw_global_plus_${uid}`}
        data-testid="global-smart-file-input"
        autoComplete="off"
        spellCheck={false}
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) {
            routeIncomingFiles(files);
          }
          e.target.value = '';
        }}
      />

      {/* 1.5s Cold-Launch Splash Screen */}
      {showSplash && (
        <SplashScreen
          language={settings.language}
          subtitle={t.splash.subtitle}
          onComplete={() => setShowSplash(false)}
        />
      )}

      {/* Global Viewport Drag & Drop Overlay */}
      {isGlobalDragging && (
        <div
          data-testid="global-drop-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center p-6 pointer-events-none"
          style={{ backgroundColor: 'var(--overlay-scrim)' }}
        >
          <div
            className="w-full max-w-md rounded-3xl border-2 border-dashed p-8 flex flex-col items-center justify-center text-center gap-3 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: '#94A3B8',
            }}
          >
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-white"
              style={{
                background: 'linear-gradient(135deg, #647082 0%, #464F5D 100%)',
                border: '1px solid rgba(255,255,255,0.28)',
              }}
            >
              <Upload className="w-7 h-7" />
            </div>
            <div className="font-display text-base font-bold">{t.globalDrop.title}</div>
            <div className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
              {t.globalDrop.sub}
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Tab-Aware Compact Header (HIDDEN in Settings) */}
      {showTopHeader && (
        <header
          className="safe-top shrink-0 border-b z-30"
          style={{
            backgroundColor: 'var(--bg-header)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="max-w-5xl mx-auto h-14 px-4 flex items-center justify-between gap-4">
            <h1 className="font-display text-lg font-bold tracking-tight whitespace-nowrap truncate">
              {activeHeaderTitle}
            </h1>

            {/* Compact 36x36 Download Icon Button in Images tab ONLY when !isInstalledApp */}
            {activeTab === TabId.Images && !isInstalledApp && (
              <button
                type="button"
                onClick={() => setInstallModalOpen(true)}
                aria-label={t.installCenter.modalTitle}
                title={t.installCenter.modalTitle}
                className="relative w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                }}
              >
                <Download className="w-4 h-4" />
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 end-1.5 w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: '#CBD5E1' }}
                />
              </button>
            )}
          </div>
        </header>
      )}

      {/* Main Scrollable Viewport */}
      <main
        className={`flex-1 scroll-region ${!showTopHeader ? 'safe-top' : ''}`}
        style={{ backgroundColor: 'var(--bg-app)' }}
      >
        <div className="max-w-5xl mx-auto px-4 py-3.5 pb-6 flex flex-col gap-3.5">
          {activeTab === TabId.Images && (
            <ImagesLabTab
              t={t}
              settings={settings}
              pendingQuickFiles={pendingQuickImages}
              onConsumedPendingQuickFiles={() => setPendingQuickImages(null)}
              onOpenGlobalPicker={() => globalInputRef.current?.click()}
              onNotify={notify}
              onHistoryUpdated={refreshHistoryCount}
              pushLayer={pushLayer}
              popLayer={popLayer}
            />
          )}

          {activeTab === TabId.Docs && (
            <DocsLabTab
              t={t}
              settings={settings}
              pendingRoute={pendingDocsRoute}
              onConsumedPendingRoute={() => setPendingDocsRoute(null)}
              onOpenGlobalPicker={() => globalInputRef.current?.click()}
              onNotify={notify}
              onHistoryUpdated={refreshHistoryCount}
            />
          )}

          {activeTab === TabId.Media && (
            <MediaLabTab
              t={t}
              settings={settings}
              pendingRoute={pendingMediaRoute}
              onConsumedPendingRoute={() => setPendingMediaRoute(null)}
              onActiveModeChange={setActiveMediaSubMode}
              onOpenGlobalPicker={() => globalInputRef.current?.click()}
              onNotify={notify}
              onHistoryUpdated={refreshHistoryCount}
            />
          )}

          {activeTab === TabId.Settings && (
            <SettingsTab
              t={t}
              settings={settings}
              historyCount={historyCount}
              isCheckingUpdate={isCheckingUpdate}
              onUpdateSettings={handleUpdateSettings}
              onHistoryCleared={refreshHistoryCount}
              onOpenInstallCenter={() => setInstallModalOpen(true)}
              onForceUpdate={forceCheckAndUpdate}
              onNotify={notify}
              pushLayer={pushLayer}
              popLayer={popLayer}
            />
          )}
        </div>
      </main>

      {/* Strict 4-Tab Bottom Navigation Bar with Centered 48x48 Elevated Smart '+' Button */}
      <nav
        aria-label="Primary Navigation"
        className="safe-bottom shrink-0 border-t z-30 overflow-visible"
        style={{
          backgroundColor: 'var(--bg-nav)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-5xl mx-auto grid grid-cols-[1fr_1fr_auto_1fr_1fr] items-center px-2 py-1.5 gap-1">
          {renderNavButton(TabId.Images, t.tabs.images, ImageIcon)}
          {renderNavButton(TabId.Docs, t.tabs.docs, FileText)}

          {/* Center Smart '+' Action Button */}
          <div className="px-1.5 flex items-center justify-center">
            <button
              type="button"
              data-testid="bottom-smart-plus-btn"
              onClick={() => globalInputRef.current?.click()}
              aria-label={t.bottomNav.smartImportAria}
              title={t.bottomNav.smartImportAria}
              className="w-12 h-12 -translate-y-1.5 rounded-2xl flex items-center justify-center text-white shrink-0 transition-transform active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #647082 0%, #464F5D 100%)',
                border: '1px solid rgba(255, 255, 255, 0.28)',
                boxShadow:
                  '0 8px 20px -4px rgba(15, 23, 42, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.22)',
              }}
            >
              <Plus className="w-6 h-6 stroke-[2.5]" />
            </button>
          </div>

          {renderNavButton(TabId.Media, t.tabs.media, Film)}
          {renderNavButton(TabId.Settings, t.tabs.settings, Settings)}
        </div>
      </nav>

      {/* Smart Download & Install Center Modal */}
      <InstallCenterModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        t={t}
        detectedOS={detectedOS}
        isInstalledApp={isInstalledApp}
        canPromptPwa={canPromptPwa}
        isCheckingUpdate={isCheckingUpdate}
        onTriggerPwaInstall={triggerPwaInstall}
        onForceUpdate={forceCheckAndUpdate}
        onNotify={notify}
        pushLayer={pushLayer}
        popLayer={popLayer}
      />

      <ToastBar toast={toast} />
    </div>
  );
}
