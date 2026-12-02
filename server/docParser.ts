import JSZip from 'jszip';

export interface DocumentChunk {
  id: string;
  label: string;
  text: string;
}

const MAX_ARCHIVE_BYTES = 12 * 1024 * 1024;
const MAX_CHUNKS = 180;
const MAX_TOTAL_CHARS = 120_000;

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function stripXmlToParagraphs(xml: string, breakTagRegex: RegExp): string[] {
  const withBreaks = xml
    .replace(breakTagRegex, '\n')
    .replace(/<[^>]+>/g, ' ');
  return decodeXmlEntities(withBreaks)
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);
}

export function chunkPlainText(text: string, prefix = 'Section'): DocumentChunk[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const blocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const chunks: DocumentChunk[] = [];
  let buffer = '';
  let sectionIndex = 1;
  let totalChars = 0;

  const pushChunk = (content: string) => {
    if (!content.trim() || chunks.length >= MAX_CHUNKS || totalChars >= MAX_TOTAL_CHARS) return;
    const clipped = content.trim().slice(0, 1400);
    chunks.push({
      id: `chunk-${sectionIndex}`,
      label: `${prefix} ${sectionIndex}`,
      text: clipped,
    });
    totalChars += clipped.length;
    sectionIndex += 1;
  };

  for (const block of blocks) {
    if (chunks.length >= MAX_CHUNKS || totalChars >= MAX_TOTAL_CHARS) break;
    if (buffer.length + block.length + 1 <= 950) {
      buffer = buffer ? `${buffer}\n${block}` : block;
    } else {
      if (buffer) {
        pushChunk(buffer);
        buffer = '';
      }
      if (block.length > 1100) {
        for (let i = 0; i < block.length && chunks.length < MAX_CHUNKS; i += 1000) {
          pushChunk(block.slice(i, i + 1000));
        }
      } else {
        buffer = block;
      }
    }
  }

  if (buffer) {
    pushChunk(buffer);
  }
  return chunks;
}

export async function extractDocumentChunks(params: {
  text?: string;
  fileBase64?: string;
  mimeType?: string;
  fileName?: string;
}): Promise<{ extractedText: string; chunks: DocumentChunk[]; isBinaryMedia: boolean }> {
  const lowerName = (params.fileName || '').toLowerCase();
  const mime = (params.mimeType || '').toLowerCase();

  const isDocx =
    lowerName.endsWith('.docx') ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const isPptx =
    lowerName.endsWith('.pptx') ||
    mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

  if (params.fileBase64 && (isDocx || isPptx)) {
    const buffer = Buffer.from(params.fileBase64, 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_ARCHIVE_BYTES) {
      throw new Error('Uploaded Office document exceeds the 12 MB processing limit.');
    }

    const zip = await JSZip.loadAsync(buffer);
    const chunks: DocumentChunk[] = [];
    let totalChars = 0;

    if (isDocx) {
      const docFile = zip.file('word/document.xml');
      if (!docFile) {
        throw new Error('Invalid DOCX archive: word/document.xml was not found.');
      }
      const xml = await docFile.async('string');
      const paragraphs = stripXmlToParagraphs(xml, /<\/w:p>/g);
      const docChunks = chunkPlainText(paragraphs.join('\n\n'), 'Section');
      const combined = [params.text?.trim(), ...docChunks.map((c) => `[${c.label}] ${c.text}`)]
        .filter(Boolean)
        .join('\n\n')
        .slice(0, MAX_TOTAL_CHARS);
      return {
        extractedText: combined,
        chunks: docChunks,
        isBinaryMedia: false,
      };
    }

    if (isPptx) {
      const slideNames = Object.keys(zip.files)
        .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
        .sort((a, b) => {
          const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
          const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
          return na - nb;
        });

      if (slideNames.length === 0) {
        throw new Error('No slides found inside uploaded PPTX presentation.');
      }

      for (const slideName of slideNames) {
        if (chunks.length >= MAX_CHUNKS || totalChars >= MAX_TOTAL_CHARS) break;
        const slideNum = slideName.match(/slide(\d+)\.xml/i)?.[1] ?? String(chunks.length + 1);
        const xml = await zip.file(slideName)!.async('string');
        const lines = stripXmlToParagraphs(xml, /<\/a:p>/g);
        const slideText = lines.join(' ').trim();
        if (!slideText) continue;
        const clipped = slideText.slice(0, 1400);
        chunks.push({
          id: `slide-${slideNum}`,
          label: `Slide ${slideNum}`,
          text: clipped,
        });
        totalChars += clipped.length;
      }

      const combined = [params.text?.trim(), ...chunks.map((c) => `[${c.label}] ${c.text}`)]
        .filter(Boolean)
        .join('\n\n')
        .slice(0, MAX_TOTAL_CHARS);

      return {
        extractedText: combined,
        chunks,
        isBinaryMedia: false,
      };
    }
  }

  const trimmedText = (params.text || '').trim();
  const textChunks = trimmedText ? chunkPlainText(trimmedText, 'Section') : [];

  const isBinaryMedia = Boolean(
    params.fileBase64 &&
      params.mimeType &&
      !isDocx &&
      !isPptx &&
      (mime === 'application/pdf' || mime.startsWith('image/'))
  );

  return {
    extractedText: trimmedText.slice(0, MAX_TOTAL_CHARS),
    chunks: textChunks,
    isBinaryMedia,
  };
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

export function retrieveRelevantChunks(
  query: string,
  chunks: DocumentChunk[],
  topK = 5
): DocumentChunk[] {
  if (!chunks.length) return [];
  const cleanQuery = query.trim().toLowerCase();
  const qTokens = Array.from(new Set(tokenize(cleanQuery)));
  if (qTokens.length === 0) return chunks.slice(0, topK);

  const docCount = chunks.length;
  const df = new Map<string, number>();
  const tokenizedDocs = chunks.map((chunk) => {
    const tokens = tokenize(`${chunk.label} ${chunk.text}`);
    const unique = new Set(tokens);
    for (const tok of unique) {
      df.set(tok, (df.get(tok) || 0) + 1);
    }
    return tokens;
  });

  const scored = chunks.map((chunk, idx) => {
    const tokens = tokenizedDocs[idx];
    const tf = new Map<string, number>();
    for (const tok of tokens) {
      tf.set(tok, (tf.get(tok) || 0) + 1);
    }

    let score = 0;
    for (const q of qTokens) {
      const freq = tf.get(q) || 0;
      if (freq > 0) {
        const idf = Math.log(1 + docCount / (1 + (df.get(q) || 0)));
        score += (1 + Math.log(freq)) * idf;
      }
    }

    const lowerBody = chunk.text.toLowerCase();
    if (cleanQuery.length >= 5 && lowerBody.includes(cleanQuery)) {
      score += 4.5;
    }

    return { chunk, score, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  const top = scored.slice(0, Math.max(1, topK));
  if (top.every((t) => t.score === 0)) {
    return chunks.slice(0, topK);
  }
  return top.map((t) => t.chunk);
}
