import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  KeyRound,
  LogOut,
  MapPin,
  Navigation,
  PackageCheck,
  Phone,
  Truck,
} from 'lucide-react';
import { db } from '../../firebase';
import { useBackButton } from '../../hooks/useBackButton';
import { getPaymentLabel, useLang } from '../../i18n';
import type { Order, UserProfile } from '../../types';
import {
  formatCount,
  formatDateTime,
  formatINR,
  formatOrderId,
  getRawTel,
  getTimestampMs,
  toLatinDigits,
} from '../../utils/format';
import { playScanSuccessBeep } from '../../utils/sound';
import ConfirmDialog from '../ConfirmDialog';

interface DeliveryAppProps {
  userProfile: UserProfile;
  onSignOut: () => void;
}

type DeliveryTab = 'active' | 'completed';

export default function DeliveryApp({
  userProfile,
  onSignOut,
}: DeliveryAppProps) {
  const { lang, setLang, t } = useLang();

  const [tab, setTab] = useState<DeliveryTab>('active');
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});
  const [pinErrors, setPinErrors] = useState<Record<string, string | null>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const hasExpanded = Object.values(expandedIds).some(Boolean);
  useBackButton(
    hasExpanded && !logoutConfirmOpen,
    () => setExpandedIds({}),
    'delivery-expanded-panel'
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Isolated listener: ONLY orders assigned to this delivery partner (no composite index needed)
  useEffect(() => {
    const q = query(
      collection(db, 'orders'),
      where('assignedDeliveryUid', '==', userProfile.uid)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Order[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Order, 'id'>),
        }));
        list.sort(
          (a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt)
        );
        setOrders(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return () => unsub();
  }, [userProfile.uid]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status === 'Out for Delivery'),
    [orders]
  );

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === 'Delivered'),
    [orders]
  );

  const visibleOrders = tab === 'active' ? activeOrders : completedOrders;

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCompleteDelivery = async (order: Order) => {
    const enteredPin = toLatinDigits(pinInputs[order.id] || '').trim();
    const expectedPin = toLatinDigits(String(order.deliveryPin ?? '')).trim();

    if (!expectedPin || enteredPin !== expectedPin) {
      setPinErrors((prev) => ({ ...prev, [order.id]: t('pinMismatch') }));
      return;
    }

    setPinErrors((prev) => ({ ...prev, [order.id]: null }));
    setBusyId(order.id);

    try {
      // Strictly modify ONLY these exact 4 keys to comply with Firestore Security Rules
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'Delivered',
        deliveredAt: serverTimestamp(),
        paymentCollected: true,
        updatedAt: serverTimestamp(),
      });
      playScanSuccessBeep();
      setPinInputs((prev) => ({ ...prev, [order.id]: '' }));
      setToast(t('deliverySuccess'));
    } catch {
      setPinErrors((prev) => ({ ...prev, [order.id]: t('actionError') }));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#f8fafc] text-slate-900 flex flex-col">
      {/* Fixed Top Header on Mobile with Safe-Area Top Inset, Sticky on Desktop */}
      <header className="fixed top-0 inset-x-0 md:sticky z-30 bg-[#0078ad] pt-[env(safe-area-inset-top)] md:pt-0 text-white shadow-xs">
        <div className="flex h-12 md:h-14 items-center justify-between gap-2 px-2.5 md:px-6">
          <div className="flex items-center gap-2 min-w-0 pl-0.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/15">
              <Truck className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm md:text-base font-bold leading-tight truncate">
                {t('brandName')}
              </p>
              <p className="hidden md:block text-xs text-white/85 truncate">
                {userProfile.name} · {t('deliveryRole')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 md:gap-2.5 shrink-0">
            <span className="md:hidden text-xs font-medium text-white/95 truncate max-w-[96px]">
              {userProfile.name}
            </span>

            <button
              type="button"
              onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
              aria-label={
                lang === 'bn' ? t('switchToEnglish') : t('switchToBengali')
              }
              className="flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:h-9 items-center justify-center rounded-lg bg-[#0c5273] px-2.5 text-xs font-bold text-white whitespace-nowrap"
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>

            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              className="inline-flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:h-9 items-center justify-center gap-1.5 rounded-lg bg-white/15 px-2.5 text-xs font-semibold text-white active:bg-white/25 md:hover:bg-white/25"
              aria-label={t('signOut')}
            >
              <LogOut className="h-5 w-5 md:h-4 md:w-4" />
              <span className="hidden md:inline">{t('signOut')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Wrapper with Safe-Area Top & Bottom Clearance */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-3 pt-[calc(3.65rem+env(safe-area-inset-top))] pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:px-6 md:py-5 md:pb-6 space-y-2.5 md:space-y-4">
        {/* Desktop Segmented Tab Switcher */}
        <div className="hidden md:flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('active')}
              className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors whitespace-nowrap tabular-nums ${
                tab === 'active'
                  ? 'bg-[#0078ad] text-white'
                  : 'text-[#475569] hover:bg-slate-50'
              }`}
            >
              <Truck className="h-4 w-4" />
              <span>
                {t('activeDeliveries')} ({formatCount(activeOrders.length, lang)})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab('completed')}
              className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors whitespace-nowrap tabular-nums ${
                tab === 'completed'
                  ? 'bg-[#15803d] text-white'
                  : 'text-[#475569] hover:bg-slate-50'
              }`}
            >
              <PackageCheck className="h-4 w-4" />
              <span>
                {t('completedDeliveries')} (
                {formatCount(completedOrders.length, lang)})
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Compact Section Header */}
        <div className="flex items-center justify-between md:hidden">
          <h1 className="text-sm font-bold text-slate-900">
            {tab === 'active'
              ? t('activeDeliveries')
              : t('completedDeliveries')}
          </h1>
          <span className="text-xs font-bold text-[#0078ad] tabular-nums">
            {formatCount(visibleOrders.length, lang)}
          </span>
        </div>

        {/* Orders Grid */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">
              {tab === 'active'
                ? t('noActiveDeliveries')
                : t('noCompletedDeliveries')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 items-start">
            {visibleOrders.map((order) => {
              const isExpanded = !!expandedIds[order.id];
              const isCompleted = order.status === 'Delivered';
              const isBusy = busyId === order.id;
              const oosItemsCount = (order.items || []).filter(
                (i) => i.packStatus === 'out_of_stock'
              ).length;
              const mapsQuery = encodeURIComponent(
                `${order.area || ''} ${order.address || ''}`.trim()
              );
              const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;
              const telHref = getRawTel(order.phone);

              return (
                <article
                  key={order.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 md:p-4 space-y-3"
                >
                  {/* Top Info */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                          {formatOrderId(order.orderId, order.id)}
                        </span>
                        {order.area && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 text-xs font-bold text-[#0078ad]">
                            <MapPin className="h-3 w-3" />
                            <span>{order.area}</span>
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {order.customerName}
                      </p>
                      <p className="mt-0.5 text-[13px] text-[#475569] leading-relaxed">
                        {order.address || '—'}
                      </p>
                      <p className="mt-0.5 text-[13px] text-[#475569] tabular-nums">
                        {formatDateTime(
                          isCompleted
                            ? order.deliveredAt || order.updatedAt
                            : order.createdAt,
                          lang
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Prominent Collect Amount Box */}
                  <div
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-3 ${
                      isCompleted
                        ? 'border-emerald-200 bg-emerald-50/70'
                        : 'border-amber-200 bg-amber-50/70'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#475569]">
                        {isCompleted ? t('paidAmount') : t('collectAmount')}
                      </p>
                      <p className="text-[13px] font-bold text-slate-800 mt-0.5">
                        {getPaymentLabel(order.paymentMethod, t)}
                      </p>
                    </div>
                    <p
                      className={`text-2xl font-bold tabular-nums ${
                        isCompleted ? 'text-[#15803d]' : 'text-slate-900'
                      }`}
                    >
                      {formatINR(order.totalAmount, lang)}
                    </p>
                  </div>

                  {/* Reduced Bill Notice */}
                  {oosItemsCount > 0 && (
                    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#dc2626]">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{t('reducedBillNotice')}</span>
                    </div>
                  )}

                  {/* Large Thumb-Friendly Call & Map Buttons */}
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={telHref ? `tel:${telHref}` : undefined}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-[#0078ad] active:bg-sky-50 md:hover:bg-sky-50 active:scale-[0.99]"
                    >
                      <Phone className="h-4 w-4" />
                      <span>{t('call')}</span>
                    </a>
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-[#0c5273] active:bg-sky-50 md:hover:bg-sky-50 active:scale-[0.99]"
                    >
                      <Navigation className="h-4 w-4" />
                      <span>{t('map')}</span>
                    </a>
                  </div>

                  {/* Expandable Items List */}
                  <div className="border-t border-slate-100 pt-1">
                    <button
                      type="button"
                      onClick={() => toggleExpand(order.id)}
                      className="flex min-h-[44px] md:min-h-0 w-full items-center justify-between py-1 text-xs font-semibold text-slate-700"
                    >
                      <span>
                        {t('viewItems')} (
                        {formatCount(order.items?.length || 0, lang)})
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-500" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="mt-1 rounded-lg border border-slate-100 bg-slate-50 p-2.5 space-y-1.5">
                        {(order.items || []).map((item, idx) => {
                          const isOos = item.packStatus === 'out_of_stock';
                          return (
                            <div
                              key={`${item.id}-${idx}`}
                              className="flex items-start justify-between gap-2 text-[13px]"
                            >
                              <div className="min-w-0 flex-1">
                                <span
                                  className={
                                    isOos
                                      ? 'line-through text-slate-400'
                                      : 'font-medium text-slate-800'
                                  }
                                >
                                  {item.name}
                                </span>
                                {item.variant && (
                                  <span className="text-[#475569]">
                                    {' '}
                                    ({item.variant})
                                  </span>
                                )}
                                <span className="text-[#475569] tabular-nums">
                                  {' '}
                                  × {formatCount(item.qty, lang)}
                                </span>
                                {isOos && (
                                  <span className="ml-1.5 inline-block rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-bold text-[#dc2626]">
                                    {t('outOfStockBadge')}
                                  </span>
                                )}
                              </div>
                              <span
                                className={`font-semibold tabular-nums shrink-0 ${
                                  isOos
                                    ? 'line-through text-slate-400'
                                    : 'text-slate-800'
                                }`}
                              >
                                {formatINR(
                                  Number(item.price || 0) *
                                    Number(item.qty || 0),
                                  lang
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 4-Digit Delivery PIN Handover */}
                  {!isCompleted && (
                    <div className="border-t border-slate-100 pt-3 space-y-2">
                      <label className="block text-xs font-semibold text-slate-700">
                        {t('enterDeliveryPin')}
                      </label>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <KeyRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            value={pinInputs[order.id] || ''}
                            onChange={(e) => {
                              const val = toLatinDigits(e.target.value).replace(
                                /\D/g,
                                ''
                              );
                              setPinInputs((prev) => ({
                                ...prev,
                                [order.id]: val,
                              }));
                              if (pinErrors[order.id]) {
                                setPinErrors((prev) => ({
                                  ...prev,
                                  [order.id]: null,
                                }));
                              }
                            }}
                            placeholder="••••"
                            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-base font-bold tracking-[0.35em] text-slate-900 tabular-nums focus:border-[#15803d] focus:outline-none focus:ring-2 focus:ring-[#15803d]/15"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={
                            isBusy || (pinInputs[order.id] || '').length < 4
                          }
                          onClick={() => handleCompleteDelivery(order)}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#15803d] px-4 text-xs font-bold text-white active:bg-emerald-800 md:hover:bg-emerald-800 active:scale-[0.99] whitespace-nowrap shrink-0 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>
                            {isBusy ? t('saving') : t('completeDeliveryBtn')}
                          </span>
                        </button>
                      </div>

                      {pinErrors[order.id] && (
                        <p className="text-xs font-semibold text-[#dc2626]">
                          {pinErrors[order.id]}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Success Toast */}
      {toast && (
        <div className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] md:bottom-5 right-3 md:right-5 z-50 rounded-lg bg-[#15803d] px-4 py-2.5 text-xs font-bold text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar with Safe-Area Bottom Inset */}
      <nav
        aria-label={t('deliveryRole')}
        className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-40 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid grid-cols-2 h-14">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 ${
              tab === 'active' ? 'text-[#0078ad]' : 'text-[#475569]'
            }`}
          >
            {tab === 'active' && (
              <span
                aria-hidden="true"
                className="absolute top-0 inset-x-8 h-0.5 rounded-b-full bg-[#0078ad]"
              />
            )}
            <div className="relative">
              <Truck className="w-5 h-5" />
              {activeOrders.length > 0 && (
                <span className="absolute -top-1.5 -right-3 min-w-[18px] rounded-full bg-[#dc2626] px-1 text-center text-[10px] font-bold leading-4 text-white tabular-nums">
                  {formatCount(activeOrders.length, lang)}
                </span>
              )}
            </div>
            <span className="text-[11px] font-semibold">
              {t('activeDeliveries')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('completed')}
            className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 ${
              tab === 'completed' ? 'text-[#15803d]' : 'text-[#475569]'
            }`}
          >
            {tab === 'completed' && (
              <span
                aria-hidden="true"
                className="absolute top-0 inset-x-8 h-0.5 rounded-b-full bg-[#15803d]"
              />
            )}
            <div className="relative">
              <PackageCheck className="w-5 h-5" />
              {completedOrders.length > 0 && (
                <span className="absolute -top-1.5 -right-3 min-w-[18px] rounded-full bg-slate-600 px-1 text-center text-[10px] font-bold leading-4 text-white tabular-nums">
                  {formatCount(completedOrders.length, lang)}
                </span>
              )}
            </div>
            <span className="text-[11px] font-semibold">
              {t('completedDeliveries')}
            </span>
          </button>
        </div>
      </nav>

      {/* Custom In-App Logout Confirmation Modal */}
      <ConfirmDialog
        open={logoutConfirmOpen}
        title={t('confirmLogoutTitle')}
        message={t('confirmLogoutMsg')}
        confirmLabel={t('confirmLogoutBtn')}
        cancelLabel={t('cancel')}
        danger
        onConfirm={() => {
          setLogoutConfirmOpen(false);
          onSignOut();
        }}
        onCancel={() => setLogoutConfirmOpen(false)}
      />
    </div>
  );
}
