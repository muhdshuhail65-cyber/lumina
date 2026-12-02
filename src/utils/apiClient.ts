let inMemoryBearerToken: string | null = null;

export function setAuthBearerToken(token: string | null) {
  inMemoryBearerToken = token;
}

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'LuminaFocus',
    ...extra,
  };
  if (inMemoryBearerToken) {
    headers.Authorization = `Bearer ${inMemoryBearerToken}`;
  }
  return headers;
}

export async function apiRequest<TResponse>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
  } = {}
): Promise<TResponse> {
  const method = options.method || 'GET';
  const hasBody = options.body !== undefined;
  const response = await fetch(url, {
    method,
    credentials: 'include',
    headers: buildHeaders(hasBody ? { 'Content-Type': 'application/json' } : undefined),
    body: hasBody ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      (data as { error?: string })?.error ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return data as TResponse;
}

export async function postJson<TRequest, TResponse>(
  url: string,
  payload: TRequest
): Promise<TResponse> {
  return apiRequest<TResponse>(url, { method: 'POST', body: payload });
}

export interface StreamMetaPayload {
  provider?: string;
  model?: string;
  citations?: Array<{ id: string; label: string }>;
  usageToday?: { usageDate: string; requestCount: number; estimatedTokens: number };
  dailyLimit?: number;
}

export async function streamAiResponse(
  url: string,
  payload: unknown,
  callbacks: {
    signal?: AbortSignal;
    onMeta?: (meta: StreamMetaPayload) => void;
    onChunk: (deltaText: string) => void;
    onDone?: () => void;
  }
): Promise<void> {
  const response = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    signal: callbacks.signal,
    headers: buildHeaders({
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    }),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errData = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errData.error || `AI stream request failed (${response.status})`);
  }

  if (!response.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let currentEvent = 'message';

  const processLine = (rawLine: string) => {
    const line = rawLine.replace(/\r$/, '');
    if (!line) {
      currentEvent = 'message';
      return;
    }
    if (line.startsWith('event:')) {
      currentEvent = line.slice(6).trim();
      return;
    }
    if (line.startsWith('data:')) {
      const dataStr = line.slice(5).trim();
      if (!dataStr) return;
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(dataStr) as Record<string, unknown>;
      } catch {
        return;
      }
      if (currentEvent === 'meta' && callbacks.onMeta) {
        callbacks.onMeta(parsed as StreamMetaPayload);
      } else if (currentEvent === 'chunk' && typeof parsed.text === 'string') {
        callbacks.onChunk(parsed.text);
      } else if (currentEvent === 'error') {
        throw new Error(
          typeof parsed.error === 'string' ? parsed.error : 'AI streaming error occurred.'
        );
      } else if (currentEvent === 'done' && callbacks.onDone) {
        callbacks.onDone();
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      processLine(line);
    }
  }
  if (buffer.trim()) {
    processLine(buffer);
  }
}

export function fileToBase64(file: File): Promise<{ base64: string; textPreview?: string }> {
  return new Promise((resolve, reject) => {
    const lower = file.name.toLowerCase();
    const isTextLike =
      file.type.startsWith('text/') ||
      lower.endsWith('.txt') ||
      lower.endsWith('.md') ||
      lower.endsWith('.csv');

    if (isTextLike) {
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result ?? '');
        const encoded = btoa(unescape(encodeURIComponent(text)));
        resolve({ base64: encoded, textPreview: text });
      };
      reader.onerror = () => reject(new Error('Failed to read text file.'));
      reader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      resolve({ base64 });
    };
    reader.onerror = () => reject(new Error('Failed to read uploaded file.'));
    reader.readAsDataURL(file);
  });
}

export async function prepareAvatarImage(file: File): Promise<string> {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please choose a PNG, JPEG, or WebP image file.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Selected image exceeds 5 MB. Please choose a smaller photo.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read selected image.'));
    reader.readAsDataURL(file);
  });

  // Resize/normalize into clean 512px square max JPEG for crisp display & strict <=1.5MB server limit
  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 512;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Unable to process selected image.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const output = canvas.toDataURL('image/jpeg', 0.88);
      if (output.length > 1_800_000) {
        reject(new Error('Processed image is still too large. Please try another photo.'));
        return;
      }
      resolve(output);
    };
    img.onerror = () => reject(new Error('Selected file could not be decoded as an image.'));
    img.src = rawDataUrl;
  });
}
