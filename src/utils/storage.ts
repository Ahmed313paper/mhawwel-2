import {
  AppSettings,
  ConversionHistoryItem,
  DEFAULT_APP_SETTINGS,
  LanguageCode,
  PdfPageSize,
  ThemeMode,
} from '../types/app';

const SETTINGS_STORAGE_KEY = 'muhawwil_settings_v1';
const DB_NAME = 'muhawwil_local_db';
const DB_VERSION = 1;
const SETTINGS_STORE = 'preferences';
const HISTORY_STORE = 'history';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
        db.createObjectStore(SETTINGS_STORE);
      }
      if (!db.objectStoreNames.contains(HISTORY_STORE)) {
        const store = db.createObjectStore(HISTORY_STORE, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export function sanitizeSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_APP_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;

  const theme = Object.values(ThemeMode).includes(obj.theme as ThemeMode)
    ? (obj.theme as ThemeMode)
    : DEFAULT_APP_SETTINGS.theme;

  const language = Object.values(LanguageCode).includes(obj.language as LanguageCode)
    ? (obj.language as LanguageCode)
    : DEFAULT_APP_SETTINGS.language;

  const qualityNum = Number(obj.defaultImageQuality);
  const defaultImageQuality =
    Number.isFinite(qualityNum) && qualityNum >= 10 && qualityNum <= 100
      ? Math.round(qualityNum)
      : DEFAULT_APP_SETTINGS.defaultImageQuality;

  const defaultPdfPageSize = Object.values(PdfPageSize).includes(
    obj.defaultPdfPageSize as PdfPageSize
  )
    ? (obj.defaultPdfPageSize as PdfPageSize)
    : DEFAULT_APP_SETTINGS.defaultPdfPageSize;

  const sequentialRename =
    typeof obj.sequentialRename === 'boolean'
      ? obj.sequentialRename
      : DEFAULT_APP_SETTINGS.sequentialRename;

  return {
    theme,
    language,
    defaultImageQuality,
    defaultPdfPageSize,
    sequentialRename,
  };
}

export function loadSettingsSync(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APP_SETTINGS };
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export async function saveSettingsLocal(settings: AppSettings): Promise<void> {
  const clean = sanitizeSettings(settings);
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SETTINGS_STORE, 'readwrite');
      tx.objectStore(SETTINGS_STORE).put(clean, 'appSettings');
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // localStorage remains the active fallback
  }
}

export async function loadSettingsAsync(): Promise<AppSettings> {
  try {
    const db = await openDb();
    const result = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(SETTINGS_STORE, 'readonly');
      const req = tx.objectStore(SETTINGS_STORE).get('appSettings');
      req.onsuccess = () => {
        db.close();
        resolve(req.result);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
    if (result) {
      return sanitizeSettings(result);
    }
  } catch {
    // Fallback to localStorage
  }
  return loadSettingsSync();
}

export async function appendConversionHistory(item: ConversionHistoryItem): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HISTORY_STORE, 'readwrite');
      tx.objectStore(HISTORY_STORE).put(item);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Silent failure if IndexedDB blocked
  }
}

export async function getConversionHistoryCount(): Promise<number> {
  try {
    const db = await openDb();
    return await new Promise<number>((resolve, reject) => {
      const tx = db.transaction(HISTORY_STORE, 'readonly');
      const req = tx.objectStore(HISTORY_STORE).count();
      req.onsuccess = () => {
        db.close();
        resolve(req.result || 0);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return 0;
  }
}

export async function clearConversionHistory(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HISTORY_STORE, 'readwrite');
      tx.objectStore(HISTORY_STORE).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore
  }
}

export function exportSettingsJson(settings: AppSettings): string {
  const payload = {
    app: 'muhawwil',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    settings: sanitizeSettings(settings),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedSettingsJson(jsonText: string): AppSettings | null {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') return null;
    const candidate =
      'settings' in parsed && typeof (parsed as Record<string, unknown>).settings === 'object'
        ? (parsed as Record<string, unknown>).settings
        : parsed;
    if (!candidate || typeof candidate !== 'object') return null;
    const obj = candidate as Record<string, unknown>;
    if (!('theme' in obj) && !('language' in obj) && !('defaultImageQuality' in obj)) {
      return null;
    }
    return sanitizeSettings(candidate);
  } catch {
    return null;
  }
}
