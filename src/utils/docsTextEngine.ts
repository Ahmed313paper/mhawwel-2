/**
 * Pure TypeScript Text, Data (RFC-4180 CSV/JSON), Subtitle (SRT/VTT/Windows-1256),
 * and PDF Page Range utilities.
 */

export function parsePageRanges(rangeStr: string, maxPages: number): number[] {
  if (!rangeStr || maxPages <= 0) return [];
  const indices: number[] = [];
  const seen = new Set<number>();

  const parts = rangeStr
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    const dashMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (dashMatch) {
      let start = parseInt(dashMatch[1], 10);
      let end = parseInt(dashMatch[2], 10);
      if (Number.isNaN(start) || Number.isNaN(end)) continue;
      if (start > end) {
        [start, end] = [end, start];
      }
      const clampedStart = Math.max(1, start);
      const clampedEnd = Math.min(maxPages, end);
      for (let p = clampedStart; p <= clampedEnd; p++) {
        const zeroIdx = p - 1;
        if (!seen.has(zeroIdx)) {
          seen.add(zeroIdx);
          indices.push(zeroIdx);
        }
      }
    } else if (/^\d+$/.test(part)) {
      const p = parseInt(part, 10);
      if (p >= 1 && p <= maxPages) {
        const zeroIdx = p - 1;
        if (!seen.has(zeroIdx)) {
          seen.add(zeroIdx);
          indices.push(zeroIdx);
        }
      }
    }
  }

  return indices;
}

function escapeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? '' : typeof val === 'object' ? JSON.stringify(val) : String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Converts JSON array of objects (or array of arrays) to RFC-4180 CSV with UTF-8 BOM (\uFEFF)
 * so Arabic text opens cleanly in Microsoft Excel without garbled characters.
 */
export function jsonToCsv(jsonInput: string, includeBom = true): string {
  const parsed = JSON.parse(jsonInput);
  const rows: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
  if (rows.length === 0) {
    return includeBom ? '\uFEFF' : '';
  }

  let csvBody = '';
  if (Array.isArray(rows[0])) {
    csvBody = rows
      .map((row) =>
        (Array.isArray(row) ? row : [row]).map((cell) => escapeCsvCell(cell)).join(',')
      )
      .join('\r\n');
  } else {
    const headerSet = new Set<string>();
    for (const row of rows) {
      if (row && typeof row === 'object' && !Array.isArray(row)) {
        for (const key of Object.keys(row as Record<string, unknown>)) {
          headerSet.add(key);
        }
      }
    }
    const headers = Array.from(headerSet);
    if (headers.length === 0) {
      csvBody = rows.map((r) => escapeCsvCell(r)).join('\r\n');
    } else {
      const lines = [headers.map((h) => escapeCsvCell(h)).join(',')];
      for (const row of rows) {
        const obj = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
        lines.push(headers.map((h) => escapeCsvCell(obj[h])).join(','));
      }
      csvBody = lines.join('\r\n');
    }
  }

  return includeBom ? `\uFEFF${csvBody}` : csvBody;
}

/**
 * Full RFC-4180 CSV parser supporting quoted fields, escaped quotes (""),
 * embedded newlines, and stripping optional UTF-8 BOM.
 */
export function parseCsvRows(csvText: string): string[][] {
  const clean = csvText.charCodeAt(0) === 0xfeff ? csvText.slice(1) : csvText;
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows.filter((r) => r.length > 1 || (r.length === 1 && r[0] !== ''));
}

export function csvToJson(csvText: string): string {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) return '[]';

  const headers = rows[0].map((h, idx) => h.trim() || `column_${idx + 1}`);
  const result = rows.slice(1).map((row) => {
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      obj[header] = row[idx] ?? '';
    });
    return obj;
  });

  return JSON.stringify(result, null, 2);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inlineMarkdownToHtml(line: string): string {
  let out = escapeHtml(line);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  return out;
}

export function markdownToHtmlDocument(md: string, title = 'Muhawwil Document'): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const htmlParts: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      htmlParts.push('</ul>');
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      closeList();
      continue;
    }
    if (trimmed.startsWith('### ')) {
      closeList();
      htmlParts.push(`<h3>${inlineMarkdownToHtml(trimmed.slice(4))}</h3>`);
    } else if (trimmed.startsWith('## ')) {
      closeList();
      htmlParts.push(`<h2>${inlineMarkdownToHtml(trimmed.slice(3))}</h2>`);
    } else if (trimmed.startsWith('# ')) {
      closeList();
      htmlParts.push(`<h1>${inlineMarkdownToHtml(trimmed.slice(2))}</h1>`);
    } else if (/^[-*]\s+/.test(trimmed)) {
      if (!inList) {
        htmlParts.push('<ul>');
        inList = true;
      }
      htmlParts.push(`<li>${inlineMarkdownToHtml(trimmed.replace(/^[-*]\s+/, ''))}</li>`);
    } else if (trimmed.startsWith('> ')) {
      closeList();
      htmlParts.push(`<blockquote>${inlineMarkdownToHtml(trimmed.slice(2))}</blockquote>`);
    } else {
      closeList();
      htmlParts.push(`<p>${inlineMarkdownToHtml(trimmed)}</p>`);
    }
  }
  closeList();

  const hasArabic = /[\u0600-\u06FF]/.test(md);
  const dirAttr = hasArabic ? 'rtl' : 'ltr';

  return `<!doctype html>
<html lang="${hasArabic ? 'ar' : 'en'}" dir="${dirAttr}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif; max-width: 780px; margin: 40px auto; padding: 0 20px; line-height: 1.7; color: #0F172A; background: #FFFFFF; }
    h1, h2, h3 { color: #1E293B; margin-top: 1.5em; }
    code { background: #F1F5F9; padding: 2px 6px; border-radius: 4px; font-family: monospace; }
    blockquote { border-inline-start: 3px solid #5B6472; padding-inline-start: 14px; color: #475569; margin: 1em 0; }
  </style>
</head>
<body>
${htmlParts.join('\n')}
</body>
</html>`;
}

export function htmlToPlainText(html: string): string {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');
  const withBreaks = withoutScripts
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr|blockquote)>/gi, '\n');
  const stripped = withBreaks.replace(/<[^>]+>/g, '');
  return stripped
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function htmlToMarkdown(html: string): string {
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');
  text = text
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '# $1\n\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '## $1\n\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '### $1\n\n')
    .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, '**$1**')
    .replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, '**$1**')
    .replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, '*$1*')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n')
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, '> $1\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function markdownToPlainText(md: string): string {
  return md
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[-*]\s+/gm, '• ')
    .replace(/^>\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .trim();
}

export function srtToVtt(srt: string): string {
  const normalized = srt.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  const converted = normalized.replace(
    /(\d{2}:\d{2}:\d{2}),(\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}),(\d{3})/g,
    '$1.$2 --> $3.$4'
  );
  return `WEBVTT\n\n${converted}\n`;
}

export function vttToSrt(vtt: string): string {
  const normalized = vtt
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/^WEBVTT[^\n]*\n+/i, '')
    .trim();

  const blocks = normalized.split(/\n{2,}/);
  const outBlocks: string[] = [];
  let seq = 1;

  for (const block of blocks) {
    const lines = block.split('\n').filter((l) => l.trim().length > 0);
    if (lines.length === 0) continue;

    // Support both MM:SS.mmm and HH:MM:SS.mmm
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const timeLine = lines[timeLineIdx].replace(
      /(?:(\d{2}):)?(\d{2}):(\d{2})\.(\d{3})/g,
      (_m, hh, mm, ss, ms) => `${hh || '00'}:${mm}:${ss},${ms}`
    );
    const captionLines = lines.slice(timeLineIdx + 1);
    if (captionLines.length === 0) continue;

    outBlocks.push(`${seq}\n${timeLine}\n${captionLines.join('\n')}`);
    seq++;
  }

  return outBlocks.join('\n\n') + (outBlocks.length > 0 ? '\n' : '');
}

export function subtitlesToPlainText(sub: string): string {
  const lines = sub
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/^WEBVTT[^\n]*\n+/i, '')
    .split('\n');

  const textLines: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^\d+$/.test(trimmed)) continue;
    if (/^\d{2}:\d{2}(?::\d{2})?[,.]\d{3}\s*-->/.test(trimmed)) continue;
    textLines.push(trimmed.replace(/<[^>]+>/g, ''));
  }
  return textLines.join('\n');
}

export function decodeWindows1256Bytes(bytes: Uint8Array): string {
  const decoder = new TextDecoder('windows-1256');
  return decoder.decode(bytes);
}
