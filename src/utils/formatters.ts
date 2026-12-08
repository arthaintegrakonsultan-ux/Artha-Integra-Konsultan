export function formatIDR(amount: number, showZero = true): string {
  if (!showZero && Math.abs(amount) < 0.01) return '-';
  const rounded = Math.round(amount);
  const absFormatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));

  if (rounded < 0) {
    return `(Rp ${absFormatted})`;
  }
  return `Rp ${absFormatted}`;
}

export function formatNumber(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `(${absFormatted})` : absFormatted;
}

export function formatCompactIDR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
  }
  return formatIDR(amount);
}

export function formatDateID(dateStr: string): string {
  if (!dateStr) return '-';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function parseFlexibleNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val !== 'string') return 0;
  let cleaned = val.trim();
  if (!cleaned) return 0;
  const isParenNegative = cleaned.startsWith('(') && cleaned.endsWith(')');
  cleaned = cleaned.replace(/[RpIDR\s()]/gi, '');

  // Handle Indonesian format 1.250.000,50 vs US format 1,250,000.50
  const dotCount = (cleaned.match(/\./g) || []).length;
  const commaCount = (cleaned.match(/,/g) || []).length;

  if (dotCount > 1 && commaCount <= 1) {
    // 1.250.000 or 1.250.000,50
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (commaCount > 1 && dotCount <= 1) {
    // 1,250,000 or 1,250,000.50
    cleaned = cleaned.replace(/,/g, '');
  } else if (dotCount === 1 && commaCount === 1) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (commaCount === 1 && dotCount === 0) {
    const parts = cleaned.split(',');
    if (parts[1] && parts[1].length === 3) {
      cleaned = cleaned.replace(',', '');
    } else {
      cleaned = cleaned.replace(',', '.');
    }
  } else if (dotCount === 1 && commaCount === 0) {
    const parts = cleaned.split('.');
    if (parts[1] && parts[1].length === 3) {
      cleaned = cleaned.replace('.', '');
    }
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) return 0;
  return isParenNegative ? -Math.abs(num) : num;
}

export function parseFlexibleDate(val: unknown, fallback = '2026-01-15'): string {
  if (typeof val === 'number' && val > 20000 && val < 80000) {
    // Excel serial date
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    return d.toISOString().slice(0, 10);
  }
  if (typeof val !== 'string') return fallback;
  const s = val.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    let [, d, m, y] = dmy;
    if (Number(m) > 12 && Number(d) <= 12) {
      [d, m] = [m, d];
    }
    const candidate = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    const check = new Date(`${candidate}T00:00:00`);
    if (!Number.isNaN(check.getTime())) return candidate;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return fallback;
}

export function getDefaultTxDate(fiscalYear?: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const fy = (fiscalYear || '').trim();
  if (!fy || today.startsWith(fy)) return today;
  return `${fy}-01-15`;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const BUSINESS_TYPE_LABELS: Record<'jasa' | 'dagang' | 'manufaktur', string> = {
  jasa: 'Perusahaan Jasa',
  dagang: 'Perusahaan Dagang',
  manufaktur: 'Perusahaan Manufaktur',
};
