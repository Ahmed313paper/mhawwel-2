import { LanguageCode } from '../types/app';

export interface Translations {
  appName: string;
  tabs: {
    images: string;
    docs: string;
    media: string;
    settings: string;
  };
  bottomNav: {
    smartImportAria: string;
  };
  globalDrop: {
    title: string;
    sub: string;
    unsupported: string;
  };
  workspace: {
    emptyTitle: string;
    emptySub: string;
    selectBtn: string;
    addMoreBtn: string;
    clearBtn: string;
    filesCountLabel: string;
    changeFileBtn: string;
  };
  splash: {
    subtitle: string;
  };
  smartHub: {
    title: string;
    subtitle: string;
    pickFiles: string;
    dropHint: string;
    detectedLabel: string;
    convertTo: string;
    openInDocs: string;
    openInPdfToImages: string;
    openInPdfSplit: string;
    openInMedia: string;
    openInAudioConvert: string;
    openInVideoExtract: string;
    openInVideoGif: string;
    unsupportedHint: string;
    clearDetected: string;
  };
  imagesLab: {
    modes: {
      converter: string;
      iconPack: string;
      base64: string;
    };
    uploadZoneTitle: string;
    uploadZoneSub: string;
    selectImagesBtn: string;
    clearAllBtn: string;
    targetFormatLabel: string;
    qualityModeLossless: string;
    qualityModeCustom: string;
    qualityLabel: string;
    jpgBgLabel: string;
    bgWhite: string;
    bgBlack: string;
    bgSilver: string;
    resizeLabel: string;
    resizeOriginal: string;
    cropLabel: string;
    cropOriginal: string;
    cropFree: string;
    rotateBtn: string;
    rotateLeft90: string;
    rotateRight90: string;
    rotate180: string;
    flipH: string;
    flipV: string;
    interactiveCropBtn: string;
    resetTransformBtn: string;
    cropDimsLabel: string;
    icoSizeLabel: string;
    downloadAllZip: string;
    packagingZip: string;
    downloadSingle: string;
    previewBtn: string;
    removeItem: string;
    savedBadge: string;
    largerBadge: string;
    sameSizeBadge: string;
    processing: string;
    errorLabel: string;
    totalStats: string;
    previewModalTitle: string;
    beforeLabel: string;
    afterLabel: string;
    closeBtn: string;
    iconPackTitle: string;
    iconPackSub: string;
    iconPackUploadBtn: string;
    iconPackGenerateBtn: string;
    iconPackIncluded: string;
    iconPackReady: string;
    base64Title: string;
    base64Sub: string;
    base64UploadBtn: string;
    base64CopyBtn: string;
    base64CopiedToast: string;
    base64LengthLabel: string;
  };
  docsLab: {
    modes: {
      pdf: string;
      textData: string;
      subtitlesQr: string;
    };
    pdfTools: {
      imagesToPdf: string;
      pdfToImages: string;
      mergePdf: string;
      splitPdf: string;
    };
    addImagesBtn: string;
    pageSizeLabel: string;
    sizeImage: string;
    marginLabel: string;
    marginNone: string;
    marginMedium: string;
    moveUp: string;
    moveDown: string;
    removeBtn: string;
    compilePdfBtn: string;
    compilingPdf: string;
    pdfCompiledToast: string;
    selectPdfBtn: string;
    renderScaleLabel: string;
    scaleStandard: string;
    scaleHigh: string;
    outputImgFormat: string;
    renderPagesBtn: string;
    renderingPages: string;
    downloadAllZip: string;
    downloadPage: string;
    pagesCountLabel: string;
    addPdfsBtn: string;
    mergeMinHint: string;
    mergePdfsBtn: string;
    mergingPdfs: string;
    pdfMergedToast: string;
    splitRangeLabel: string;
    splitRangePlaceholder: string;
    splitPdfBtn: string;
    splittingPdf: string;
    pdfSplitToast: string;
    totalPagesLabel: string;
    textSectionTitle: string;
    textSectionSub: string;
    uploadTextBtn: string;
    inputTextPlaceholder: string;
    sourceFormatLabel: string;
    targetFormatLabel: string;
    livePreviewLabel: string;
    downloadConvertedBtn: string;
    exportPdfBtn: string;
    dataSectionTitle: string;
    dataSectionSub: string;
    uploadDataBtn: string;
    jsonToCsvBtn: string;
    csvToJsonBtn: string;
    downloadResultBtn: string;
    dataInputPlaceholder: string;
    subTitle: string;
    subSub: string;
    uploadSubBtn: string;
    fixWin1256Btn: string;
    win1256FixedToast: string;
    subToVttBtn: string;
    subToSrtBtn: string;
    subToTxtBtn: string;
    subPlaceholder: string;
    qrTitle: string;
    qrSub: string;
    qrInputPlaceholder: string;
    qrDownloadPng: string;
    qrDownloadSvg: string;
    errorInvalidInput: string;
  };
  mediaLab: {
    modes: {
      audioConverter: string;
      videoToAudio: string;
      clipsAndGif: string;
    };
    uploadAudioBtn: string;
    audioTitle: string;
    audioSub: string;
    durationLabel: string;
    sampleRateLabel: string;
    originalSizeLabel: string;
    targetAudioFormat: string;
    wavRateLabel: string;
    rateOriginal: string;
    wavChannelsLabel: string;
    monoLabel: string;
    stereoLabel: string;
    convertAudioBtn: string;
    convertingMsg: string;
    downloadOutputBtn: string;
    beforeLabel: string;
    afterLabel: string;
    extractTitle: string;
    extractSub: string;
    uploadVideoBtn: string;
    extractBtn: string;
    extractingMsg: string;
    shortClipBadge: string;
    clipModeGif: string;
    clipModeCompress: string;
    startSecLabel: string;
    endSecLabel: string;
    gifWidthLabel: string;
    gifFpsLabel: string;
    maxSegmentHint: string;
    createGifBtn: string;
    creatingGifMsg: string;
    resolutionLabel: string;
    resOriginal: string;
    bitrateLabel: string;
    bitrateHigh: string;
    bitrateBalanced: string;
    bitrateCompact: string;
    compressVideoBtn: string;
    compressingMsg: string;
    savedLabel: string;
    mediaError: string;
    trimKeepLabel: string;
    trimCutMiddleLabel: string;
    trimFromLabel: string;
    trimToLabel: string;
    trimKeptHint: string;
    trimCutHint: string;
    playLabel: string;
    pauseLabel: string;
  };
  settings: {
    heroVersion: string;
    heroEcosystem: string;
    footerVersionTitle: string;
    footerPrivacyNote: string;
    accDefaultsTitle: string;
    accDefaultsSub: string;
    defaultQuality: string;
    defaultPdfSize: string;
    sequentialRename: string;
    sequentialRenameHint: string;
    accAppearanceTitle: string;
    accAppearanceSub: string;
    themeLabel: string;
    themes: {
      titaniumDark: string;
      oledBlack: string;
      paperLight: string;
    };
    languageLabel: string;
    langAr: string;
    langEn: string;
    accDataTitle: string;
    accDataSub: string;
    exportSettings: string;
    importSettings: string;
    clearHistory: string;
    historyCount: string;
    accSystemTitle: string;
    accSystemSub: string;
    openInstallCenter: string;
    forceUpdateBtn: string;
    updatingMsg: string;
    upToDateToast: string;
    exportedToast: string;
    importedToast: string;
    invalidImportToast: string;
    historyClearedToast: string;
    confirmClearTitle: string;
    confirmClearBody: string;
    confirmBtn: string;
    cancelBtn: string;
  };
  installCenter: {
    modalTitle: string;
    deviceDetectedPrefix: string;
    installedStatus: string;
    installPwaBtn: string;
    downloadApkBtn: string;
    apkComingSoon: string;
    iosGuideTitle: string;
    iosStep1: string;
    iosStep2: string;
    desktopGuideHint: string;
    checkUpdatesBtn: string;
    checkingUpdates: string;
    whatsNewTitle: string;
    whatsNewItems: string[];
    otherSystemsTitle: string;
    osNames: {
      android: string;
      harmony: string;
      ios: string;
      windows: string;
      macos: string;
      linux: string;
    };
    closeBtn: string;
  };
  picker: {
    selectTitle: string;
    cancel: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, Translations> = {
  [LanguageCode.Arabic]: {
    appName: 'مُحوّل',
    tabs: {
      images: 'الصور',
      docs: 'المستندات',
      media: 'الصوت والفيديو',
      settings: 'الإعدادات',
    },
    bottomNav: {
      smartImportAria: 'إضافة ملفات للتحويل الفوري',
    },
    globalDrop: {
      title: 'أفلت الملفات للتحويل الفوري',
      sub: 'صور · PDF · مستندات · صوت · فيديو',
      unsupported: 'صيغة هذا الملف غير مدعومة حالياً',
    },
    workspace: {
      emptyTitle: 'اختر ملفات أو اضغط زر + بالأسفل',
      emptySub: 'تتم المعالجة بالكامل داخل متصفحك بدون رفع لأي خادم',
      selectBtn: 'اختيار ملفات',
      addMoreBtn: 'إضافة',
      clearBtn: 'مسح القائمة',
      filesCountLabel: 'ملفات',
      changeFileBtn: 'تغيير الملف',
    },
    splash: {
      subtitle: 'منظومة MIVRA',
    },
    smartHub: {
      title: 'الكشف الذكي الفوري',
      subtitle: 'اسحب أو اختر أي ملف وسنقترح صيغ التحويل المناسبة فوراً',
      pickFiles: 'اختيار ملفات',
      dropHint: 'PNG · JPG · SVG · PDF · MD · CSV · SRT · WAV · MP4',
      detectedLabel: 'تم رصد الملف:',
      convertTo: 'تحويل فوري إلى:',
      openInDocs: 'فتح في مختبر المستندات',
      openInPdfToImages: 'تحويل PDF إلى صور',
      openInPdfSplit: 'تقسيم / استخراج صفحات',
      openInMedia: 'فتح في مختبر الصوت والفيديو',
      openInAudioConvert: 'تحويل الصيغة الصوتية',
      openInVideoExtract: 'استخراج الصوت من الفيديو',
      openInVideoGif: 'تحويل إلى GIF أو ضغط',
      unsupportedHint: 'هذه الصيغة غير مدعومة حالياً',
      clearDetected: 'إخلاء',
    },
    imagesLab: {
      modes: {
        converter: 'محوّل الصور',
        iconPack: 'حزمة الأيقونات',
        base64: 'كود Base64',
      },
      uploadZoneTitle: 'اختر ملفات أو اضغط زر + بالأسفل',
      uploadZoneSub: 'تتم المعالجة بالكامل داخل متصفحك بدون رفع لأي خادم',
      selectImagesBtn: 'إضافة صور',
      clearAllBtn: 'مسح القائمة',
      targetFormatLabel: 'الصيغة المطلوبة',
      qualityModeLossless: 'بدون فقدان دقة (100% الأصلية)',
      qualityModeCustom: 'ضغط وتصغير مخصص',
      qualityLabel: 'جودة الضغط',
      jpgBgLabel: 'خلفية الشفافية (JPG)',
      bgWhite: 'أبيض',
      bgBlack: 'أسود',
      bgSilver: 'فضي',
      resizeLabel: 'الحد الأقصى للأبعاد',
      resizeOriginal: 'الأبعاد الأصلية',
      cropLabel: 'نسبة القص',
      cropOriginal: 'أصلي',
      cropFree: 'حر',
      rotateBtn: 'تدوير 90°',
      rotateLeft90: 'تدوير 90° يسار',
      rotateRight90: 'تدوير 90° يمين',
      rotate180: '180°',
      flipH: 'قلب أفقي',
      flipV: 'قلب عمودي',
      interactiveCropBtn: 'اقتصاص تفاعلي',
      resetTransformBtn: 'إعادة ضبط',
      cropDimsLabel: 'أبعاد القص',
      icoSizeLabel: 'مقاس أيقونة ICO',
      downloadAllZip: 'تنزيل الكل (ZIP)',
      packagingZip: 'جارٍ تجهيز الأرشيف...',
      downloadSingle: 'تنزيل',
      previewBtn: 'معاينة',
      removeItem: 'حذف',
      savedBadge: 'توفير',
      largerBadge: 'زيادة',
      sameSizeBadge: 'نفس الحجم',
      processing: 'جارٍ التحويل...',
      errorLabel: 'تعذر تحويل الملف',
      totalStats: 'ملخص الدفعة',
      previewModalTitle: 'معاينة النتيجة',
      beforeLabel: 'قبل',
      afterLabel: 'بعد',
      closeBtn: 'إغلاق',
      iconPackTitle: 'مولّد حزمة أيقونات التطبيقات',
      iconPackSub: 'ارفع صورة مربعة أو شعار SVG لتوليد جميع مقاسات الويب و iOS و favicon.ico في أرشيف ZIP واحد',
      iconPackUploadBtn: 'اختيار شعار / أيقونة',
      iconPackGenerateBtn: 'توليد وتحميل app-icons-pack.zip',
      iconPackIncluded: 'الملفات المشمولة في الحزمة',
      iconPackReady: 'تم تنزيل حزمة الأيقونات بنجاح',
      base64Title: 'محوّل الصور إلى Base64 / Data URL',
      base64Sub: 'انسخ كود Data URL جاهزاً للاستخدام المباشر في CSS أو HTML أو JSON',
      base64UploadBtn: 'اختيار صورة أو SVG',
      base64CopyBtn: 'نسخ الكود كاملاً',
      base64CopiedToast: 'تم نسخ Data URL إلى الحافظة',
      base64LengthLabel: 'طول السلسلة النصية',
    },
    docsLab: {
      modes: {
        pdf: 'PDF',
        textData: 'نصوص وبيانات',
        subtitlesQr: 'ترجمة و QR',
      },
      pdfTools: {
        imagesToPdf: 'صور ← PDF',
        pdfToImages: 'PDF ← صور',
        mergePdf: 'دمج PDF',
        splitPdf: 'تقسيم PDF',
      },
      addImagesBtn: 'إضافة صور',
      pageSizeLabel: 'مقاس الصفحة',
      sizeImage: 'مقاس الصورة',
      marginLabel: 'الهامش',
      marginNone: 'بدون',
      marginMedium: 'متوسط',
      moveUp: 'أعلى',
      moveDown: 'أسفل',
      removeBtn: 'حذف',
      compilePdfBtn: 'إنشاء وتنزيل PDF',
      compilingPdf: 'جارٍ إنشاء PDF...',
      pdfCompiledToast: 'تم إنشاء ملف PDF وتنزيله بنجاح',
      selectPdfBtn: 'اختيار ملف PDF',
      renderScaleLabel: 'دقة الاستخراج',
      scaleStandard: 'عادي 1.5x',
      scaleHigh: 'عالي 2x',
      outputImgFormat: 'صيغة الصور',
      renderPagesBtn: 'استخراج الصفحات',
      renderingPages: 'جارٍ تحويل الصفحات...',
      downloadAllZip: 'تنزيل الكل (ZIP)',
      downloadPage: 'تنزيل',
      pagesCountLabel: 'صفحة',
      addPdfsBtn: 'إضافة ملفات PDF',
      mergeMinHint: 'أضف ملفَي PDF على الأقل لدمجهما في مستند واحد',
      mergePdfsBtn: 'دمج وتنزيل PDF',
      mergingPdfs: 'جارٍ دمج الملفات...',
      pdfMergedToast: 'تم دمج ملفات PDF بنجاح',
      splitRangeLabel: 'نطاق الصفحات المطلوبة',
      splitRangePlaceholder: 'مثال: 1-3, 5, 7',
      splitPdfBtn: 'استخراج وتنزيل PDF',
      splittingPdf: 'جارٍ استخراج الصفحات...',
      pdfSplitToast: 'تم استخراج الصفحات المحددة بنجاح',
      totalPagesLabel: 'إجمالي الصفحات',
      textSectionTitle: 'محوّل النصوص والمستندات (TXT / MD / HTML / PDF)',
      textSectionSub: 'ارفع ملفاً أو الصق النص مباشرة مع معاينة فورية ودعم كامل للعربية',
      uploadTextBtn: 'رفع ملف نصي',
      inputTextPlaceholder: 'اكتب أو الصق النص أو كود Markdown / HTML هنا...',
      sourceFormatLabel: 'نوع الإدخال',
      targetFormatLabel: 'صيغة التصدير',
      livePreviewLabel: 'المعاينة الفورية',
      downloadConvertedBtn: 'تنزيل الملف المحوّل',
      exportPdfBtn: 'تصدير كـ PDF (عربي UTF-8)',
      dataSectionTitle: 'محوّل الجداول والبيانات (JSON ↔ CSV)',
      dataSectionSub: 'تحويل متوافق مع RFC-4180 مع إضافة UTF-8 BOM تلقائياً لفتح العربية في Excel بلا رموز غريبة',
      uploadDataBtn: 'رفع JSON أو CSV',
      jsonToCsvBtn: 'JSON ← CSV',
      csvToJsonBtn: 'CSV ← JSON',
      downloadResultBtn: 'تنزيل النتيجة',
      dataInputPlaceholder: 'الصق مصفوفة JSON أو بيانات CSV هنا...',
      subTitle: 'مُحوّل ومُصلح ملفات الترجمة (SRT ↔ VTT ↔ TXT)',
      subSub: 'تحويل التوقيتات أو تجريد النص، مع إصلاح ترميز العربية التالف (Windows-1256 → UTF-8)',
      uploadSubBtn: 'رفع ملف ترجمة (.srt / .vtt)',
      fixWin1256Btn: 'إصلاح ترميز العربية التالف (Windows-1256 → UTF-8)',
      win1256FixedToast: 'تم فك الترميز العربي (Windows-1256 → UTF-8) بنجاح',
      subToVttBtn: 'تنزيل VTT',
      subToSrtBtn: 'تنزيل SRT',
      subToTxtBtn: 'تنزيل TXT',
      subPlaceholder: 'الصق محتوى ملف الترجمة SRT أو VTT هنا...',
      qrTitle: 'مولّد رمز QR أوفلاين',
      qrSub: 'أدخل رابطاً أو بيانات Wi-Fi أو ملاحظة لتوليد رمز QR عالي التباين محلياً',
      qrInputPlaceholder: 'https://example.com أو أي نص...',
      qrDownloadPng: 'تنزيل PNG',
      qrDownloadSvg: 'تنزيل SVG',
      errorInvalidInput: 'تعذر معالجة المدخلات، تحقق من صحة الصيغة',
    },
    mediaLab: {
      modes: {
        audioConverter: 'تحويل الصوت',
        videoToAudio: 'استخراج من فيديو',
        clipsAndGif: 'مقاطع و GIF',
      },
      uploadAudioBtn: 'اختيار ملف صوتي',
      audioTitle: 'محوّل الصوتيات المحلي',
      audioSub: 'معاينة وتحويل MP3 / WAV / OGG / M4A / WEBM محلياً عبر محرك الصوت بالمتصفح',
      durationLabel: 'المدة',
      sampleRateLabel: 'معدل العينة',
      originalSizeLabel: 'الحجم الأصلي',
      targetAudioFormat: 'صيغة التصدير المتاحة',
      wavRateLabel: 'تردد WAV',
      rateOriginal: 'الأصلي',
      wavChannelsLabel: 'القنوات',
      monoLabel: 'أحادي (Mono)',
      stereoLabel: 'ستيريو (Stereo)',
      convertAudioBtn: 'تحويل وتصدير الصوت',
      convertingMsg: 'جارٍ ترميز الصوت...',
      downloadOutputBtn: 'تنزيل الملف الناتج',
      beforeLabel: 'قبل',
      afterLabel: 'بعد',
      extractTitle: 'استخراج الصوت من الفيديو',
      extractSub: 'افصل المسار الصوتي من مقاطع MP4 / WEBM / MOV مباشرة على جهازك',
      uploadVideoBtn: 'اختيار ملف فيديو',
      extractBtn: 'استخراج الصوت الآن',
      extractingMsg: 'جارٍ استخراج الصوت...',
      shortClipBadge: 'مثالي للمقاطع القصيرة حتى 60 ثانية للمعالجة الفورية على الجهاز',
      clipModeGif: 'فيديو إلى GIF متحرك',
      clipModeCompress: 'ضغط وتصغير حجم الفيديو',
      startSecLabel: 'البداية (ثانية)',
      endSecLabel: 'النهاية (ثانية)',
      gifWidthLabel: 'العرض',
      gifFpsLabel: 'الإطارات (FPS)',
      maxSegmentHint: 'الحد الأقصى للقطة GIF هو 15 ثانية لضمان سرعة المعالجة',
      createGifBtn: 'إنشاء GIF متحرك',
      creatingGifMsg: 'جارٍ ترميز إطارات GIF89a...',
      resolutionLabel: 'الدقة المستهدفة',
      resOriginal: 'الدقة الأصلية (أعلى وضوح)',
      bitrateLabel: 'جودة الضغط',
      bitrateHigh: 'عالي',
      bitrateBalanced: 'متوازن',
      bitrateCompact: 'مضغوط للمشاركة',
      compressVideoBtn: 'تصدير الفيديو الآن',
      compressingMsg: 'جارٍ تصدير المقطع...',
      savedLabel: 'توفير',
      mediaError: 'تعذر معالجة ملف الوسائط في هذا المتصفح',
      trimKeepLabel: 'تحديد جزء للإبقاء عليه',
      trimCutMiddleLabel: 'قص منتصف وحذفه',
      trimFromLabel: 'من',
      trimToLabel: 'إلى',
      trimKeptHint: 'سيتم تصدير الجزء المحدد بالفضي فقط',
      trimCutHint: 'سيتم حذف الجزء المظلل بالأحمر ودمج ما قبله وما بعده بسلاسة',
      playLabel: 'تشغيل',
      pauseLabel: 'إيقاف',
    },
    settings: {
      heroVersion: 'الإصدار V1.0 • منظومة MIVRA',
      heroEcosystem: 'معالجة محلية 100% داخل الجهاز',
      footerVersionTitle: 'V1.0 مُحوّل',
      footerPrivacyNote: 'من تطوير MIVRA (ميرفا) — استوديو تحويل وضغط ملفات محلي بالكامل بدون سحابة أو تتبع.',
      accDefaultsTitle: 'إعدادات التحويل الافتراضية',
      accDefaultsSub: 'الجودة، مقاس PDF، والتسمية التسلسلية',
      defaultQuality: 'جودة الصور الافتراضية',
      defaultPdfSize: 'مقاس صفحة PDF الافتراضي',
      sequentialRename: 'التسمية التسلسلية التلقائية',
      sequentialRenameHint: 'حفظ المخرجات بصيغة Muhawwil_01, Muhawwil_02',
      accAppearanceTitle: 'المظهر واللغة',
      accAppearanceSub: '3 أوضاع عرض + العربية والإنجليزية',
      themeLabel: 'وضع العرض',
      themes: {
        titaniumDark: 'داكن فضي',
        oledBlack: 'أسود OLED',
        paperLight: 'فاتح ورقي',
      },
      languageLabel: 'لغة الواجهة',
      langAr: 'العربية',
      langEn: 'English',
      accDataTitle: 'إدارة البيانات والنسخ الاحتياطي',
      accDataSub: 'تصدير واستيراد الإعدادات وسجل التحويلات',
      exportSettings: 'تصدير إعدادات JSON',
      importSettings: 'استيراد إعدادات JSON',
      clearHistory: 'مسح سجل التحويلات',
      historyCount: 'العناصر المسجلة محلياً',
      accSystemTitle: 'النظام والتطبيق',
      accSystemSub: 'تطبيقات الجهاز والتحديثات v1.0.0',
      openInstallCenter: 'تطبيقات الجهاز والتحديثات v1.0.0',
      forceUpdateBtn: 'فحص وتحديث التطبيق الآن',
      updatingMsg: 'جارٍ فحص وتحديث ملفات التطبيق...',
      upToDateToast: 'أنت تستخدم أحدث إصدار (v1.0.0)',
      exportedToast: 'تم تصدير ملف الإعدادات بنجاح',
      importedToast: 'تم استيراد الإعدادات وتطبيقها',
      invalidImportToast: 'ملف JSON غير صالح',
      historyClearedToast: 'تم مسح سجل التحويلات المحلي',
      confirmClearTitle: 'مسح سجل التحويلات',
      confirmClearBody: 'هل تريد حذف سجل التحويلات المحفوظ محلياً؟ لن تتأثر إعداداتك.',
      confirmBtn: 'تأكيد المسح',
      cancelBtn: 'إلغاء',
    },
    installCenter: {
      modalTitle: 'مركز التحميل والتثبيت الذكي',
      deviceDetectedPrefix: 'النظام المكتشف:',
      installedStatus: 'التطبيق مثبت ويعمل بوضع التطبيق المستقل',
      installPwaBtn: 'تثبيت التطبيق على الجهاز (PWA)',
      downloadApkBtn: 'تحميل حزمة Android APK',
      apkComingSoon: 'رابط APK الرسمي سيُتاح فور صدور الحزمة الموقّعة',
      iosGuideTitle: 'التثبيت على iPhone / iPad عبر Safari',
      iosStep1: '1. اضغط على زر المشاركة (Share) في شريط Safari.',
      iosStep2: '2. اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).',
      desktopGuideHint: 'يمكنك التثبيت كتطبيق مستقل من قائمة المتصفح (Install Muhawwil) للعمل دون اتصال.',
      checkUpdatesBtn: 'فحص التحديثات الآن',
      checkingUpdates: 'جارٍ الفحص...',
      whatsNewTitle: 'ما الجديد v1.0.0',
      whatsNewItems: [
        'مختبر الصور: قص تفاعلي، تدوير/قلب، وضع 100% بدون فقدان دقة، ومعاينة ICO',
        'مختبر المستندات: PDF (دمج/تقسيم/تحويل) + النصوص و CSV + إصلاح الترجمة و QR',
        'استوديو الصوت والفيديو: موجة صوتية ومشغل مباشر مع قص وتحديد + دقة أصلية',
      ],
      otherSystemsTitle: 'التحميل لنظام آخر',
      osNames: {
        android: 'Android',
        harmony: 'HarmonyOS',
        ios: 'iOS / iPadOS',
        windows: 'Windows',
        macos: 'macOS',
        linux: 'Linux',
      },
      closeBtn: 'إغلاق',
    },
    picker: {
      selectTitle: 'اختر خياراً',
      cancel: 'إلغاء',
    },
  },
  [LanguageCode.English]: {
    appName: 'Muhawwil',
    tabs: {
      images: 'Images',
      docs: 'Documents',
      media: 'Audio & Video',
      settings: 'Settings',
    },
    bottomNav: {
      smartImportAria: 'Smart Import Files',
    },
    globalDrop: {
      title: 'Drop files for instant conversion',
      sub: 'Images · PDF · Docs · Audio · Video',
      unsupported: 'This file format is not supported yet',
    },
    workspace: {
      emptyTitle: 'Select files or tap + below',
      emptySub: '100% client-side processing in your browser with zero uploads',
      selectBtn: 'Select Files',
      addMoreBtn: 'Add',
      clearBtn: 'Clear',
      filesCountLabel: 'files',
      changeFileBtn: 'Change File',
    },
    splash: {
      subtitle: 'MIVRA Ecosystem',
    },
    smartHub: {
      title: 'Instant Smart Detect',
      subtitle: 'Drop or pick any file to reveal instant target conversion actions',
      pickFiles: 'Pick Files',
      dropHint: 'PNG · JPG · SVG · PDF · MD · CSV · SRT · WAV · MP4',
      detectedLabel: 'Detected file:',
      convertTo: 'Quick convert to:',
      openInDocs: 'Open in Documents Lab',
      openInPdfToImages: 'PDF to Images',
      openInPdfSplit: 'Split / Extract PDF',
      openInMedia: 'Open in Audio & Video Lab',
      openInAudioConvert: 'Convert Audio Format',
      openInVideoExtract: 'Extract Audio Track',
      openInVideoGif: 'Make GIF or Compress',
      unsupportedHint: 'This file format is not supported yet',
      clearDetected: 'Clear',
    },
    imagesLab: {
      modes: {
        converter: 'Converter',
        iconPack: 'Icon Pack',
        base64: 'Base64',
      },
      uploadZoneTitle: 'Select files or tap + below',
      uploadZoneSub: '100% client-side processing in your browser with zero uploads',
      selectImagesBtn: 'Add Images',
      clearAllBtn: 'Clear Queue',
      targetFormatLabel: 'Target Format',
      qualityModeLossless: 'Lossless (100% Original)',
      qualityModeCustom: 'Custom Compression',
      qualityLabel: 'Quality',
      jpgBgLabel: 'Transparency Fill (JPG)',
      bgWhite: 'White',
      bgBlack: 'Black',
      bgSilver: 'Silver',
      resizeLabel: 'Max Dimension',
      resizeOriginal: 'Original Size',
      cropLabel: 'Aspect Crop',
      cropOriginal: 'Original',
      cropFree: 'Free',
      rotateBtn: 'Rotate 90°',
      rotateLeft90: 'Rotate 90° Left',
      rotateRight90: 'Rotate 90° Right',
      rotate180: '180°',
      flipH: 'Flip H',
      flipV: 'Flip V',
      interactiveCropBtn: 'Interactive Crop',
      resetTransformBtn: 'Reset',
      cropDimsLabel: 'Crop Size',
      icoSizeLabel: 'ICO Size',
      downloadAllZip: 'Download All (ZIP)',
      packagingZip: 'Packaging ZIP...',
      downloadSingle: 'Download',
      previewBtn: 'Preview',
      removeItem: 'Remove',
      savedBadge: 'Saved',
      largerBadge: 'Larger',
      sameSizeBadge: 'Unchanged',
      processing: 'Converting...',
      errorLabel: 'Failed to convert file',
      totalStats: 'Batch Summary',
      previewModalTitle: 'Output Preview',
      beforeLabel: 'Before',
      afterLabel: 'After',
      closeBtn: 'Close',
      iconPackTitle: 'App Icon Pack Generator',
      iconPackSub: 'Upload a square image or SVG logo to generate all web, iOS, and favicon.ico sizes in one ZIP archive',
      iconPackUploadBtn: 'Choose Logo / Image',
      iconPackGenerateBtn: 'Generate & Download app-icons-pack.zip',
      iconPackIncluded: 'Included Files',
      iconPackReady: 'App icon pack ZIP downloaded',
      base64Title: 'Image to Base64 / Data URL',
      base64Sub: 'Copy a ready-to-use Data URL string for CSS, HTML, or JSON payloads',
      base64UploadBtn: 'Choose Image or SVG',
      base64CopyBtn: 'Copy Full Data URL',
      base64CopiedToast: 'Data URL copied to clipboard',
      base64LengthLabel: 'String Length',
    },
    docsLab: {
      modes: {
        pdf: 'PDF',
        textData: 'Text & Data',
        subtitlesQr: 'Subs & QR',
      },
      pdfTools: {
        imagesToPdf: 'Images → PDF',
        pdfToImages: 'PDF → Images',
        mergePdf: 'Merge PDF',
        splitPdf: 'Split PDF',
      },
      addImagesBtn: 'Add Images',
      pageSizeLabel: 'Page Size',
      sizeImage: 'Image Size',
      marginLabel: 'Margin',
      marginNone: 'None',
      marginMedium: 'Medium',
      moveUp: 'Up',
      moveDown: 'Down',
      removeBtn: 'Remove',
      compilePdfBtn: 'Build & Download PDF',
      compilingPdf: 'Building PDF...',
      pdfCompiledToast: 'PDF built and downloaded',
      selectPdfBtn: 'Choose PDF File',
      renderScaleLabel: 'Render Quality',
      scaleStandard: 'Standard 1.5x',
      scaleHigh: 'High 2x',
      outputImgFormat: 'Output Image',
      renderPagesBtn: 'Render Pages',
      renderingPages: 'Rendering pages...',
      downloadAllZip: 'Download All (ZIP)',
      downloadPage: 'Download',
      pagesCountLabel: 'pages',
      addPdfsBtn: 'Add PDF Files',
      mergeMinHint: 'Add at least 2 PDF files to merge them into one document',
      mergePdfsBtn: 'Merge & Download PDF',
      mergingPdfs: 'Merging PDFs...',
      pdfMergedToast: 'PDF files merged successfully',
      splitRangeLabel: 'Page Ranges to Extract',
      splitRangePlaceholder: 'e.g. 1-3, 5, 7',
      splitPdfBtn: 'Extract & Download PDF',
      splittingPdf: 'Extracting pages...',
      pdfSplitToast: 'Selected pages extracted to PDF',
      totalPagesLabel: 'Total Pages',
      textSectionTitle: 'Text & Document Converter (TXT / MD / HTML / PDF)',
      textSectionSub: 'Upload a file or paste text directly with live preview and full Arabic UTF-8 PDF export',
      uploadTextBtn: 'Upload Text File',
      inputTextPlaceholder: 'Type or paste plain text, Markdown, or HTML here...',
      sourceFormatLabel: 'Input Mode',
      targetFormatLabel: 'Target Format',
      livePreviewLabel: 'Live Output Preview',
      downloadConvertedBtn: 'Download Converted File',
      exportPdfBtn: 'Export PDF (UTF-8 / Arabic)',
      dataSectionTitle: 'Tabular & Data Converter (JSON ↔ CSV)',
      dataSectionSub: 'RFC-4180 compliant converter with UTF-8 BOM (\\uFEFF) so Arabic CSV opens cleanly in Excel',
      uploadDataBtn: 'Upload JSON or CSV',
      jsonToCsvBtn: 'JSON → CSV',
      csvToJsonBtn: 'CSV → JSON',
      downloadResultBtn: 'Download Result',
      dataInputPlaceholder: 'Paste JSON array or CSV rows here...',
      subTitle: 'Subtitles Converter & Arabic Fixer (SRT ↔ VTT ↔ TXT)',
      subSub: 'Convert timestamps or strip to plain text, plus 1-tap Windows-1256 → UTF-8 Arabic decoder',
      uploadSubBtn: 'Upload Subtitle (.srt / .vtt)',
      fixWin1256Btn: 'Fix Garbled Arabic Encoding (Windows-1256 → UTF-8)',
      win1256FixedToast: 'Decoded Arabic bytes (Windows-1256 → UTF-8)',
      subToVttBtn: 'Download VTT',
      subToSrtBtn: 'Download SRT',
      subToTxtBtn: 'Download TXT',
      subPlaceholder: 'Paste SRT or VTT subtitle content here...',
      qrTitle: 'Offline QR Code Studio',
      qrSub: 'Enter any URL, Wi-Fi text, or note for instant high-contrast PNG & SVG QR codes',
      qrInputPlaceholder: 'https://example.com or any text...',
      qrDownloadPng: 'Download PNG',
      qrDownloadSvg: 'Download SVG',
      errorInvalidInput: 'Could not process input. Check formatting.',
    },
    mediaLab: {
      modes: {
        audioConverter: 'Audio',
        videoToAudio: 'Extract',
        clipsAndGif: 'Clips & GIF',
      },
      uploadAudioBtn: 'Choose Audio File',
      audioTitle: 'Local Audio Converter',
      audioSub: 'Preview and convert MP3 / WAV / OGG / M4A / WEBM offline using Web Audio',
      durationLabel: 'Duration',
      sampleRateLabel: 'Sample Rate',
      originalSizeLabel: 'Original Size',
      targetAudioFormat: 'Supported Output Format',
      wavRateLabel: 'WAV Rate',
      rateOriginal: 'Original',
      wavChannelsLabel: 'Channels',
      monoLabel: 'Mono',
      stereoLabel: 'Stereo',
      convertAudioBtn: 'Convert & Export Audio',
      convertingMsg: 'Encoding audio...',
      downloadOutputBtn: 'Download Output',
      beforeLabel: 'Before',
      afterLabel: 'After',
      extractTitle: 'Extract Audio from Video',
      extractSub: 'Separate the audio track from MP4 / WEBM / MOV clips directly on device',
      uploadVideoBtn: 'Choose Video File',
      extractBtn: 'Extract Audio Track',
      extractingMsg: 'Extracting audio...',
      shortClipBadge: 'Optimized for short clips up to 60 seconds for instant on-device processing',
      clipModeGif: 'Video to Animated GIF',
      clipModeCompress: 'Export / Compress Video',
      startSecLabel: 'Start (sec)',
      endSecLabel: 'End (sec)',
      gifWidthLabel: 'Width',
      gifFpsLabel: 'FPS',
      maxSegmentHint: 'GIF segments are capped at 15 seconds for smooth mobile memory usage',
      createGifBtn: 'Create Animated GIF',
      creatingGifMsg: 'Encoding GIF89a frames...',
      resolutionLabel: 'Target Resolution',
      resOriginal: 'Original Res (Max Detail)',
      bitrateLabel: 'Compression Level',
      bitrateHigh: 'High',
      bitrateBalanced: 'Balanced',
      bitrateCompact: 'Compact Share',
      compressVideoBtn: 'Export Video Now',
      compressingMsg: 'Exporting clip...',
      savedLabel: 'Saved',
      mediaError: 'Could not process this media file in browser',
      trimKeepLabel: 'Keep Selection',
      trimCutMiddleLabel: 'Cut Middle & Merge',
      trimFromLabel: 'From',
      trimToLabel: 'To',
      trimKeptHint: 'Exports only the highlighted segment',
      trimCutHint: 'Removes the red middle section and merges cleanly',
      playLabel: 'Play',
      pauseLabel: 'Pause',
    },
    settings: {
      heroVersion: 'Version V1.0 • MIVRA Ecosystem',
      heroEcosystem: '100% Local-First Device Processing',
      footerVersionTitle: 'Muhawwil V1.0',
      footerPrivacyNote: 'Developed by MIVRA — 100% local file conversion & compression studio with zero cloud or tracking.',
      accDefaultsTitle: 'Default Conversion Settings',
      accDefaultsSub: 'Quality, PDF page size, and sequential rename',
      defaultQuality: 'Default Image Quality',
      defaultPdfSize: 'Default PDF Page Size',
      sequentialRename: 'Sequential Auto-Rename',
      sequentialRenameHint: 'Save outputs as Muhawwil_01, Muhawwil_02',
      accAppearanceTitle: 'Appearance & Language',
      accAppearanceSub: '3 Display Modes + Arabic & English',
      themeLabel: 'Display Theme',
      themes: {
        titaniumDark: 'Titanium Dark',
        oledBlack: 'OLED Black',
        paperLight: 'Paper Light',
      },
      languageLabel: 'Interface Language',
      langAr: 'العربية',
      langEn: 'English',
      accDataTitle: 'Data & Backup Management',
      accDataSub: 'Export/import settings JSON and clear history',
      exportSettings: 'Export Settings JSON',
      importSettings: 'Import Settings JSON',
      clearHistory: 'Clear Conversion History',
      historyCount: 'Saved local entries',
      accSystemTitle: 'System & Application',
      accSystemSub: 'Device apps & updates v1.0.0',
      openInstallCenter: 'Device Apps & Updates v1.0.0',
      forceUpdateBtn: 'Check & Update App Now',
      updatingMsg: 'Checking and refreshing cached shell...',
      upToDateToast: 'You are on the latest version (v1.0.0)',
      exportedToast: 'Settings JSON exported successfully',
      importedToast: 'Settings imported and applied',
      invalidImportToast: 'Invalid settings JSON file',
      historyClearedToast: 'Local conversion history cleared',
      confirmClearTitle: 'Clear Conversion History',
      confirmClearBody: 'Delete locally stored conversion metadata? Your preferences remain intact.',
      confirmBtn: 'Clear History',
      cancelBtn: 'Cancel',
    },
    installCenter: {
      modalTitle: 'Smart Download & Install Center',
      deviceDetectedPrefix: 'Detected Platform:',
      installedStatus: 'Installed and running in standalone mode',
      installPwaBtn: 'Install App on Device (PWA)',
      downloadApkBtn: 'Download Android APK',
      apkComingSoon: 'Official signed APK download will activate once published',
      iosGuideTitle: 'Install on iPhone / iPad via Safari',
      iosStep1: '1. Tap the Share button in the Safari toolbar.',
      iosStep2: '2. Scroll and tap "Add to Home Screen".',
      desktopGuideHint: 'Install as a standalone desktop app from your browser bar for offline access.',
      checkUpdatesBtn: 'Check for Updates Now',
      checkingUpdates: 'Checking...',
      whatsNewTitle: "What's New v1.0.0",
      whatsNewItems: [
        'Images Lab: Interactive crop, rotate/flip, 100% lossless mode & ICO preview',
        'Docs Lab: PDF studio (merge/split/convert), JSON↔CSV, Subtitles & QR',
        'Media Studio: Live video player, audio waveform, Keep/Cut-Middle trim & max detail',
      ],
      otherSystemsTitle: 'Download for Another System',
      osNames: {
        android: 'Android',
        harmony: 'HarmonyOS',
        ios: 'iOS / iPadOS',
        windows: 'Windows',
        macos: 'macOS',
        linux: 'Linux',
      },
      closeBtn: 'Close',
    },
    picker: {
      selectTitle: 'Choose an Option',
      cancel: 'Cancel',
    },
  },
};
