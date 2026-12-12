import React, { useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { CheckCircle2, KeyRound, X, AlertCircle } from 'lucide-react';
import { db } from '../../firebase';
import { useBackButton } from '../../hooks/useBackButton';
import { useLang } from '../../i18n';
import type { Order } from '../../types';
import { formatINR, formatOrderId, toLatinDigits } from '../../utils/format';

interface PickupCompleteModalProps {
  order: Order;
  onClose: () => void;
  onCompleted: (message: string) => void;
}

export default function PickupCompleteModal({
  order,
  onClose,
  onCompleted,
}: PickupCompleteModalProps) {
  const { lang, t } = useLang();

  useBackButton(true, onClose, `pickup-${order.id}`);

  const [enteredPin, setEnteredPin] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI at Store'>(
    order.paymentMethod?.toUpperCase().includes('UPI') ? 'UPI at Store' : 'Cash'
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const expectedPin = toLatinDigits(String(order.deliveryPin ?? '')).trim();
    const cleanedPin = toLatinDigits(enteredPin).trim();
    if (!expectedPin || cleanedPin !== expectedPin) {
      setError(t('pinMismatch'));
      return;
    }

    setSubmitting(true);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'Delivered',
        deliveredAt: serverTimestamp(),
        paymentCollected: true,
        paymentMethod,
        updatedAt: serverTimestamp(),
      });
      onCompleted(t('deliverySuccess'));
      onClose();
    } catch {
      setError(t('actionError'));
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-900/55 md:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92dvh] w-full md:max-w-lg flex-col rounded-t-2xl md:rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="shrink-0 flex items-center justify-between bg-[#0078ad] px-4 py-3 text-white">
          <div className="min-w-0">
            <h3 className="text-sm md:text-base font-bold truncate">
              {t('pickupModalTitle')}
            </h3>
            <p className="text-xs text-white/90 truncate tabular-nums">
              {formatOrderId(order.orderId, order.id)} · {order.customerName}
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

        <form
          id="pickup-complete-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4"
        >
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <span className="text-[13px] font-medium text-[#475569]">
              {t('collectAmount')}
            </span>
            <span className="text-lg font-bold text-[#15803d] tabular-nums">
              {formatINR(order.totalAmount, lang)}
            </span>
          </div>

          <div>
            <label
              htmlFor="pickup-pin-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {t('enterCustomerPin')}
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="pickup-pin-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={enteredPin}
                onChange={(e) => {
                  setEnteredPin(toLatinDigits(e.target.value).replace(/\D/g, ''));
                  if (error) setError(null);
                }}
                placeholder={t('pinPlaceholder')}
                className="h-11 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-base font-bold tracking-[0.25em] text-slate-900 tabular-nums focus:border-[#0078ad] focus:outline-none focus:ring-2 focus:ring-[#0078ad]/15"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t('paymentReceivedMethod')}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['Cash', 'UPI at Store'] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`min-h-[44px] md:min-h-0 md:h-10 rounded-lg border text-xs font-semibold transition-colors ${
                    paymentMethod === method
                      ? 'border-[#0078ad] bg-[#0078ad] text-white'
                      : 'border-slate-200 bg-white text-slate-700 active:bg-slate-50 md:hover:bg-slate-50'
                  }`}
                >
                  {method === 'Cash' ? t('cash') : t('upi')}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#dc2626]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </form>

        <div className="shrink-0 flex items-center justify-end gap-2 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[44px] md:min-h-0 md:h-10 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 active:bg-slate-50 md:hover:bg-slate-50"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            form="pickup-complete-form"
            disabled={submitting || enteredPin.trim().length < 4}
            className="inline-flex min-h-[44px] md:min-h-0 md:h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg bg-[#15803d] px-4 text-xs font-bold text-white active:bg-emerald-800 md:hover:bg-emerald-800 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{submitting ? t('saving') : t('confirmHandover')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
