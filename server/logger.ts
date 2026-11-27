// KR-14: Yapilandirilmis tek satir, zaman damgali ve gizli veri sizdirmayan loglama katmani

export type LogLevel = 'INFO' | 'WARN' | 'ERROR';

function formatTimestamp(date: Date): string {
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  const y = date.getUTCFullYear();
  const m = pad(date.getUTCMonth() + 1);
  const d = pad(date.getUTCDate());
  const hh = pad(date.getUTCHours());
  const mm = pad(date.getUTCMinutes());
  const ss = pad(date.getUTCSeconds());
  const ms = pad(date.getUTCMilliseconds(), 3);
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}.${ms}`;
}

function sanitizeValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val).replace(/[\r\n]+/g, ' ').trim();
  return str.includes(' ') ? `"${str.replace(/"/g, "'")}"` : str;
}

const SENSITIVE_KEYS = new Set([
  'apikey',
  'api_key',
  'gemini_api_key',
  'password',
  'admin_password',
  'cookie',
  'set-cookie',
  'authorization',
  'x-goog-api-key',
  'token',
  'secret',
]);

export function logEvent(
  level: LogLevel,
  event: string,
  fields: Record<string, string | number | boolean | undefined | null> = {},
): void {
  const ts = formatTimestamp(new Date());
  const parts: string[] = [`${ts}`, `[${level}]`, `Event=${sanitizeValue(event)}`];

  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      parts.push(`${key}=[REDACTED]`);
    } else {
      parts.push(`${key}=${sanitizeValue(value)}`);
    }
  }

  const line = parts.join(' ');
  if (level === 'ERROR') {
    console.error(line);
  } else if (level === 'WARN') {
    console.warn(line);
  } else {
    console.log(line);
  }
}
