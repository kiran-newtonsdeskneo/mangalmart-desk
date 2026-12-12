import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  Barcode,
  Check,
  CheckCircle2,
  RotateCcw,
  Save,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { db } from '../../firebase';
import { useBackButton } from '../../hooks/useBackButton';
import { useLang } from '../../i18n';
import type { Order, OrderItem, StoreSettings } from '../../types';
import {
  formatCount,
  formatINR,
  formatOrderId,
  getProductDisplayName,
  isOrderItemDeal,
} from '../../utils/format';
import { playScanErrorBeep, playScanSuccessBeep } from '../../utils/sound';
import BarcodeScanner from '../BarcodeScanner';

interface OrderPackingModalProps {
  order: Order;
  storeSettings: StoreSettings;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export default function OrderPackingModal({
  order,
  storeSettings,
  onClose,
  onSaved,
}: OrderPackingModalProps) {
  const { lang, t } = useLang();

  useBackButton(true, onClose, `packing-${order.id}`);

  const [items, setItems] = useState<OrderItem[]>(() =>
    (order.items || []).map((item) => ({
      ...item,
      packStatus: item.packStatus || 'pending',
    }))
  );
  const [manualBarcode, setManualBarcode] = useState('');
  const [scanFeedback, setScanFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleBarcodeMatch = (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;

    const matchIndex = items.findIndex(
      (item) =>
        item.barcode &&
        item.barcode.trim().toLowerCase() === code.toLowerCase()
    );

    if (matchIndex === -1) {
      playScanErrorBeep();
      setScanFeedback({
        type: 'error',
        message: `${t('barcodeNotFound')} (${code})`,
      });
      return;
    }

    const matchedItem = items[matchIndex];
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === matchIndex ? { ...item, packStatus: 'verified' } : item
      )
    );
    playScanSuccessBeep();
    setScanFeedback({
      type: 'success',
      message: `${t('barcodeMatched')} ${getProductDisplayName(matchedItem, lang)}`,
    });
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualBarcode.trim()) return;
    handleBarcodeMatch(manualBarcode);
    setManualBarcode('');
  };

  const toggleVerify = (idx: number) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const nextStatus = item.packStatus === 'verified' ? 'pending' : 'verified';
        if (nextStatus === 'verified') {
          playScanSuccessBeep();
        }
        return { ...item, packStatus: nextStatus };
      })
    );
  };

  const toggleOutOfStock = (idx: number) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        return {
          ...item,
          packStatus: item.packStatus === 'out_of_stock' ? 'pending' : 'out_of_stock',
        };
      })
    );
  };

  const billSummary = useMemo(() => {
    let itemsSubtotal = 0;
    let dealItemsTotal = 0;
    let hasDealItems = false;

    for (const item of items) {
      const isDeal = isOrderItemDeal(item);
      if (isDeal) hasDealItems = true;
      if (item.packStatus === 'out_of_stock') continue;
      const lineTotal = Number(item.price || 0) * Number(item.qty || 0);
      if (isDeal) {
        dealItemsTotal += lineTotal;
      } else {
        itemsSubtotal += lineTotal;
      }
    }

    const newSubtotal = itemsSubtotal + dealItemsTotal;
    const freeMin = Number(
      storeSettings.freeDeliveryMin ?? storeSettings.freeDeliveryMinOrder ?? 0
    );
    const stdCharge = Number(
      storeSettings.deliveryFee ?? storeSettings.deliveryCharge ?? 0
    );

    // Free delivery threshold qualifies on regular items only (deal items excluded)
    const newDeliveryCharge =
      order.fulfillmentType === 'Store Pickup' ||
      newSubtotal === 0 ||
      itemsSubtotal >= freeMin
        ? 0
        : stdCharge;

    const originalDiscount = Number(order.discount || 0);
    const adjustedDiscount = Math.min(originalDiscount, newSubtotal);
    const newTotalAmount = Math.max(
      0,
      newSubtotal + newDeliveryCharge - adjustedDiscount
    );

    const verifiedCount = items.filter((i) => i.packStatus === 'verified').length;
    const oosCount = items.filter((i) => i.packStatus === 'out_of_stock').length;
    const oldTotal = Number(order.totalAmount ?? order.total ?? 0);

    return {
      itemsSubtotal,
      dealItemsTotal,
      hasDealItems,
      newSubtotal,
      newDeliveryCharge,
      adjustedDiscount,
      newTotalAmount,
      oldTotal,
      verifiedCount,
      oosCount,
      billChanged: Math.round(newTotalAmount) !== Math.round(oldTotal),
    };
  }, [items, order, storeSettings]);

  const handleSavePacking = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const nextStatus = order.status === 'Pending' ? 'Packing' : order.status;

      await updateDoc(doc(db, 'orders', order.id), {
        items,
        itemsSubtotal: billSummary.itemsSubtotal,
        regularSubtotal: billSummary.itemsSubtotal,
        dealItemsTotal: billSummary.dealItemsTotal,
        dealSubtotal: billSummary.dealItemsTotal,
        subtotal: billSummary.newSubtotal,
        deliveryFee: billSummary.newDeliveryCharge,
        deliveryCharge: billSummary.newDeliveryCharge,
        discount: billSummary.adjustedDiscount,
        totalAmount: billSummary.newTotalAmount,
        total: billSummary.newTotalAmount,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      const oosProductIds = Array.from(
        new Set(
          items
            .filter((item) => item.packStatus === 'out_of_stock' && item.id)
            .map((item) => item.id)
        )
      );

      if (oosProductIds.length > 0) {
        await Promise.allSettled(
          oosProductIds.map((productId) =>
            updateDoc(doc(db, 'products', productId), {
              stock: 0,
              updatedAt: serverTimestamp(),
            })
          )
        );
      }

      onSaved(t('savedSuccess'));
      onClose();
    } catch {
      setSaveError(t('actionError'));
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-900/55 md:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92dvh] w-full md:max-w-2xl flex-col rounded-t-2xl md:rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        {/* Sticky Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 px-3.5 md:px-4 py-3 bg-[#0078ad] text-white">
          <div className="min-w-0">
            <h2 className="text-sm md:text-base font-bold truncate">
              {t('packingTitle')}
            </h2>
            <p className="text-xs text-white/90 truncate tabular-nums">
              {formatOrderId(order.orderId, order.id)} · {order.customerName} ·{' '}
              {formatCount(billSummary.verifiedCount, lang)}/
              {formatCount(items.length, lang)} {t('packedProgress')}
            </p>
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

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 md:p-4 space-y-3">
          {/* Scanner + Manual Input */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <BarcodeScanner onScan={handleBarcodeMatch} compact />
              <form
                onSubmit={handleManualSubmit}
                className="flex flex-1 items-center gap-1.5"
              >
                <div className="relative flex-1">
                  <Barcode className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={manualBarcode}
                    onChange={(e) => setManualBarcode(e.target.value)}
                    placeholder={t('manualBarcodePlaceholder')}
                    className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0078ad] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] md:min-h-0 md:h-9 rounded-lg bg-[#0c5273] px-3.5 text-xs font-semibold text-white active:bg-[#0078ad] md:hover:bg-[#0078ad] whitespace-nowrap shrink-0"
                >
                  {t('scanBarcodeBtn')}
                </button>
              </form>
            </div>

            {scanFeedback && (
              <div
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                  scanFeedback.type === 'success'
                    ? 'bg-emerald-50 text-[#15803d] border border-emerald-200'
                    : 'bg-red-50 text-[#dc2626] border border-red-200'
                }`}
              >
                {scanFeedback.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                )}
                <span>{scanFeedback.message}</span>
              </div>
            )}
          </div>

          {/* Item Checklist */}
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white overflow-hidden">
            {items.map((item, idx) => {
              const isVerified = item.packStatus === 'verified';
              const isOos = item.packStatus === 'out_of_stock';
              const isDeal = isOrderItemDeal(item);
              const lineTotal = Number(item.price || 0) * Number(item.qty || 0);
              const unitText = item.variant || item.unit || '';

              return (
                <div
                  key={`${item.id}-${idx}`}
                  className={`p-3 transition-colors ${
                    isVerified
                      ? 'bg-emerald-50/70'
                      : isOos
                        ? 'bg-red-50/60'
                        : 'bg-white'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                        <p
                          className={`text-sm font-bold ${
                            isOos
                              ? 'line-through text-slate-400'
                              : 'text-slate-900'
                          }`}
                        >
                          {getProductDisplayName(item, lang)}
                        </p>
                        {isDeal && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-violet-100 border border-violet-200 px-1.5 py-0.5 text-[10px] font-bold text-violet-700">
                            <Sparkles className="h-2.5 w-2.5" />
                            <span>{t('dealTag')}</span>
                          </span>
                        )}
                        {isVerified && (
                          <span className="text-xs font-bold text-[#15803d]">
                            {t('verifiedBadge')}
                          </span>
                        )}
                        {isOos && (
                          <span className="text-xs font-bold text-[#dc2626]">
                            {t('outOfStockBadge')}
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[#475569] tabular-nums">
                        {unitText && <span>{unitText}</span>}
                        <span>× {formatCount(item.qty, lang)}</span>
                        <span>·</span>
                        <span className="font-semibold text-slate-800">
                          {isDeal && lineTotal === 0
                            ? t('freeLabel')
                            : formatINR(lineTotal, lang)}
                        </span>
                        {item.barcode ? (
                          <>
                            <span>·</span>
                            <span className="font-mono text-xs text-slate-500">
                              {item.barcode}
                            </span>
                          </>
                        ) : (
                          <>
                            <span>·</span>
                            <span className="text-[#d97706] font-medium">
                              {t('looseItem')}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* 1-Tap Action Buttons (44px on mobile) */}
                    <div className="flex items-center gap-2 shrink-0">
                      {!isOos && (
                        <button
                          type="button"
                          onClick={() => toggleVerify(idx)}
                          className={`inline-flex min-h-[44px] md:min-h-0 md:h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            isVerified
                              ? 'border border-emerald-300 bg-white text-[#15803d] active:bg-emerald-50 md:hover:bg-emerald-50'
                              : 'bg-[#15803d] text-white active:bg-emerald-800 md:hover:bg-emerald-800'
                          }`}
                        >
                          <Check className="h-4 w-4" />
                          <span>
                            {isVerified ? t('uncheckBtn') : t('confirmHandBtn')}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleOutOfStock(idx)}
                        className={`inline-flex min-h-[44px] md:min-h-0 md:h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                          isOos
                            ? 'border border-slate-300 bg-white text-slate-700 active:bg-slate-50 md:hover:bg-slate-50'
                            : 'border border-red-200 bg-red-50 text-[#dc2626] active:bg-red-100 md:hover:bg-red-100'
                        }`}
                      >
                        {isOos ? (
                          <>
                            <RotateCcw className="h-4 w-4" />
                            <span>{t('undoBtn')}</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-4 w-4" />
                            <span>{t('outOfStockBtn')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Bill Recalculation Box */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-xs text-[#475569]">{t('oldBill')}</p>
                <p
                  className={`text-sm md:text-base font-bold tabular-nums ${
                    billSummary.billChanged
                      ? 'line-through text-slate-400'
                      : 'text-slate-900'
                  }`}
                >
                  {formatINR(billSummary.oldTotal, lang)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#475569]">{t('adjustedBill')}</p>
                <p
                  className={`text-base md:text-lg font-bold tabular-nums ${
                    billSummary.billChanged ? 'text-[#0078ad]' : 'text-[#15803d]'
                  }`}
                >
                  {formatINR(billSummary.newTotalAmount, lang)}
                </p>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-2 space-y-1 text-[13px] text-[#475569] tabular-nums">
              <div className="flex justify-between">
                <span>{t('itemsSubtotalLabel')}</span>
                <span className="font-semibold text-slate-800">
                  {formatINR(billSummary.itemsSubtotal, lang)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{t('dealItemsLabel')}</span>
                <span className="font-semibold text-violet-700">
                  {formatINR(billSummary.dealItemsTotal, lang)}
                </span>
              </div>
              <div className="flex justify-between text-[#15803d]">
                <span>
                  {t('discountLabel')}
                  {order.couponCode ? ` (${order.couponCode})` : ''}
                </span>
                <span className="font-semibold">
                  {billSummary.adjustedDiscount > 0
                    ? `-${formatINR(billSummary.adjustedDiscount, lang)}`
                    : formatINR(0, lang)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{t('deliveryFeeLabel')}</span>
                <span className="font-semibold text-slate-800">
                  {billSummary.newDeliveryCharge === 0
                    ? t('freeLabel')
                    : formatINR(billSummary.newDeliveryCharge, lang)}
                </span>
              </div>
            </div>

            {billSummary.oosCount > 0 && (
              <p className="text-xs font-medium text-[#d97706] pt-1">
                {t('outOfStockSyncNote')}
              </p>
            )}
          </div>

          {saveError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#dc2626]">
              {saveError}
            </div>
          )}
        </div>

        {/* Sticky Modal Footer */}
        <div className="shrink-0 flex items-center justify-end gap-2 border-t border-slate-200 bg-white px-3.5 md:px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="min-h-[44px] md:min-h-0 md:h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 active:bg-slate-50 md:hover:bg-slate-50"
          >
            {t('close')}
          </button>
          <button
            type="button"
            onClick={handleSavePacking}
            disabled={saving}
            className="inline-flex min-h-[44px] md:min-h-0 md:h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg bg-[#0078ad] px-4 text-xs font-bold text-white active:bg-[#0c5273] md:hover:bg-[#0c5273] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? t('saving') : t('savePacking')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
