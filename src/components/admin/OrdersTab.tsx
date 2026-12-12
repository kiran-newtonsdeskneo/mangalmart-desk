import { useMemo, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  KeyRound,
  PackageCheck,
  Phone,
  Receipt,
  Search,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { db } from '../../firebase';
import { useBackButton } from '../../hooks/useBackButton';
import { getPaymentLabel, getStatusLabel, useLang } from '../../i18n';
import type {
  FulfillmentType,
  Order,
  OrderStatus,
  StoreSettings,
  UserProfile,
} from '../../types';
import {
  formatCount,
  formatDateTime,
  formatDigits,
  formatINR,
  formatOrderId,
  formatPhone,
  getOrderPricingBreakdown,
  getProductDisplayName,
  getRawTel,
  isOrderItemDeal,
  isToday,
} from '../../utils/format';
import ConfirmDialog from '../ConfirmDialog';
import OrderInvoiceModal from './OrderInvoiceModal';
import OrderPackingModal from './OrderPackingModal';
import PickupCompleteModal from './PickupCompleteModal';

interface OrdersTabProps {
  orders: Order[];
  deliveryStaff: UserProfile[];
  storeSettings: StoreSettings;
  loading: boolean;
  onNotify: (msg: string) => void;
}

const STATUS_OPTIONS: Array<'ALL' | OrderStatus> = [
  'ALL',
  'Pending',
  'Packing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

function getStatusClasses(status: OrderStatus): string {
  switch (status) {
    case 'Pending':
      return 'text-[#d97706] bg-amber-50 border-amber-200';
    case 'Packing':
      return 'text-[#0078ad] bg-sky-50 border-sky-200';
    case 'Ready for Pickup':
      return 'text-[#d97706] bg-amber-50 border-amber-200';
    case 'Out for Delivery':
      return 'text-[#0c5273] bg-blue-50 border-blue-200';
    case 'Delivered':
      return 'text-[#15803d] bg-emerald-50 border-emerald-200';
    case 'Cancelled':
      return 'text-[#dc2626] bg-red-50 border-red-200';
    default:
      return 'text-slate-600 bg-slate-100 border-slate-200';
  }
}

export default function OrdersTab({
  orders,
  deliveryStaff,
  storeSettings,
  loading,
  onNotify,
}: OrdersTabProps) {
  const { lang, t } = useLang();

  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [fulfillmentFilter, setFulfillmentFilter] = useState<
    'ALL' | FulfillmentType
  >('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});
  const [selectedRiders, setSelectedRiders] = useState<Record<string, string>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const [packingOrder, setPackingOrder] = useState<Order | null>(null);
  const [pickupOrder, setPickupOrder] = useState<Order | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);

  const hasExpandedPanel = Object.values(expandedOrderIds).some(Boolean);
  useBackButton(
    hasExpandedPanel &&
      !packingOrder &&
      !pickupOrder &&
      !invoiceOrder &&
      !cancelTarget,
    () => setExpandedOrderIds({}),
    'orders-expanded-panel'
  );

  const activeRiders = useMemo(
    () => deliveryStaff.filter((s) => s.active !== false),
    [deliveryStaff]
  );

  // KPI Metrics (Today's sales strictly excludes Cancelled orders)
  const kpis = useMemo(() => {
    let pending = 0;
    let packingReady = 0;
    let outForDelivery = 0;
    let todayDeliveredSales = 0;

    for (const o of orders) {
      if (o.status === 'Pending') pending++;
      else if (o.status === 'Packing' || o.status === 'Ready for Pickup') {
        packingReady++;
      } else if (o.status === 'Out for Delivery') {
        outForDelivery++;
      } else if (o.status === 'Delivered') {
        if (isToday(o.deliveredAt || o.updatedAt || o.createdAt)) {
          todayDeliveredSales += Number(o.totalAmount || 0);
        }
      }
    }

    return { pending, packingReady, outForDelivery, todayDeliveredSales };
  }, [orders]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: orders.length };
    for (const o of orders) {
      counts[o.status] = (counts[o.status] || 0) + 1;
    }
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (fulfillmentFilter !== 'ALL' && o.fulfillmentType !== fulfillmentFilter) {
        return false;
      }
      if (q) {
        const hay = [
          o.orderId,
          o.id,
          o.customerName,
          o.phone,
          o.area,
          o.address,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, statusFilter, fulfillmentFilter, searchQuery]);

  const toggleExpand = (id: string) => {
    setExpandedOrderIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleOpenPacking = async (order: Order) => {
    if (order.status === 'Pending') {
      setBusyOrderId(order.id);
      try {
        await updateDoc(doc(db, 'orders', order.id), {
          status: 'Packing',
          updatedAt: serverTimestamp(),
        });
        setPackingOrder({ ...order, status: 'Packing' });
      } catch {
        onNotify(t('actionError'));
      } finally {
        setBusyOrderId(null);
      }
    } else {
      setPackingOrder(order);
    }
  };

  const handleAssignAndDispatch = async (order: Order) => {
    const riderUid = selectedRiders[order.id] || activeRiders[0]?.uid;
    if (!riderUid) {
      onNotify(t('noActiveRiders'));
      return;
    }
    const rider = activeRiders.find((r) => r.uid === riderUid);
    if (!rider) return;

    setBusyOrderId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        assignedDeliveryUid: rider.uid,
        assignedDeliveryName: rider.name || rider.email || t('deliveryRole'),
        status: 'Out for Delivery',
        updatedAt: serverTimestamp(),
      });
      onNotify(t('savedSuccess'));
    } catch {
      onNotify(t('actionError'));
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleMarkReadyForPickup = async (order: Order) => {
    setBusyOrderId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'Ready for Pickup',
        updatedAt: serverTimestamp(),
      });
      onNotify(t('savedSuccess'));
    } catch {
      onNotify(t('actionError'));
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setBusyOrderId(cancelTarget.id);
    try {
      await updateDoc(doc(db, 'orders', cancelTarget.id), {
        status: 'Cancelled',
        updatedAt: serverTimestamp(),
      });
      onNotify(t('savedSuccess'));
      setCancelTarget(null);
    } catch {
      onNotify(t('actionError'));
    } finally {
      setBusyOrderId(null);
    }
  };

  const renderOrderActions = (order: Order) => {
    const isBusy = busyOrderId === order.id;
    const isStorePickup = order.fulfillmentType === 'Store Pickup';
    const canCancel =
      order.status !== 'Delivered' && order.status !== 'Cancelled';

    return (
      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
        {(order.status === 'Pending' || order.status === 'Packing') && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleOpenPacking(order)}
            className="inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center gap-1.5 rounded-lg bg-[#0078ad] px-3 text-xs font-semibold text-white active:bg-[#0c5273] md:hover:bg-[#0c5273] whitespace-nowrap disabled:opacity-60"
          >
            <ClipboardCheck className="h-4 w-4 md:h-3.5 md:w-3.5" />
            <span>
              {order.status === 'Pending'
                ? t('packOrder')
                : t('continuePacking')}
            </span>
          </button>
        )}

        {/* Home Delivery Dispatch */}
        {order.status === 'Packing' && !isStorePickup && (
          <div className="flex w-full sm:w-auto sm:flex-1 sm:min-w-[200px] items-center gap-1.5">
            <select
              aria-label={t('selectDeliveryPartner')}
              value={selectedRiders[order.id] ?? activeRiders[0]?.uid ?? ''}
              onChange={(e) =>
                setSelectedRiders((prev) => ({
                  ...prev,
                  [order.id]: e.target.value,
                }))
              }
              disabled={activeRiders.length === 0 || isBusy}
              className="min-h-[44px] md:min-h-0 md:h-9 flex-1 min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#0078ad] focus:outline-none"
            >
              {activeRiders.length === 0 ? (
                <option value="">{t('noActiveRiders')}</option>
              ) : (
                activeRiders.map((rider) => (
                  <option key={rider.uid} value={rider.uid}>
                    {rider.name}
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              disabled={activeRiders.length === 0 || isBusy}
              onClick={() => handleAssignAndDispatch(order)}
              className="inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center gap-1 rounded-lg bg-[#0c5273] px-3 text-xs font-semibold text-white active:bg-[#0078ad] md:hover:bg-[#0078ad] whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Send className="h-4 w-4 md:h-3.5 md:w-3.5" />
              <span>{t('assignDispatch')}</span>
            </button>
          </div>
        )}

        {/* Store Pickup Ready */}
        {order.status === 'Packing' && isStorePickup && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleMarkReadyForPickup(order)}
            className="inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center gap-1.5 rounded-lg bg-[#d97706] px-3 text-xs font-semibold text-white active:bg-amber-700 md:hover:bg-amber-700 whitespace-nowrap disabled:opacity-60"
          >
            <PackageCheck className="h-4 w-4 md:h-3.5 md:w-3.5" />
            <span>{t('markReadyPickup')}</span>
          </button>
        )}

        {/* Store Pickup Complete with 4-digit PIN */}
        {order.status === 'Ready for Pickup' && isStorePickup && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setPickupOrder(order)}
            className="inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center gap-1.5 rounded-lg bg-[#15803d] px-3 text-xs font-semibold text-white active:bg-emerald-800 md:hover:bg-emerald-800 whitespace-nowrap disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4 md:h-3.5 md:w-3.5" />
            <span>{t('completePickup')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => toggleExpand(order.id)}
          className="inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 active:bg-slate-50 md:hover:bg-slate-50 whitespace-nowrap"
        >
          <span>
            {expandedOrderIds[order.id] ? t('hideItems') : t('viewItems')} (
            {formatCount(order.items?.length || 0, lang)})
          </span>
          {expandedOrderIds[order.id] ? (
            <ChevronUp className="h-4 w-4 md:h-3.5 md:w-3.5" />
          ) : (
            <ChevronDown className="h-4 w-4 md:h-3.5 md:w-3.5" />
          )}
        </button>

        {canCancel && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setCancelTarget(order)}
            className="ml-auto inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center gap-1 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-[#dc2626] active:bg-red-50 md:hover:bg-red-50 whitespace-nowrap disabled:opacity-50"
          >
            <XCircle className="h-4 w-4 md:h-3.5 md:w-3.5" />
            <span>{t('cancelOrder')}</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-1.5 md:space-y-4">
      {/* KPI Strip: Ultra-compact 2x2 on mobile, 4-column on desktop */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5 md:gap-4">
        <div className="rounded-lg md:rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 md:p-4">
          <p className="text-[10px] md:text-xs font-medium text-[#475569] leading-tight truncate">
            {t('kpiPending')}
          </p>
          <p className="md:mt-1 text-base md:text-2xl font-bold leading-tight text-[#d97706] tabular-nums">
            {formatCount(kpis.pending, lang)}
          </p>
        </div>
        <div className="rounded-lg md:rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 md:p-4">
          <p className="text-[10px] md:text-xs font-medium text-[#475569] leading-tight truncate">
            {t('kpiPackingReady')}
          </p>
          <p className="md:mt-1 text-base md:text-2xl font-bold leading-tight text-[#0078ad] tabular-nums">
            {formatCount(kpis.packingReady, lang)}
          </p>
        </div>
        <div className="rounded-lg md:rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 md:p-4">
          <p className="text-[10px] md:text-xs font-medium text-[#475569] leading-tight truncate">
            {t('kpiOutForDelivery')}
          </p>
          <p className="md:mt-1 text-base md:text-2xl font-bold leading-tight text-[#0c5273] tabular-nums">
            {formatCount(kpis.outForDelivery, lang)}
          </p>
        </div>
        <div className="rounded-lg md:rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 md:p-4">
          <p className="text-[10px] md:text-xs font-medium text-[#475569] leading-tight truncate">
            {t('kpiTodaySales')}
          </p>
          <p className="md:mt-1 text-base md:text-2xl font-bold leading-tight text-[#15803d] tabular-nums">
            {formatINR(kpis.todayDeliveredSales, lang)}
          </p>
        </div>
      </div>

      {/* Search + Fulfillment + Horizontal Status Filters (flat panel on mobile, card on desktop) */}
      <div className="space-y-1.5 md:rounded-xl md:border md:border-slate-200 md:bg-white md:p-3 md:space-y-2.5">
        <div className="flex flex-col md:flex-row gap-1.5 md:gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 md:h-4 md:w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchOrders')}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white md:bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0078ad] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Fulfillment Segmented Control: Even 3-col grid on mobile, compact flex on desktop */}
          <div className="grid grid-cols-3 md:flex md:items-center gap-1 p-0.5 md:p-1 bg-slate-200/70 md:bg-slate-100 rounded-lg text-[11px] font-semibold md:shrink-0">
            {(
              [
                { key: 'ALL', label: t('all') },
                { key: 'Home Delivery', label: t('homeDelivery') },
                { key: 'Store Pickup', label: t('storePickup') },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFulfillmentFilter(opt.key)}
                className={`h-8 md:h-7 rounded-md px-1.5 md:px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap truncate text-center ${
                  fulfillmentFilter === opt.key
                    ? 'bg-white text-[#0078ad] shadow-xs'
                    : 'text-[#475569] active:text-slate-900 md:hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Status Filter Pills: Smooth horizontal scroll row, fully localized */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 whitespace-nowrap no-scrollbar">
          {STATUS_OPTIONS.map((st) => {
            const active = statusFilter === st;
            const count = statusCounts[st] || 0;
            const label = getStatusLabel(st, t);
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'border-[#0078ad] bg-[#0078ad] text-white'
                    : 'border-slate-200 bg-white text-[#475569] active:bg-slate-50 md:hover:bg-slate-50'
                }`}
              >
                <span>{label}</span>
                <span className={active ? 'text-white/90' : 'text-slate-500'}>
                  {formatCount(count, lang)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders List / Loading / Empty */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
            />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">
            {t('noOrdersFound')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 md:gap-3">
          {filteredOrders.map((order) => {
            const isPickup = order.fulfillmentType === 'Store Pickup';
            const isCancelled = order.status === 'Cancelled';
            const isExpanded = !!expandedOrderIds[order.id];
            const pickupSlot =
              order.pickupSlot ||
              order.pickupTime ||
              order.deliverySlot ||
              order.timeSlot ||
              '';
            const telHref = getRawTel(order.phone);

            return (
              <article
                key={order.id}
                className={`rounded-xl border p-3 md:p-4 space-y-2 md:space-y-2.5 transition-opacity ${
                  isCancelled
                    ? 'border-slate-200/80 bg-slate-50/75 opacity-80'
                    : 'border-slate-200 bg-white'
                }`}
              >
                {/* Row 1: Order ID, Status, Fulfillment, Date/Items/Payment, Price */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatOrderId(order.orderId, order.id)}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${getStatusClasses(order.status)}`}
                      >
                        {getStatusLabel(order.status, t)}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          isPickup ? 'text-[#d97706]' : 'text-[#0078ad]'
                        }`}
                      >
                        {isPickup ? t('storePickup') : t('homeDelivery')}
                      </span>
                    </div>

                    {/* High-contrast secondary metadata line (>= 13px, #475569) */}
                    <p className="mt-1 text-[13px] leading-snug text-[#475569] tabular-nums">
                      {formatDateTime(order.createdAt, lang)} ·{' '}
                      {formatCount(order.items?.length || 0, lang)}{' '}
                      {t('itemsCount')} ·{' '}
                      {getPaymentLabel(order.paymentMethod, t)}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`text-base md:text-lg font-bold tabular-nums ${
                        isCancelled
                          ? 'line-through text-slate-400 font-semibold'
                          : 'text-slate-900'
                      }`}
                    >
                      {formatINR(order.totalAmount, lang)}
                    </p>
                  </div>
                </div>

                {/* Row 2: Customer, Phone Call, Address (Delivery) or Pickup Slot (Store Pickup) */}
                <div className="flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {order.customerName}
                    </p>

                    {isPickup ? (
                      <p className="inline-flex items-center gap-1 text-[13px] font-medium text-[#b45309] leading-snug">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {pickupSlot
                            ? `${t('pickupSlotLabel')} ${formatDigits(pickupSlot, lang)}`
                            : t('pickupAtStore')}
                        </span>
                      </p>
                    ) : (
                      <p className="text-[13px] text-[#475569] leading-snug">
                        {[order.area, order.address].filter(Boolean).join(', ') ||
                          '—'}
                      </p>
                    )}

                    {order.assignedDeliveryName && (
                      <p className="text-xs font-medium text-[#0c5273]">
                        {t('assignedTo')} {order.assignedDeliveryName}
                      </p>
                    )}
                  </div>

                  {telHref && (
                    <a
                      href={`tel:${telHref}`}
                      aria-label={`${t('callCustomerAria')} ${order.customerName}`}
                      className="inline-flex min-h-[44px] md:min-h-0 md:h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#0078ad] active:bg-sky-50 md:hover:bg-sky-50 whitespace-nowrap tabular-nums"
                    >
                      <Phone className="h-4 w-4 md:h-3.5 md:w-3.5" />
                      <span>{formatPhone(order.phone, lang)}</span>
                    </a>
                  )}
                </div>

                {/* Expandable Item List + Pricing Breakdown */}
                {isExpanded && (() => {
                  const breakdown = getOrderPricingBreakdown(order);
                  return (
                    <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 space-y-2">
                      <div className="space-y-1.5">
                        {(order.items || []).map((item, idx) => {
                          const isOos = item.packStatus === 'out_of_stock';
                          const isVerified = item.packStatus === 'verified';
                          const isDeal = isOrderItemDeal(item);
                          const unitText = item.variant || item.unit || '';
                          const lineTotal =
                            Number(item.price || 0) * Number(item.qty || 0);

                          return (
                            <div
                              key={`${item.id}-${idx}`}
                              className="flex items-center justify-between gap-2 text-[13px]"
                            >
                              <div className="min-w-0 flex-1">
                                <span
                                  className={
                                    isOos
                                      ? 'line-through text-slate-400'
                                      : 'font-medium text-slate-800'
                                  }
                                >
                                  {getProductDisplayName(item, lang)}
                                </span>
                                {unitText && (
                                  <span className="text-[#475569]">
                                    {' '}
                                    ({unitText})
                                  </span>
                                )}
                                {isDeal && (
                                  <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-violet-100 border border-violet-200 px-1.5 py-0.5 text-[10px] font-bold text-violet-700 align-middle">
                                    <Sparkles className="h-2.5 w-2.5" />
                                    <span>{t('dealTag')}</span>
                                  </span>
                                )}
                                <span className="text-[#475569] tabular-nums">
                                  {' '}
                                  × {formatCount(item.qty, lang)}
                                </span>
                                {isVerified && (
                                  <span className="ml-1.5 text-xs font-semibold text-[#15803d]">
                                    {t('verifiedBadge')}
                                  </span>
                                )}
                                {isOos && (
                                  <span className="ml-1.5 text-xs font-semibold text-[#dc2626]">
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
                                {isDeal && lineTotal === 0
                                  ? t('freeLabel')
                                  : formatINR(lineTotal, lang)}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Pricing Breakdown */}
                      <div className="border-t border-slate-200/80 pt-2 space-y-1 text-xs tabular-nums">
                        <p className="text-[11px] font-bold text-[#475569]">
                          {t('pricingBreakdownTitle')}
                        </p>
                        <div className="flex justify-between text-[#475569]">
                          <span>{t('itemsSubtotalLabel')}</span>
                          <span className="font-semibold text-slate-800">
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
                        <div className="flex justify-between text-[#475569]">
                          <span>{t('deliveryFeeLabel')}</span>
                          <span className="font-semibold text-slate-800">
                            {breakdown.deliveryFee === 0
                              ? t('freeLabel')
                              : formatINR(breakdown.deliveryFee, lang)}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-slate-200 pt-1 text-[13px] font-bold text-slate-900">
                          <span>{t('totalLabel')}</span>
                          <span>{formatINR(breakdown.total, lang)}</span>
                        </div>
                      </div>

                      {/* In-app Invoice / PNG & Share Trigger */}
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(order)}
                          className="inline-flex min-h-[40px] md:min-h-0 md:h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0078ad] active:bg-sky-50 md:hover:bg-sky-50"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          <span>{t('openInvoiceBtn')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* Contextual Action Bar */}
                {renderOrderActions(order)}
              </article>
            );
          })}
        </div>
      )}

      {/* Packing Modal */}
      {packingOrder && (
        <OrderPackingModal
          order={packingOrder}
          storeSettings={storeSettings}
          onClose={() => setPackingOrder(null)}
          onSaved={onNotify}
        />
      )}

      {/* Store Pickup PIN Verification Modal */}
      {pickupOrder && (
        <PickupCompleteModal
          order={pickupOrder}
          onClose={() => setPickupOrder(null)}
          onCompleted={onNotify}
        />
      )}

      {/* In-App Invoice View & Share Modal */}
      {invoiceOrder && (
        <OrderInvoiceModal
          order={invoiceOrder}
          storeSettings={storeSettings}
          onClose={() => setInvoiceOrder(null)}
          onNotify={onNotify}
        />
      )}

      {/* Cancel Order Confirmation */}
      <ConfirmDialog
        open={!!cancelTarget}
        title={t('confirmCancelTitle')}
        message={t('confirmCancelMsg')}
        confirmLabel={t('yesCancel')}
        cancelLabel={t('keepOrder')}
        loading={!!cancelTarget && busyOrderId === cancelTarget.id}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
