import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Bell,
  ClipboardList,
  LogOut,
  Package,
  Settings,
  Store,
  Tag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { db } from '../../firebase';
import { useLang } from '../../i18n';
import {
  APP_BUILD_TAG,
  DEFAULT_STORE_SETTINGS,
  type Category,
  type Coupon,
  type Order,
  type Product,
  type StoreSettings,
  type UserProfile,
} from '../../types';
import {
  formatCount,
  formatOrderId,
  getTimestampMs,
} from '../../utils/format';
import {
  isAudioUnlocked,
  playNewOrderChime,
  subscribeAudioUnlock,
  unlockAudio,
} from '../../utils/sound';
import ConfirmDialog from '../ConfirmDialog';
import CouponsCategoriesTab from './CouponsCategoriesTab';
import OrdersTab from './OrdersTab';
import ProductsTab from './ProductsTab';
import StaffSettingsTab from './StaffSettingsTab';

type AdminTab = 'orders' | 'products' | 'coupons' | 'staff';

interface AdminDashboardProps {
  userProfile: UserProfile;
  onSignOut: () => void;
}

export default function AdminDashboard({
  userProfile,
  onSignOut,
}: AdminDashboardProps) {
  const { lang, setLang, t } = useLang();

  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mm_desk_sound') !== 'off';
    } catch {
      return true;
    }
  });
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(() =>
    isAudioUnlocked()
  );
  const [soundPromptDismissed, setSoundPromptDismissed] = useState(false);

  // Live Firestore states
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [deliveryStaff, setDeliveryStaff] = useState<UserProfile[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(
    DEFAULT_STORE_SETTINGS
  );

  // New-order alert banner + general action toast
  const [newOrderAlert, setNewOrderAlert] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const ordersInitializedRef = useRef(false);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Unlock Web Audio automatically on first user gesture in browser / Android WebView
  useEffect(() => {
    const unsubUnlock = subscribeAudioUnlock(setAudioUnlocked);

    const handleFirstInteraction = () => {
      if (!isAudioUnlocked()) {
        void unlockAudio();
      }
    };

    window.addEventListener('pointerdown', handleFirstInteraction, {
      passive: true,
    });
    window.addEventListener('keydown', handleFirstInteraction, {
      passive: true,
    });

    return () => {
      unsubUnlock();
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
  }, []);

  const handleEnableSoundTap = async () => {
    const ok = await unlockAudio();
    if (ok) {
      setAudioUnlocked(true);
      setSoundEnabled(true);
      try {
        localStorage.setItem('mm_desk_sound', 'on');
      } catch {
        // ignore storage errors
      }
      playNewOrderChime(true);
      showToast(t('soundOn'));
    }
  };

  const toggleSound = async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem('mm_desk_sound', next ? 'on' : 'off');
    } catch {
      // ignore storage errors
    }
    showToast(next ? t('soundOn') : t('soundOff'));
    if (next) {
      const ok = await unlockAudio();
      if (ok) {
        setAudioUnlocked(true);
        playNewOrderChime(true);
      }
    }
  };

  // Subscribe to all admin Firestore collections (no composite indexes needed)
  useEffect(() => {
    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      (snap) => {
        const list: Order[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Order, 'id'>),
        }));

        list.sort(
          (a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt)
        );

        if (!ordersInitializedRef.current) {
          list.forEach((o) => seenOrderIdsRef.current.add(o.id));
          ordersInitializedRef.current = true;
        } else {
          const freshPending = list.filter(
            (o) => !seenOrderIdsRef.current.has(o.id) && o.status === 'Pending'
          );
          list.forEach((o) => seenOrderIdsRef.current.add(o.id));

          if (freshPending.length > 0) {
            if (soundEnabledRef.current && isAudioUnlocked()) {
              playNewOrderChime();
            }
            const newest = freshPending[0];
            setNewOrderAlert(
              `${formatOrderId(newest.orderId, newest.id)} · ${newest.customerName}`
            );
          }
        }

        setOrders(list);
        setOrdersLoading(false);
      },
      () => {
        setOrdersLoading(false);
      }
    );

    const unsubProducts = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        const list: Product[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Product, 'id'>),
        }));
        list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setProducts(list);
        setProductsLoading(false);
      },
      () => {
        setProductsLoading(false);
      }
    );

    const unsubCategories = onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        const list: Category[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Category, 'id'>),
        }));
        setCategories(list);
      }
    );

    const unsubCoupons = onSnapshot(collection(db, 'coupons'), (snap) => {
      const list: Coupon[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Coupon, 'id'>),
      }));
      setCoupons(list);
    });

    const unsubStaff = onSnapshot(
      query(collection(db, 'users'), where('role', '==', 'delivery')),
      (snap) => {
        const list: UserProfile[] = snap.docs.map((d) => ({
          uid: d.id,
          ...(d.data() as Omit<UserProfile, 'uid'>),
        }));
        setDeliveryStaff(list);
      }
    );

    const unsubSettings = onSnapshot(doc(db, 'settings', 'store'), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<StoreSettings>;
        const deliveryFee = Number(
          data.deliveryFee ?? data.deliveryCharge ?? DEFAULT_STORE_SETTINGS.deliveryFee
        );
        const freeDeliveryMin = Number(
          data.freeDeliveryMin ??
            data.freeDeliveryMinOrder ??
            DEFAULT_STORE_SETTINGS.freeDeliveryMin
        );
        const storeStatusOverride =
          data.storeStatusOverride === 'open' ||
          data.storeStatusOverride === 'closed' ||
          data.storeStatusOverride === 'auto'
            ? data.storeStatusOverride
            : data.isStoreOpen === false
              ? 'closed'
              : 'auto';

        setStoreSettings({
          ...DEFAULT_STORE_SETTINGS,
          ...data,
          deliveryFee,
          deliveryCharge: deliveryFee,
          freeDeliveryMin,
          freeDeliveryMinOrder: freeDeliveryMin,
          minOrderValue: Number(data.minOrderValue ?? 0),
          openingTime: data.openingTime || DEFAULT_STORE_SETTINGS.openingTime,
          closingTime: data.closingTime || DEFAULT_STORE_SETTINGS.closingTime,
          storeStatusOverride,
          isStoreOpen:
            storeStatusOverride === 'closed' ? false : (data.isStoreOpen ?? true),
          deliveryAreas: Array.isArray(data.deliveryAreas)
            ? data.deliveryAreas
            : [],
        });
      }
    });

    return () => {
      unsubOrders();
      unsubProducts();
      unsubCategories();
      unsubCoupons();
      unsubStaff();
      unsubSettings();
    };
  }, []);

  const pendingCount = useMemo(
    () => orders.filter((o) => o.status === 'Pending').length,
    [orders]
  );

  const navItems: Array<{
    id: AdminTab;
    label: string;
    shortLabel: string;
    icon: typeof ClipboardList;
    badge?: number;
  }> = [
    {
      id: 'orders',
      label: t('navOrders'),
      shortLabel: t('navOrdersShort'),
      icon: ClipboardList,
      badge: pendingCount,
    },
    {
      id: 'products',
      label: t('navProducts'),
      shortLabel: t('navProductsShort'),
      icon: Package,
    },
    {
      id: 'coupons',
      label: t('navCoupons'),
      shortLabel: t('navCouponsShort'),
      icon: Tag,
    },
    {
      id: 'staff',
      label: t('navStaff'),
      shortLabel: t('navStaffShort'),
      icon: Settings,
    },
  ];

  const activeTitle =
    navItems.find((item) => item.id === activeTab)?.label || t('navOrders');

  const showAudioUnlockBanner =
    soundEnabled && !audioUnlocked && !soundPromptDismissed;

  return (
    <div className="min-h-[100dvh] bg-[#f8fafc] text-slate-900">
      {/* DESKTOP FIXED LEFT SIDEBAR (>= 768px) */}
      <aside className="hidden md:flex md:flex-col fixed inset-y-0 left-0 w-60 bg-[#0c5273] text-white z-30">
        <div className="flex h-14 items-center gap-2.5 px-4 border-b border-white/10">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0078ad]">
            <Store className="h-4.5 w-4.5 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold leading-tight truncate">
              {t('brandName')}
            </p>
            <p className="text-xs text-white/75 truncate">{t('adminRole')}</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0078ad] text-white'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="min-w-[22px] rounded-full bg-[#dc2626] px-1.5 py-0.5 text-center text-xs font-bold leading-none text-white tabular-nums">
                    {item.badge > 99
                      ? `${formatCount(99, lang)}+`
                      : formatCount(item.badge, lang)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3 space-y-2">
          <div className="px-2">
            <p className="text-xs font-semibold text-white truncate">
              {userProfile.name}
            </p>
            {userProfile.email && (
              <p className="text-[11px] text-white/70 truncate">
                {userProfile.email}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(true)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-white/90 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>{t('signOut')}</span>
          </button>
          <p className="px-3 text-[10px] font-mono text-white/60 tracking-wide">
            Build: {APP_BUILD_TAG}
          </p>
        </div>
      </aside>

      {/* MOBILE FIXED EDGE-TO-EDGE SLIM HEADER (48px + safe-area top inset, < 768px) */}
      <header className="fixed top-0 inset-x-0 z-30 bg-[#0078ad] pt-[env(safe-area-inset-top)] text-white shadow-xs md:hidden">
        <div className="flex h-12 items-center justify-between px-3">
          <div className="flex items-center gap-2 min-w-0">
            <Store className="h-4.5 w-4.5 shrink-0" />
            <div className="min-w-0 leading-tight">
              <span className="block text-[16px] font-bold leading-tight tracking-tight truncate">
                {t('brandName')}
              </span>
              <span className="block text-[9px] font-mono text-white/80 leading-none tracking-wide">
                Build: {APP_BUILD_TAG}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void toggleSound()}
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                soundEnabled
                  ? 'bg-emerald-500 text-white active:bg-emerald-600'
                  : 'bg-white/15 text-white/80 active:bg-white/25'
              }`}
              aria-label={
                soundEnabled ? t('soundToggleAriaOn') : t('soundToggleAriaOff')
              }
              aria-pressed={soundEnabled}
            >
              {soundEnabled ? (
                <Volume2 className="h-4.5 w-4.5" />
              ) : (
                <VolumeX className="h-4.5 w-4.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
              aria-label={
                lang === 'bn' ? t('switchToEnglish') : t('switchToBengali')
              }
              className="inline-flex h-[30px] min-w-[56px] items-center justify-center gap-1 rounded-lg bg-[#0c5273] px-1.5 text-[11px] font-bold text-white whitespace-nowrap active:bg-slate-800"
            >
              <span
                className={
                  lang === 'bn'
                    ? 'rounded bg-white px-1 py-0.5 text-[#0078ad] leading-none'
                    : 'text-white/75 leading-none'
                }
              >
                বাং
              </span>
              <span className="text-white/40 font-normal leading-none">|</span>
              <span
                className={
                  lang === 'en'
                    ? 'rounded bg-white px-1 py-0.5 text-[#0078ad] leading-none'
                    : 'text-white/75 leading-none'
                }
              >
                EN
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT SHELL */}
      <div className="pt-[calc(3rem+env(safe-area-inset-top))] md:pt-0 md:pl-60 flex flex-col min-h-[100dvh]">
        {/* DESKTOP TOP STATUS BAR (>= 768px) */}
        <header className="hidden md:flex sticky top-0 z-20 h-12 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6">
          <h1 className="text-base font-bold text-slate-900 whitespace-nowrap">
            {activeTitle}
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void toggleSound()}
              aria-label={
                soundEnabled ? t('soundToggleAriaOn') : t('soundToggleAriaOff')
              }
              aria-pressed={soundEnabled}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                soundEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-[#15803d] hover:bg-emerald-100'
                  : 'border-slate-300 bg-slate-100 text-[#475569] hover:bg-slate-200'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>{soundEnabled ? t('soundOn') : t('soundOff')}</span>
            </button>

            <div className="inline-flex h-8 items-center rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap leading-none ${
                  lang === 'bn'
                    ? 'bg-white text-[#0078ad] shadow-xs'
                    : 'text-[#475569] hover:text-slate-900'
                }`}
              >
                বাং
              </button>
              <span className="px-0.5 text-slate-300 font-normal select-none">|</span>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap leading-none ${
                  lang === 'en'
                    ? 'bg-white text-[#0078ad] shadow-xs'
                    : 'text-[#475569] hover:text-slate-900'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </header>

        {/* One-time Audio Unlock Prompt (Browser / WebView Autoplay Policy) */}
        {showAudioUnlockBanner && (
          <div className="px-3 pt-2.5 md:px-6 md:pt-4">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-[#0c5273]">
              <button
                type="button"
                onClick={() => void handleEnableSoundTap()}
                className="flex flex-1 min-h-[40px] md:min-h-0 items-center gap-2 text-left"
              >
                <Volume2 className="h-4 w-4 shrink-0 text-[#0078ad]" />
                <span>{t('enableSoundPrompt')}</span>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleEnableSoundTap()}
                  className="min-h-[36px] md:min-h-0 rounded-lg bg-[#0078ad] px-3 py-1.5 text-xs font-bold text-white active:bg-[#0c5273] whitespace-nowrap"
                >
                  {t('enableSoundBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => setSoundPromptDismissed(true)}
                  className="flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:h-8 md:w-8 items-center justify-center rounded-lg text-slate-500 active:bg-sky-100"
                  aria-label={t('dismiss')}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* New Order Toast Banner */}
        {newOrderAlert && (
          <div className="px-3 pt-2.5 md:px-6 md:pt-4">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="h-4 w-4 shrink-0 text-[#d97706]" />
                <span className="truncate">
                  {t('newOrderToast')} — {newOrderAlert}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {activeTab !== 'orders' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('orders');
                      setNewOrderAlert(null);
                    }}
                    className="min-h-[36px] md:min-h-0 rounded-md bg-[#d97706] px-2.5 py-1 text-xs font-bold text-white"
                  >
                    {t('navOrdersShort')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNewOrderAlert(null)}
                  className="flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:h-8 md:w-8 items-center justify-center rounded-lg text-amber-800 active:bg-amber-100"
                  aria-label={t('dismiss')}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Active Tab Viewport with safe-area bottom clearance */}
        <main className="flex-1 px-2.5 pt-1.5 pb-[calc(5rem+env(safe-area-inset-bottom))] md:px-6 md:py-5 md:pb-6">
          {activeTab === 'orders' && (
            <OrdersTab
              orders={orders}
              deliveryStaff={deliveryStaff}
              storeSettings={storeSettings}
              loading={ordersLoading}
              onNotify={showToast}
            />
          )}
          {activeTab === 'products' && (
            <ProductsTab
              products={products}
              categories={categories}
              loading={productsLoading}
              onNotify={showToast}
            />
          )}
          {activeTab === 'coupons' && (
            <CouponsCategoriesTab
              coupons={coupons}
              categories={categories}
              onNotify={showToast}
            />
          )}
          {activeTab === 'staff' && (
            <StaffSettingsTab
              deliveryStaff={deliveryStaff}
              storeSettings={storeSettings}
              userProfile={userProfile}
              onRequestLogout={() => setLogoutConfirmOpen(true)}
              onNotify={showToast}
            />
          )}
        </main>
      </div>

      {/* Action Feedback Toast */}
      {toast && (
        <div className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] md:bottom-5 right-3 md:right-5 z-50 rounded-lg bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* MOBILE NATIVE-STYLE FIXED BOTTOM NAVIGATION BAR WITH SAFE-AREA BOTTOM INSET (< 768px) */}
      <nav
        aria-label={t('brandName')}
        className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-40 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid grid-cols-4 h-14">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#0078ad]' : 'text-[#475569]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-3 h-0.5 rounded-b-full bg-[#0078ad]"
                  />
                )}
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-3 min-w-[18px] rounded-full bg-[#dc2626] px-1 text-center text-[10px] font-bold leading-4 text-white tabular-nums">
                      {item.badge > 99
                        ? `${formatCount(99, lang)}+`
                        : formatCount(item.badge, lang)}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-semibold leading-tight whitespace-nowrap truncate max-w-full px-1">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Custom In-App Logout Confirmation Modal (No window.confirm) */}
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
