import type { Lang } from '../i18n';
import type { Order, OrderItem, Product } from '../types';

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

export function formatCount(
  value: number | undefined | null,
  lang: Lang
): string {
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

/** Bilingual product name fallback: picks active language first, then falls back */
export function getProductDisplayName(
  product: Pick<Product, 'name' | 'nameEn'> | Pick<OrderItem, 'name' | 'nameEn'>,
  lang: Lang
): string {
  const bn = (product.name || '').trim();
  const en = (product.nameEn || '').trim();
  if (lang === 'en') {
    return en || bn || '—';
  }
  return bn || en || '—';
}

export function isOrderItemDeal(item: OrderItem): boolean {
  return Boolean(
    item.isDeal ||
      item.dealType === 'unlock_item' ||
      item.deal?.enabled ||
      item.deal?.type === 'unlock_item'
  );
}

export interface OrderPricingBreakdown {
  itemsSubtotal: number;
  dealItemsTotal: number;
  hasDealItems: boolean;
  discount: number;
  deliveryFee: number;
  total: number;
}

/**
 * Computes consistent pricing breakdown across old and new order documents.
 * Gracefully falls back when new pricing fields are missing on legacy orders.
 */
export function getOrderPricingBreakdown(order: Order): OrderPricingBreakdown {
  const items = order.items || [];
  const dealItems = items.filter((item) => isOrderItemDeal(item));
  const hasExplicitDealFields =
    order.itemsSubtotal !== undefined ||
    order.regularSubtotal !== undefined ||
    order.dealItemsTotal !== undefined ||
    order.dealSubtotal !== undefined;

  let itemsSubtotal = 0;
  let dealItemsTotal = 0;

  if (hasExplicitDealFields) {
    itemsSubtotal = Number(order.itemsSubtotal ?? order.regularSubtotal ?? 0);
    dealItemsTotal = Number(
      order.dealItemsTotal ??
        order.dealSubtotal ??
        dealItems.reduce((sum, i) => {
          if (i.packStatus === 'out_of_stock') return sum;
          return sum + Number(i.price || 0) * Number(i.qty || 0);
        }, 0)
    );
  } else if (items.length > 0) {
    const regularSum = items.reduce((sum, i) => {
      if (i.packStatus === 'out_of_stock' || isOrderItemDeal(i)) return sum;
      return sum + Number(i.price || 0) * Number(i.qty || 0);
    }, 0);
    const dealSum = dealItems.reduce((sum, i) => {
      if (i.packStatus === 'out_of_stock') return sum;
      return sum + Number(i.price || 0) * Number(i.qty || 0);
    }, 0);

    if (dealItems.length > 0) {
      itemsSubtotal = regularSum;
      dealItemsTotal = dealSum;
    } else {
      itemsSubtotal = Number(order.subtotal ?? regularSum);
      dealItemsTotal = 0;
    }
  } else {
    itemsSubtotal = Number(order.subtotal ?? order.totalAmount ?? order.total ?? 0);
    dealItemsTotal = 0;
  }

  const discount = Number(order.discount ?? 0);
  const deliveryFee = Number(order.deliveryFee ?? order.deliveryCharge ?? 0);
  const total = Number(
    order.totalAmount ??
      order.total ??
      Math.max(0, itemsSubtotal + dealItemsTotal - discount + deliveryFee)
  );

  return {
    itemsSubtotal,
    dealItemsTotal,
    hasDealItems: dealItems.length > 0 || dealItemsTotal > 0,
    discount,
    deliveryFee,
    total,
  };
}
