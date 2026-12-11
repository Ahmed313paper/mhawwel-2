export enum ThemeMode {
  TitaniumDark = 'titanium-dark',
  OledBlack = 'oled-black',
  PaperLight = 'paper-light',
}

export enum LanguageCode {
  Arabic = 'ar',
  English = 'en',
}

export enum TabId {
  Images = 'images',
  Docs = 'docs',
  Media = 'media',
  Settings = 'settings',
}

export enum ImageTargetFormat {
  PNG = 'png',
  JPG = 'jpg',
  WEBP = 'webp',
  ICO = 'ico',
}

export enum CropAspect {
  Free = 'free',
  Original = 'original',
  Square = '1:1',
  Portrait = '4:5',
  Wide = '16:9',
}

export interface NormalizedCropRect {
  x: number; // 0..1
  y: number; // 0..1
  width: number; // 0..1
  height: number; // 0..1
}

export type TrimMode = 'keep' | 'cut-middle';

export enum PdfPageSize {
  A4 = 'A4',
  A5 = 'A5',
}

export enum ImageLabMode {
  Converter = 'converter',
  IconPack = 'icon-pack',
  Base64 = 'base64',
}

export enum DocsLabMode {
  Pdf = 'pdf',
  TextData = 'text-data',
  SubtitlesQr = 'subtitles-qr',
}

export enum PdfToolMode {
  ImagesToPdf = 'images-to-pdf',
  PdfToImages = 'pdf-to-images',
  MergePdf = 'merge-pdf',
  SplitPdf = 'split-pdf',
}

export enum MediaLabMode {
  AudioConverter = 'audio-converter',
  VideoToAudio = 'video-to-audio',
  ClipsAndGif = 'clips-and-gif',
}

export interface PendingDocsRoute {
  mode: DocsLabMode;
  pdfTool?: PdfToolMode;
  files: File[];
  requestId?: number;
}

export interface PendingMediaRoute {
  mode: MediaLabMode;
  file: File;
  requestId?: number;
}

export interface AppSettings {
  theme: ThemeMode;
  language: LanguageCode;
  defaultImageQuality: number; // 10 - 100
  defaultPdfPageSize: PdfPageSize;
  sequentialRename: boolean;
}

export interface ConversionHistoryItem {
  id: string;
  sourceName: string;
  targetName: string;
  sourceFormat: string;
  targetFormat: string;
  sourceBytes: number;
  targetBytes: number;
  createdAt: number;
}

export interface ProcessedImageItem {
  id: string;
  file: File;
  sourceUrl: string;
  sourceWidth: number;
  sourceHeight: number;
  sourceBytes: number;
  sourceFormat: string;
  outputBlob: Blob | null;
  outputUrl: string | null;
  previewUrl: string | null;
  outputWidth: number;
  outputHeight: number;
  outputBytes: number;
  outputName: string;
  status: 'processing' | 'ready' | 'error';
  errorMessage?: string;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: ThemeMode.TitaniumDark,
  language: LanguageCode.Arabic,
  defaultImageQuality: 85,
  defaultPdfPageSize: PdfPageSize.A4,
  sequentialRename: false,
};
