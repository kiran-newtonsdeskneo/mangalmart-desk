import { useState } from 'react';
import { Download, Receipt, Share2, Sparkles, X } from 'lucide-react';
import { useBackButton } from '../../hooks/useBackButton';
import { getPaymentLabel, getStatusLabel, useLang } from '../../i18n';
import type { Order, StoreSettings } from '../../types';
import {
  formatCount,
  formatDateTime,
  formatDigits,
  formatINR,
  formatOrderId,
  formatPhone,
  getOrderPricingBreakdown,
  getProductDisplayName,
  isOrderItemDeal,
} from '../../utils/format';

interface OrderInvoiceModalProps {
  order: Order;
  storeSettings: StoreSettings;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export default function OrderInvoiceModal({
  order,
  storeSettings,
  onClose,
  onNotify,
}: OrderInvoiceModalProps) {
  const { lang, t } = useLang();
  const [busyAction, setBusyAction] = useState<'download' | 'share' | null>(null);

  useBackButton(true, onClose, `invoice-${order.id}`);

  const breakdown = getOrderPricingBreakdown(order);
  const orderIdText = formatOrderId(order.orderId, order.id);
  const dateText = formatDateTime(order.createdAt, lang);
  const isPickup = order.fulfillmentType === 'Store Pickup';
  const pickupSlot =
    order.pickupSlot ||
    order.pickupTime ||
    order.deliverySlot ||
    order.timeSlot ||
    '';

  const storeTitle = storeSettings.storeName?.trim() || t('brandName');
  const storeAddress = storeSettings.storeAddress?.trim() || '';

  const fulfillmentValue = isPickup
    ? pickupSlot
      ? `${t('pickupAtStore')} (${formatDigits(pickupSlot, lang)})`
      : t('pickupAtStore')
    : [order.area, order.address].filter(Boolean).join(', ') || t('homeDelivery');

  const paymentValue = getPaymentLabel(order.paymentMethod, t);

  const buildShareText = (): string => {
    const lines: string[] = [
      `${storeTitle} — ${t('invoiceTitle')}`,
      `${t('invoiceOrderLabel')}: ${orderIdText}`,
      `${t('invoiceDateLabel')}: ${dateText}`,
      `${t('invoiceCustomerLabel')}: ${order.customerName}${
        order.phone ? ` (${formatPhone(order.phone, lang)})` : ''
      }`,
      `${t('invoiceFulfillmentLabel')}: ${
        isPickup ? t('storePickup') : t('homeDelivery')
      } — ${fulfillmentValue}`,
      `${t('invoicePaymentLabel')}: ${paymentValue}`,
      '--------------------------------',
    ];

    for (const item of order.items || []) {
      const isOos = item.packStatus === 'out_of_stock';
      const isDeal = isOrderItemDeal(item);
      const unitText = item.variant || item.unit || '';
      const lineTotal = Number(item.price || 0) * Number(item.qty || 0);
      const amountLabel = isOos
        ? t('outOfStockBadge')
        : isDeal && lineTotal === 0
          ? t('freeLabel')
          : formatINR(lineTotal, lang);

      lines.push(
        `• ${getProductDisplayName(item, lang)}${unitText ? ` (${unitText})` : ''}${
          isDeal ? ` [${t('dealTag')}]` : ''
        } × ${formatCount(item.qty, lang)} = ${amountLabel}`
      );
    }

    lines.push('--------------------------------');
    lines.push(
      `${t('itemsSubtotalLabel')}: ${formatINR(breakdown.itemsSubtotal, lang)}`
    );
    lines.push(
      `${t('dealItemsLabel')}: ${formatINR(breakdown.dealItemsTotal, lang)}`
    );
    lines.push(
      `${t('discountLabel')}: ${
        breakdown.discount > 0
          ? `-${formatINR(breakdown.discount, lang)}`
          : formatINR(0, lang)
      }`
    );
    lines.push(
      `${t('deliveryFeeLabel')}: ${
        breakdown.deliveryFee === 0
          ? t('freeLabel')
          : formatINR(breakdown.deliveryFee, lang)
      }`
    );
    lines.push(`${t('totalLabel')}: ${formatINR(breakdown.total, lang)}`);

    return lines.join('\n');
  };

  const renderReceiptPngBlob = async (): Promise<Blob | null> => {
    if (typeof document === 'undefined') return null;

    try {
      if ('fonts' in document && document.fonts?.ready) {
        await document.fonts.ready;
      }
    } catch {
      // ignore font loading timeout
    }

    const width = 760;
    const padX = 40;
    const fontFamily = '"Noto Sans Bengali", "Hind Siliguri", sans-serif';
    const items = order.items || [];

    const rowHeight = 42;
    const headerHeight = storeAddress ? 175 : 148;
    const metaHeight = 148;
    const tableHeaderHeight = 42;
    const itemsHeight = Math.max(1, items.length) * rowHeight + 20;
    const breakdownHeight = 190;
    const footerHeight = 64;
    const totalHeight =
      headerHeight +
      metaHeight +
      tableHeaderHeight +
      itemsHeight +
      breakdownHeight +
      footerHeight;

    const canvas = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * dpr;
    canvas.height = totalHeight * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, totalHeight);

    // Top brand header bar
    ctx.fillStyle = '#0078ad';
    ctx.fillRect(0, 0, width, 112);

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 28px ${fontFamily}`;
    ctx.fillText(storeTitle, padX, 52);

    ctx.font = `600 17px ${fontFamily}`;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(t('invoiceTitle'), padX, 86);

    ctx.textAlign = 'right';
    ctx.font = `700 22px ${fontFamily}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(orderIdText, width - padX, 54);
    ctx.font = `500 15px ${fontFamily}`;
    ctx.fillText(getStatusLabel(order.status, t), width - padX, 84);
    ctx.textAlign = 'left';

    let y = 142;
    if (storeAddress) {
      ctx.fillStyle = '#475569';
      ctx.font = `500 15px ${fontFamily}`;
      ctx.fillText(storeAddress.slice(0, 74), padX, y);
      y += 28;
    }

    // Metadata block
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.fillRect(padX, y, width - padX * 2, 128);
    ctx.strokeRect(padX, y, width - padX * 2, 128);

    ctx.fillStyle = '#0f172a';
    ctx.font = `600 16px ${fontFamily}`;
    ctx.fillText(
      `${t('invoiceCustomerLabel')}: ${order.customerName}${
        order.phone ? ` · ${formatPhone(order.phone, lang)}` : ''
      }`,
      padX + 16,
      y + 32
    );

    ctx.fillStyle = '#475569';
    ctx.font = `500 15px ${fontFamily}`;
    ctx.fillText(`${t('invoiceDateLabel')}: ${dateText}`, padX + 16, y + 60);
    ctx.fillText(
      `${t('invoiceFulfillmentLabel')}: ${fulfillmentValue.slice(0, 58)}`,
      padX + 16,
      y + 86
    );
    ctx.fillText(
      `${t('invoicePaymentLabel')}: ${paymentValue}`,
      padX + 16,
      y + 112
    );

    y += 154;

    // Table header
    ctx.fillStyle = '#0c5273';
    ctx.fillRect(padX, y, width - padX * 2, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 15px ${fontFamily}`;
    ctx.fillText(t('invoiceItemCol'), padX + 12, y + 24);
    ctx.textAlign = 'center';
    ctx.fillText(t('invoiceQtyCol'), width - padX - 150, y + 24);
    ctx.textAlign = 'right';
    ctx.fillText(t('invoiceAmountCol'), width - padX - 12, y + 24);
    ctx.textAlign = 'left';

    y += 56;

    // Items
    for (const item of items) {
      const isOos = item.packStatus === 'out_of_stock';
      const isDeal = isOrderItemDeal(item);
      const unitText = item.variant || item.unit || '';
      const rawName = `${getProductDisplayName(item, lang)}${
        unitText ? ` (${unitText})` : ''
      }${isDeal ? ` [${t('dealTag')}]` : ''}`;
      const displayName =
        rawName.length > 42 ? `${rawName.slice(0, 40)}…` : rawName;

      const lineTotal = Number(item.price || 0) * Number(item.qty || 0);
      const amtStr = isOos
        ? t('outOfStockBadge')
        : isDeal && lineTotal === 0
          ? t('freeLabel')
          : formatINR(lineTotal, lang);

      ctx.fillStyle = isOos ? '#94a3b8' : isDeal ? '#6d28d9' : '#0f172a';
      ctx.font = `600 16px ${fontFamily}`;
      ctx.fillText(displayName, padX + 12, y);

      ctx.textAlign = 'center';
      ctx.fillStyle = isOos ? '#94a3b8' : '#334155';
      ctx.fillText(`× ${formatCount(item.qty, lang)}`, width - padX - 150, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = isOos ? '#dc2626' : '#0f172a';
      ctx.fillText(amtStr, width - padX - 12, y);
      ctx.textAlign = 'left';

      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, y + 14);
      ctx.lineTo(width - padX, y + 14);
      ctx.stroke();

      y += rowHeight;
    }

    y += 12;

    // Breakdown box
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.fillRect(padX, y, width - padX * 2, 166);
    ctx.strokeRect(padX, y, width - padX * 2, 166);

    const drawBreakdownRow = (
      label: string,
      value: string,
      rowY: number,
      color = '#334155',
      bold = false
    ) => {
      ctx.font = `${bold ? '700 19px' : '500 16px'} ${fontFamily}`;
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.fillText(label, padX + 16, rowY);
      ctx.textAlign = 'right';
      ctx.fillText(value, width - padX - 16, rowY);
      ctx.textAlign = 'left';
    };

    drawBreakdownRow(
      t('itemsSubtotalLabel'),
      formatINR(breakdown.itemsSubtotal, lang),
      y + 30
    );
    drawBreakdownRow(
      t('dealItemsLabel'),
      formatINR(breakdown.dealItemsTotal, lang),
      y + 58,
      '#6d28d9'
    );
    drawBreakdownRow(
      `${t('discountLabel')}${order.couponCode ? ` (${order.couponCode})` : ''}`,
      breakdown.discount > 0
        ? `-${formatINR(breakdown.discount, lang)}`
        : formatINR(0, lang),
      y + 86,
      '#15803d'
    );
    drawBreakdownRow(
      t('deliveryFeeLabel'),
      breakdown.deliveryFee === 0
        ? t('freeLabel')
        : formatINR(breakdown.deliveryFee, lang),
      y + 114
    );

    ctx.strokeStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(padX + 14, y + 128);
    ctx.lineTo(width - padX - 14, y + 128);
    ctx.stroke();

    drawBreakdownRow(
      t('totalLabel'),
      formatINR(breakdown.total, lang),
      y + 154,
      '#0c5273',
      true
    );

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const triggerBlobDownload = (blob: Blob) => {
    const cleanId = orderIdText.replace(/[^a-zA-Z0-9_-]/g, '');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MangalMart-${cleanId || order.id}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleDownloadPng = async () => {
    setBusyAction('download');
    try {
      const blob = await renderReceiptPngBlob();
      if (!blob) {
        onNotify(t('actionError'));
        return;
      }
      triggerBlobDownload(blob);
      onNotify(t('savedSuccess'));
    } catch {
      onNotify(t('actionError'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async () => {
    setBusyAction('share');
    try {
      const text = buildShareText();
      const blob = await renderReceiptPngBlob();
      const cleanId = orderIdText.replace(/[^a-zA-Z0-9_-]/g, '');
      const file = blob
        ? new File([blob], `MangalMart-${cleanId || order.id}.png`, {
            type: 'image/png',
          })
        : null;

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          if (
            file &&
            typeof navigator.canShare === 'function' &&
            navigator.canShare({ files: [file] })
          ) {
            await navigator.share({
              title: `${storeTitle} ${orderIdText}`,
              text,
              files: [file],
            });
            onNotify(t('receiptSharedMsg'));
            return;
          }
          await navigator.share({
            title: `${storeTitle} ${orderIdText}`,
            text,
          });
          onNotify(t('receiptSharedMsg'));
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            return;
          }
        }
      }

      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // ignore clipboard permission fallback
        }
      }
      if (blob) {
        triggerBlobDownload(blob);
      }
      onNotify(t('receiptCopiedFallback'));
    } catch {
      onNotify(t('actionError'));
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-900/55 md:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92dvh] w-full md:max-w-lg flex-col rounded-t-2xl md:rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 bg-[#0c5273] px-4 py-3 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Receipt className="h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm md:text-base font-bold truncate">
                {t('invoiceTitle')}
              </h2>
              <p className="text-xs text-white/85 truncate tabular-nums">
                {orderIdText} · {getStatusLabel(order.status, t)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:h-9 md:w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white active:bg-white/25 md:hover:bg-white/25"
            aria-label={t('close')}
          >
            <X className="h-5 w-5 md:h-4 md:w-4" />
          </button>
        </div>

        {/* Scrollable Invoice Card */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 md:p-4 space-y-3">
          {/* Store Banner */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
            <p className="text-sm font-bold text-slate-900">{storeTitle}</p>
            {storeAddress && (
              <p className="text-xs text-[#475569] leading-snug">
                {storeAddress}
              </p>
            )}
            <div className="pt-2 mt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
              <div>
                <span className="text-[#475569]">{t('invoiceOrderLabel')}: </span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {orderIdText}
                </span>
              </div>
              <div>
                <span className="text-[#475569]">{t('invoiceDateLabel')}: </span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {dateText}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-[#475569]">
                  {t('invoiceCustomerLabel')}:{' '}
                </span>
                <span className="font-semibold text-slate-900">
                  {order.customerName}
                </span>
                {order.phone && (
                  <span className="text-[#475569] tabular-nums">
                    {' '}
                    · {formatPhone(order.phone, lang)}
                  </span>
                )}
              </div>
              <div className="sm:col-span-2">
                <span className="text-[#475569]">
                  {t('invoiceFulfillmentLabel')}:{' '}
                </span>
                <span className="font-medium text-slate-800">
                  {isPickup ? t('storePickup') : t('homeDelivery')} —{' '}
                  {fulfillmentValue}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-[#475569]">
                  {t('invoicePaymentLabel')}:{' '}
                </span>
                <span className="font-semibold text-slate-800">
                  {paymentValue}
                </span>
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="grid grid-cols-12 bg-slate-100 px-3 py-2 text-[11px] font-bold text-[#475569]">
              <span className="col-span-7">{t('invoiceItemCol')}</span>
              <span className="col-span-2 text-center">{t('invoiceQtyCol')}</span>
              <span className="col-span-3 text-right">
                {t('invoiceAmountCol')}
              </span>
            </div>
            <div className="divide-y divide-slate-100 bg-white">
              {(order.items || []).map((item, idx) => {
                const isOos = item.packStatus === 'out_of_stock';
                const isDeal = isOrderItemDeal(item);
                const unitText = item.variant || item.unit || '';
                const lineTotal =
                  Number(item.price || 0) * Number(item.qty || 0);

                return (
                  <div
                    key={`${item.id}-${idx}`}
                    className="grid grid-cols-12 items-center gap-1 px-3 py-2 text-xs"
                  >
                    <div className="col-span-7 min-w-0">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={
                            isOos
                              ? 'line-through text-slate-400'
                              : 'font-semibold text-slate-900'
                          }
                        >
                          {getProductDisplayName(item, lang)}
                        </span>
                        {isDeal && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-violet-100 border border-violet-200 px-1.5 py-0.5 text-[10px] font-bold text-violet-700">
                            <Sparkles className="h-2.5 w-2.5" />
                            <span>{t('dealTag')}</span>
                          </span>
                        )}
                      </div>
                      {unitText && (
                        <p className="text-[11px] text-[#475569]">{unitText}</p>
                      )}
                      {isOos && (
                        <p className="text-[11px] font-semibold text-[#dc2626]">
                          {t('outOfStockBadge')}
                        </p>
                      )}
                    </div>
                    <div className="col-span-2 text-center font-medium text-slate-700 tabular-nums">
                      × {formatCount(item.qty, lang)}
                    </div>
                    <div
                      className={`col-span-3 text-right font-semibold tabular-nums ${
                        isOos ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {isDeal && lineTotal === 0
                        ? t('freeLabel')
                        : formatINR(lineTotal, lang)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5-Line Pricing Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-xs tabular-nums">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#475569] pb-1">
              {t('pricingBreakdownTitle')}
            </p>
            <div className="flex justify-between text-slate-700">
              <span>{t('itemsSubtotalLabel')}</span>
              <span className="font-semibold text-slate-900">
                {formatINR(breakdown.itemsSubtotal, lang)}
              </span>
            </div>
            <div className="flex justify-between text-violet-700">
              <span>{t('dealItemsLabel')}</span>
              <span className="font-semibold">
                {formatINR(breakdown.dealItemsTotal, lang)}
              </span>
            </div>
            <div className="flex justify-between text-[#15803d]">
              <span>
                {t('discountLabel')}
                {order.couponCode ? ` (${order.couponCode})` : ''}
              </span>
              <span className="font-semibold">
                {breakdown.discount > 0
                  ? `-${formatINR(breakdown.discount, lang)}`
                  : formatINR(0, lang)}
              </span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>{t('deliveryFeeLabel')}</span>
              <span className="font-semibold text-slate-900">
                {breakdown.deliveryFee === 0
                  ? t('freeLabel')
                  : formatINR(breakdown.deliveryFee, lang)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#0c5273]">
              <span>{t('totalLabel')}</span>
              <span>{formatINR(breakdown.total, lang)}</span>
            </div>
          </div>
        </div>

        {/* Sticky Footer with PNG Download + Web Share */}
        <div className="shrink-0 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-3.5 md:px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleDownloadPng()}
            className="inline-flex min-h-[44px] md:min-h-0 md:h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 active:bg-slate-50 md:hover:bg-slate-50 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            <span>{t('downloadReceiptPng')}</span>
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleShare()}
            className="inline-flex min-h-[44px] md:min-h-0 md:h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg bg-[#0078ad] px-4 text-xs font-bold text-white active:bg-[#0c5273] md:hover:bg-[#0c5273] disabled:opacity-60"
          >
            <Share2 className="h-4 w-4" />
            <span>{t('shareReceiptBtn')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
