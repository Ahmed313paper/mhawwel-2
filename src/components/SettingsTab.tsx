import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ChevronDown,
  Cpu,
  Database,
  Download,
  Palette,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import {
  AppSettings,
  LanguageCode,
  PdfPageSize,
  ThemeMode,
} from '../types/app';
import {
  clearConversionHistory,
  exportSettingsJson,
  parseImportedSettingsJson,
} from '../utils/storage';
import {
  MivraSilverFooterLogo,
  MuhawwilIcon,
  MuhawwilWordmark,
} from './BrandGraphics';
import { CustomConfirmModal, CustomSelectSheet, PickerOption } from './CustomModals';

interface SettingsTabProps {
  t: Translations;
  settings: AppSettings;
  historyCount: number;
  isCheckingUpdate: boolean;
  onUpdateSettings: (next: AppSettings) => void;
  onHistoryCleared: () => void;
  onOpenInstallCenter: () => void;
  onForceUpdate: () => Promise<'updated' | 'latest'>;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
  pushLayer: (id: string, onClose: () => void) => void;
  popLayer: (id: string) => void;
}

type AccordionKey = 'defaults' | 'appearance' | 'data' | 'system';

export const SettingsTab: React.FC<SettingsTabProps> = ({
  t,
  settings,
  historyCount,
  isCheckingUpdate,
  onUpdateSettings,
  onHistoryCleared,
  onOpenInstallCenter,
  onForceUpdate,
  onNotify,
  pushLayer,
  popLayer,
}) => {
  const uniqueSuffix = useId().replace(/:/g, '');
  const importInputRef = useRef<HTMLInputElement>(null);

  // All 4 accordions strictly default to CLOSED (defaultOpen = false)
  const [openAccordion, setOpenAccordion] = useState<AccordionKey | null>(null);
  const [pdfSizeSheetOpen, setPdfSizeSheetOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  // Back guard for any open Settings accordion
  useEffect(() => {
    if (openAccordion !== null) {
      const layerId = `settings-accordion-${openAccordion}`;
      const closeFn = () => setOpenAccordion(null);
      pushLayer(layerId, closeFn);
      return () => popLayer(layerId);
    }
  }, [openAccordion, pushLayer, popLayer]);

  const toggleAccordion = (key: AccordionKey) => {
    setOpenAccordion((prev) => (prev === key ? null : key));
  };

  const handleExportJson = () => {
    const json = exportSettingsJson(settings);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'muhawwil-settings.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(t.settings.exportedToast, 'success');
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedSettingsJson(text);
      if (!parsed) {
        onNotify(t.settings.invalidImportToast, 'error');
        return;
      }
      onUpdateSettings(parsed);
      onNotify(t.settings.importedToast, 'success');
    } catch {
      onNotify(t.settings.invalidImportToast, 'error');
    }
  };

  const handleClearHistoryConfirm = async () => {
    await clearConversionHistory();
    onHistoryCleared();
    onNotify(t.settings.historyClearedToast, 'success');
  };

  const handleForceUpdateClick = async () => {
    const res = await onForceUpdate();
    if (res === 'updated') {
      window.location.reload();
    } else {
      onNotify(t.settings.upToDateToast, 'success');
    }
  };

  const pdfSizeOptions: PickerOption<PdfPageSize>[] = [
    { value: PdfPageSize.A4, label: 'A4 (210 × 297 mm)' },
    { value: PdfPageSize.A5, label: 'A5 (148 × 210 mm)' },
  ];

  const accordionItems: {
    key: AccordionKey;
    title: string;
    subtitle: string;
    Icon: React.FC<{ className?: string }>;
  }[] = [
    {
      key: 'defaults',
      title: t.settings.accDefaultsTitle,
      subtitle: t.settings.accDefaultsSub,
      Icon: SlidersHorizontal,
    },
    {
      key: 'appearance',
      title: t.settings.accAppearanceTitle,
      subtitle: t.settings.accAppearanceSub,
      Icon: Palette,
    },
    {
      key: 'data',
      title: t.settings.accDataTitle,
      subtitle: t.settings.accDataSub,
      Icon: Database,
    },
    {
      key: 'system',
      title: t.settings.accSystemTitle,
      subtitle: t.settings.accSystemSub,
      Icon: Cpu,
    },
  ];

  return (
    <div className="w-full max-w-4xl mx-auto px-0 sm:px-4 flex flex-col gap-4">
      {/* Bold Titanium Silver Signature Hero Banner (73545.jpg style) */}
      <section
        data-testid="settings-hero-banner"
        className="w-full rounded-2xl p-5 sm:p-6 flex items-center gap-4 sm:gap-5"
        style={{
          background: 'linear-gradient(135deg, #647082 0%, #464F5D 100%)',
          border: '1px solid rgba(255, 255, 255, 0.22)',
          boxShadow:
            '0 12px 28px -8px rgba(15, 23, 42, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.18)',
        }}
      >
        <div
          className="shrink-0 rounded-xl p-1.5 flex items-center justify-center"
          style={{
            background: 'rgba(255, 255, 255, 0.14)',
            border: '1px solid rgba(255, 255, 255, 0.28)',
          }}
        >
          <MuhawwilIcon size={56} roundedClass="rounded-lg" />
        </div>
        <div className="min-w-0 flex flex-col items-start gap-1.5">
          <MuhawwilWordmark
            language={settings.language}
            height={36}
            accentColor="rgba(255, 255, 255, 0.85)"
            className="text-white"
          />
          <div
            className="text-xs sm:text-sm font-semibold"
            style={{ color: 'rgba(255, 255, 255, 0.9)' }}
          >
            {t.settings.heroVersion}
          </div>
        </div>
      </section>

      {/* 4 Collapsed-by-default Accordion Cards in 2-column desktop grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {accordionItems.map(({ key, title, subtitle, Icon }) => {
          const isOpen = openAccordion === key;
          return (
            <section
              key={key}
              className="rounded-2xl border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: isOpen ? 'var(--border-strong)' : 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => toggleAccordion(key)}
                aria-expanded={isOpen}
                className="min-h-[60px] w-full flex items-center justify-between gap-3 px-4 py-3.5 text-start"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      color: 'var(--accent-strong)',
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold truncate">{title}</div>
                    <div className="text-xs truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {subtitle}
                    </div>
                  </div>
                </div>

                <ChevronDown
                  className={`w-5 h-5 shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                  style={{ color: 'var(--text-muted)' }}
                />
              </button>

              {/* Accordion 1: Default Conversion Settings */}
              {isOpen && key === 'defaults' && (
                <div
                  className="px-4 pb-4 pt-3 border-t flex flex-col gap-4"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  {/* Default Image Quality Slider */}
                  <div
                    className="rounded-xl p-3.5 border flex flex-col gap-2"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{t.settings.defaultQuality}</span>
                      <span className="font-mono-tabular font-bold">
                        {settings.defaultImageQuality}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={settings.defaultImageQuality}
                      aria-label={t.settings.defaultQuality}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          defaultImageQuality: Number(e.target.value),
                        })
                      }
                      className="muhawwil-slider w-full"
                    />
                  </div>

                  {/* Default PDF Page Size (Custom Picker Sheet) */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">{t.settings.defaultPdfSize}</span>
                    <button
                      type="button"
                      onClick={() => setPdfSizeSheetOpen(true)}
                      className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-mono-tabular font-bold"
                      style={{
                        backgroundColor: 'var(--bg-subcard)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-main)',
                      }}
                    >
                      {settings.defaultPdfPageSize}
                    </button>
                  </div>

                  {/* Sequential Auto-Rename Toggle */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium">{t.settings.sequentialRename}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {t.settings.sequentialRenameHint}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.sequentialRename}
                      aria-label={t.settings.sequentialRename}
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          sequentialRename: !settings.sequentialRename,
                        })
                      }
                      className="min-h-[44px] min-w-[60px] flex items-center justify-center shrink-0"
                    >
                      <span
                        className="w-12 h-7 rounded-full p-1 transition-colors flex items-center"
                        style={{
                          backgroundColor: settings.sequentialRename
                            ? 'var(--brand-primary)'
                            : 'var(--bg-subcard)',
                          border: '1px solid var(--border-subtle)',
                          justifyContent: settings.sequentialRename ? 'flex-end' : 'flex-start',
                        }}
                      >
                        <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Accordion 2: Appearance & Language */}
              {isOpen && key === 'appearance' && (
                <div
                  className="px-4 pb-4 pt-3 border-t flex flex-col gap-4"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>
                      {t.settings.themeLabel}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        {
                          mode: ThemeMode.TitaniumDark,
                          label: t.settings.themes.titaniumDark,
                          swatch: '#0F1318',
                        },
                        {
                          mode: ThemeMode.OledBlack,
                          label: t.settings.themes.oledBlack,
                          swatch: '#000000',
                        },
                        {
                          mode: ThemeMode.PaperLight,
                          label: t.settings.themes.paperLight,
                          swatch: '#F4F6F9',
                        },
                      ].map((opt) => {
                        const active = settings.theme === opt.mode;
                        return (
                          <button
                            key={opt.mode}
                            type="button"
                            onClick={() => onUpdateSettings({ ...settings, theme: opt.mode })}
                            className="min-h-[48px] px-1.5 sm:px-2.5 py-2 rounded-xl border text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5"
                            style={{
                              backgroundColor: active
                                ? 'var(--brand-primary)'
                                : 'var(--bg-subcard)',
                              borderColor: active
                                ? 'var(--accent-strong)'
                                : 'var(--border-subtle)',
                              color: active ? '#FFFFFF' : 'var(--text-main)',
                            }}
                          >
                            <span
                              className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border border-slate-400/50 shrink-0"
                              style={{ backgroundColor: opt.swatch }}
                            />
                            <span className="whitespace-nowrap">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>
                      {t.settings.languageLabel}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { code: LanguageCode.Arabic, label: t.settings.langAr },
                        { code: LanguageCode.English, label: t.settings.langEn },
                      ].map((lang) => {
                        const active = settings.language === lang.code;
                        return (
                          <button
                            key={lang.code}
                            type="button"
                            onClick={() =>
                              onUpdateSettings({ ...settings, language: lang.code })
                            }
                            className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold"
                            style={{
                              backgroundColor: active
                                ? 'var(--brand-primary)'
                                : 'var(--bg-subcard)',
                              borderColor: active
                                ? 'var(--accent-strong)'
                                : 'var(--border-subtle)',
                              color: active ? '#FFFFFF' : 'var(--text-main)',
                            }}
                          >
                            {lang.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Accordion 3: Data & Backup */}
              {isOpen && key === 'data' && (
                <div
                  className="px-4 pb-4 pt-3 border-t flex flex-col gap-2.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <input
                    ref={importInputRef}
                    type="file"
                    accept="application/json,.json"
                    name={`mw_import_json_${uniqueSuffix}`}
                    autoComplete="off"
                    spellCheck={false}
                    className="hidden"
                    onChange={(e) => {
                      void handleImportJson(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />

                  <div className="flex items-center justify-between text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                    <span>{t.settings.historyCount}</span>
                    <span className="font-mono-tabular font-bold" style={{ color: 'var(--text-main)' }}>
                      {historyCount}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2"
                      style={{
                        backgroundColor: 'var(--bg-subcard)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-main)',
                      }}
                    >
                      <Download className="w-4 h-4" />
                      <span>{t.settings.exportSettings}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2"
                      style={{
                        backgroundColor: 'var(--bg-subcard)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-main)',
                      }}
                    >
                      <Upload className="w-4 h-4" />
                      <span>{t.settings.importSettings}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setClearConfirmOpen(true)}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2"
                    style={{
                      backgroundColor: 'var(--danger-bg)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--danger)',
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{t.settings.clearHistory}</span>
                  </button>
                </div>
              )}

              {/* Accordion 4: System & App */}
              {isOpen && key === 'system' && (
                <div
                  className="px-4 pb-4 pt-3 border-t flex flex-col gap-2.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <button
                    type="button"
                    onClick={onOpenInstallCenter}
                    className="min-h-[44px] w-full px-4 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <Download className="w-4 h-4" />
                    <span>{t.settings.openInstallCenter}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isCheckingUpdate}
                    onClick={handleForceUpdateClick}
                    className="min-h-[44px] w-full px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-main)',
                    }}
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${isCheckingUpdate ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {isCheckingUpdate
                        ? t.settings.updatingMsg
                        : t.settings.forceUpdateBtn}
                    </span>
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Compact & Refined MIVRA Footer Card (73543.jpg & 73533.jpg style) */}
      <footer
        data-testid="settings-footer-card"
        className="w-full rounded-2xl border p-4 sm:p-5 flex flex-col mt-1"
        style={{
          backgroundColor: '#0A0A0A',
          borderColor: 'rgba(148, 163, 184, 0.22)',
        }}
      >
        <div className="flex items-center gap-3.5 w-full">
          <MuhawwilIcon size={40} roundedClass="rounded-xl" />
          <div className="min-w-0 flex-1">
            <div
              className="text-xs font-bold font-display"
              style={{ color: '#94A3B8' }}
            >
              {t.settings.footerVersionTitle}
            </div>
            <p
              className="text-xs leading-relaxed mt-0.5"
              style={{ color: '#CBD5E1' }}
            >
              {t.settings.footerPrivacyNote}
            </p>
          </div>
        </div>

        <div
          className="flex flex-col items-center justify-center pt-3 border-t"
          style={{
            marginTop: '14px',
            borderColor: 'rgba(148, 163, 184, 0.14)',
          }}
        >
          <MivraSilverFooterLogo />
        </div>
      </footer>

      {/* Custom PDF Size Picker */}
      <CustomSelectSheet
        open={pdfSizeSheetOpen}
        title={t.settings.defaultPdfSize}
        cancelLabel={t.picker.cancel}
        options={pdfSizeOptions}
        selectedValue={settings.defaultPdfPageSize}
        onSelect={(size) =>
          onUpdateSettings({ ...settings, defaultPdfPageSize: size })
        }
        onClose={() => setPdfSizeSheetOpen(false)}
        pushLayer={pushLayer}
        popLayer={popLayer}
        layerId="settings-pdf-size-picker"
      />

      {/* Custom Clear History Confirmation Modal */}
      <CustomConfirmModal
        open={clearConfirmOpen}
        title={t.settings.confirmClearTitle}
        body={t.settings.confirmClearBody}
        confirmLabel={t.settings.confirmBtn}
        cancelLabel={t.settings.cancelBtn}
        onConfirm={handleClearHistoryConfirm}
        onClose={() => setClearConfirmOpen(false)}
        pushLayer={pushLayer}
        popLayer={popLayer}
        layerId="settings-clear-history-confirm"
      />
    </div>
  );
};
