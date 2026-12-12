import type { Lang } from '../i18n';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
] as const;

const EN_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

export function toLatinDigits(value: string | number): string {
  return String(value).replace(/[০-৯]/g, (d) =>
    String(BN_DIGITS.indexOf(d as (typeof BN_DIGITS)[number]))
  );
}

export function formatDigits(value: string | number, lang: Lang): string {
  return lang === 'bn' ? toBengaliDigits(value) : toLatinDigits(value);
}

export function formatCount(value: number | undefined | null, lang: Lang): string {
  const num = Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0;
  return formatDigits(num, lang);
}

export function formatPhone(phone: string | undefined, lang: Lang): string {
  if (!phone) return '';
  return formatDigits(phone, lang);
}

export function getRawTel(phone: string | undefined): string {
  if (!phone) return '';
  return toLatinDigits(phone).replace(/[^+\d]/g, '');
}

export function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'object' && value !== null) {
    const maybeTs = value as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === 'function') {
      const d = maybeTs.toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof maybeTs.seconds === 'number') {
      const d = new Date(maybeTs.seconds * 1000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  if (typeof value === 'number' || typeof value === 'string') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export function getTimestampMs(value: unknown): number {
  const d = toDate(value);
  return d ? d.getTime() : 0;
}

function getBengaliDayPeriod(hour24: number): string {
  if (hour24 >= 4 && hour24 < 12) return 'সকাল';
  if (hour24 >= 12 && hour24 < 16) return 'দুপুর';
  if (hour24 >= 16 && hour24 < 18) return 'বিকেল';
  if (hour24 >= 18 && hour24 < 20) return 'সন্ধ্যা';
  return 'রাত';
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Deterministic date + time formatting with full year.
 * Bengali example: "১২ ডিসেম্বর ২০২৬, সকাল ০৬:৪৪"
 * English example: "12 Dec 2026, 06:44 AM"
 */
export function formatDateTime(value: unknown, lang: Lang): string {
  const d = toDate(value);
  if (!d) return '—';

  const day = d.getDate();
  const monthIdx = d.getMonth();
  const year = d.getFullYear();
  const hour24 = d.getHours();
  const minute = d.getMinutes();
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  if (lang === 'bn') {
    const datePart = `${toBengaliDigits(day)} ${BN_MONTHS[monthIdx]} ${toBengaliDigits(year)}`;
    const period = getBengaliDayPeriod(hour24);
    const timePart = `${period} ${toBengaliDigits(pad2(hour12))}:${toBengaliDigits(pad2(minute))}`;
    return `${datePart}, ${timePart}`;
  }

  const ampm = hour24 >= 12 ? 'PM' : 'AM';
  const datePart = `${day} ${EN_MONTHS[monthIdx]} ${year}`;
  const timePart = `${pad2(hour12)}:${pad2(minute)} ${ampm}`;
  return `${datePart}, ${timePart}`;
}

export function isToday(value: unknown): boolean {
  const d = toDate(value);
  if (!d) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export function formatINR(
  amount: number | undefined | null,
  lang: Lang = 'en'
): string {
  const num = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
  const formatted = num.toLocaleString('en-IN');
  return `₹${formatDigits(formatted, lang)}`;
}

/** Always keeps Order IDs (#MM-xxxxx) in Latin characters in both languages */
export function formatOrderId(orderId: string | undefined, docId: string): string {
  if (orderId) {
    const clean = toLatinDigits(orderId).trim();
    return clean.startsWith('#') ? clean : `#${clean}`;
  }
  return `#MM-${docId.slice(0, 6).toUpperCase()}`;
}
