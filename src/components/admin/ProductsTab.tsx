import { useMemo, useState } from 'react';
import { deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  Edit3,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { db } from '../../firebase';
import { useLang } from '../../i18n';
import type { Category, Product } from '../../types';
import {
  formatCount,
  formatINR,
  getProductDisplayName,
} from '../../utils/format';
import ConfirmDialog from '../ConfirmDialog';
import ProductFormModal from './ProductFormModal';

interface ProductsTabProps {
  products: Product[];
  categories: Category[];
  loading: boolean;
  onNotify: (msg: string) => void;
}

function ProductThumb({ src, alt }: { src?: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-300">
        <Package className="h-5 w-5" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className="h-11 w-11 shrink-0 rounded-lg border border-slate-200 bg-white object-cover"
    />
  );
}

export default function ProductsTab({
  products,
  categories,
  loading,
  onNotify,
}: ProductsTabProps) {
  const { lang, t } = useLang();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    product: Product | null;
  }>({ open: false, product: null });
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    categories.forEach((c) => c.name && set.add(c.name));
    products.forEach((p) => p.category && set.add(p.category));
    return Array.from(set);
  }, [categories, products]);

  const lowStockCount = useMemo(
    () => products.filter((p) => Number(p.stock ?? 0) <= 5).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) {
        return false;
      }
      if (lowStockOnly && Number(p.stock ?? 0) > 5) {
        return false;
      }
      if (q) {
        const hay = [
          p.name,
          p.nameEn,
          p.barcode,
          p.category,
          p.variant,
          p.unit,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, searchQuery, categoryFilter, lowStockOnly]);

  const updateStock = async (product: Product, nextStock: number) => {
    const safeStock = Math.max(0, Math.floor(nextStock));
    setBusyId(product.id);
    try {
      await updateDoc(doc(db, 'products', product.id), {
        stock: safeStock,
        updatedAt: serverTimestamp(),
      });
    } catch {
      onNotify(t('actionError'));
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await deleteDoc(doc(db, 'products', deleteTarget.id));
      onNotify(t('savedSuccess'));
      setDeleteTarget(null);
    } catch {
      onNotify(t('actionError'));
    } finally {
      setBusyId(null);
    }
  };

  const renderProductBadges = (p: Product) => {
    const isDeal = Boolean(p.deal?.type === 'unlock_item' || p.deal?.enabled);
    const isDealActive = Boolean(p.deal?.enabled);
    const isZeroPriceNonDeal = !isDeal && Number(p.price ?? 0) <= 0;

    if (!isDeal && !isZeroPriceNonDeal) return null;

    return (
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {isDeal && (
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
              isDealActive
                ? 'border-purple-200 bg-purple-50 text-purple-700'
                : 'border-slate-200 bg-slate-100 text-slate-600'
            }`}
          >
            <Sparkles className="h-3 w-3 shrink-0" />
            <span>
              {isDealActive ? t('dealBadge') : t('dealPausedBadge')} ·{' '}
              {Number(p.deal?.dealPrice ?? 0) === 0
                ? t('freeLabel')
                : formatINR(p.deal?.dealPrice ?? 0, lang)}{' '}
              ({t('minCartUnlockShort')} {formatINR(p.deal?.minCartValue ?? 0, lang)})
            </span>
          </span>
        )}
        {isZeroPriceNonDeal && (
          <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-bold text-[#b45309]">
            <AlertTriangle className="h-3 w-3 shrink-0 text-[#d97706]" />
            <span>{t('zeroPriceWarningBadge')}</span>
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-2.5 md:space-y-4">
      {/* Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-2.5 md:p-3 space-y-2 md:space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchProducts')}
              className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0078ad] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setFormModalState({ open: true, product: null })}
            className="inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center justify-center gap-1.5 rounded-lg bg-[#0078ad] px-3.5 text-xs font-semibold text-white active:bg-[#0c5273] md:hover:bg-[#0c5273] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>{t('addProduct')}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <select
            aria-label={t('allCategories')}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[40px] md:min-h-0 md:h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#0078ad] focus:outline-none shrink-0 max-w-[55%]"
          >
            <option value="ALL">
              {t('allCategories')} ({formatCount(products.length, lang)})
            </option>
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setLowStockOnly((prev) => !prev)}
            className={`inline-flex min-h-[40px] md:min-h-0 md:h-8 items-center gap-1.5 rounded-full border px-3 text-xs md:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              lowStockOnly
                ? 'border-[#dc2626] bg-[#dc2626] text-white'
                : 'border-slate-200 bg-white text-[#475569] active:bg-slate-50 md:hover:bg-slate-50'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>
              {t('lowStockFilter')} ({formatCount(lowStockCount, lang)})
            </span>
          </button>
        </div>
      </div>

      {/* Product List */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">
            {t('noProductsFound')}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Compact Card List */}
          <div className="space-y-2 md:hidden">
            {filteredProducts.map((p) => {
              const stockVal = Number(p.stock ?? 0);
              const isOut = stockVal <= 0;
              const isLow = stockVal > 0 && stockVal <= 5;
              const isBusy = busyId === p.id;
              const displayName = getProductDisplayName(p, lang);
              const unitText = p.variant || p.unit || '';

              return (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 space-y-2"
                >
                  <div className="flex items-start gap-2.5">
                    <ProductThumb src={p.image} alt={displayName} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 leading-snug truncate">
                            {displayName}
                          </p>
                          <p className="text-[13px] text-[#475569] truncate">
                            {p.category} · {unitText}
                            {p.barcode ? ` · ${p.barcode}` : ''}
                          </p>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p className="text-sm font-bold text-slate-900">
                            {formatINR(p.price, lang)}
                          </p>
                          {Number(p.mrp) > Number(p.price) && (
                            <p className="text-xs line-through text-slate-400">
                              {formatINR(p.mrp, lang)}
                            </p>
                          )}
                        </div>
                      </div>
                      {renderProductBadges(p)}
                    </div>
                  </div>

                  {/* Inline Stock & Action Bar (44x44px touch targets on mobile) */}
                  <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-1 min-w-0">
                      <button
                        type="button"
                        disabled={isBusy || isOut}
                        onClick={() => updateStock(p, stockVal - 1)}
                        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 active:bg-slate-100 disabled:opacity-40"
                        aria-label={t('decreaseStockAria')}
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span
                        className={`min-w-[28px] text-center text-sm font-bold tabular-nums ${
                          isOut
                            ? 'text-[#dc2626]'
                            : isLow
                              ? 'text-[#d97706]'
                              : 'text-[#15803d]'
                        }`}
                      >
                        {formatCount(stockVal, lang)}
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateStock(p, stockVal + 1)}
                        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 active:bg-slate-100 disabled:opacity-40"
                        aria-label={t('increaseStockAria')}
                      >
                        <Plus className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateStock(p, isOut ? 10 : 0)}
                        className={`ml-0.5 min-h-[44px] rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                          isOut
                            ? 'bg-emerald-50 text-[#15803d] border border-emerald-200'
                            : 'bg-red-50 text-[#dc2626] border border-red-200'
                        }`}
                      >
                        {isOut ? t('restock') : t('stockZero')}
                      </button>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setFormModalState({ open: true, product: p })
                        }
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 active:bg-slate-50"
                        aria-label={t('editProduct')}
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-red-200 text-[#dc2626] active:bg-red-50"
                        aria-label={t('delete')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop High-Density Table */}
          <div className="hidden md:block overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">{t('navProducts')}</th>
                    <th className="py-2.5 px-3">{t('prodCategory')}</th>
                    <th className="py-2.5 px-3 text-right">{t('prodPrice')}</th>
                    <th className="py-2.5 px-3 text-center">{t('inStock')}</th>
                    <th className="py-2.5 px-4 text-right">
                      {t('actionsColumn')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredProducts.map((p) => {
                    const stockVal = Number(p.stock ?? 0);
                    const isOut = stockVal <= 0;
                    const isLow = stockVal > 0 && stockVal <= 5;
                    const isBusy = busyId === p.id;
                    const displayName = getProductDisplayName(p, lang);
                    const secondaryName =
                      lang === 'en'
                        ? p.name !== displayName
                          ? p.name
                          : ''
                        : p.nameEn && p.nameEn !== displayName
                          ? p.nameEn
                          : '';
                    const unitText = p.variant || p.unit || '';

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4">
                          <div className="flex items-start gap-3">
                            <ProductThumb src={p.image} alt={displayName} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="font-bold text-slate-900 truncate max-w-[260px]">
                                  {displayName}
                                </p>
                                {p.featured && (
                                  <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                                )}
                              </div>
                              <p className="text-[13px] text-[#475569] truncate max-w-[300px]">
                                {[secondaryName, unitText, p.barcode]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                              {renderProductBadges(p)}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[#475569] whitespace-nowrap">
                          {p.category}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <p className="font-bold text-slate-900">
                            {formatINR(p.price, lang)}
                          </p>
                          {Number(p.mrp) > Number(p.price) && (
                            <p className="text-xs line-through text-slate-400">
                              {formatINR(p.mrp, lang)}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy || isOut}
                              onClick={() => updateStock(p, stockVal - 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                              aria-label={t('decreaseStockAria')}
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span
                              className={`min-w-[34px] text-center font-bold tabular-nums ${
                                isOut
                                  ? 'text-[#dc2626]'
                                  : isLow
                                    ? 'text-[#d97706]'
                                    : 'text-[#15803d]'
                              }`}
                            >
                              {formatCount(stockVal, lang)}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => updateStock(p, stockVal + 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                              aria-label={t('increaseStockAria')}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => updateStock(p, isOut ? 10 : 0)}
                              className={`ml-1 inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold whitespace-nowrap ${
                                isOut
                                  ? 'border-emerald-200 bg-emerald-50 text-[#15803d] hover:bg-emerald-100'
                                  : 'border-red-200 bg-red-50 text-[#dc2626] hover:bg-red-100'
                              }`}
                            >
                              {isOut && <RotateCcw className="h-3 w-3" />}
                              <span>{isOut ? t('restock') : t('stockZero')}</span>
                            </button>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setFormModalState({ open: true, product: p })
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>{t('editShort')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-white text-[#dc2626] hover:bg-red-50"
                              aria-label={t('delete')}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Add / Edit Modal */}
      {formModalState.open && (
        <ProductFormModal
          product={formModalState.product}
          categories={categories}
          onClose={() => setFormModalState({ open: false, product: null })}
          onSaved={onNotify}
        />
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        title={t('deleteProductTitle')}
        message={t('deleteProductMsg')}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        loading={!!deleteTarget && busyId === deleteTarget.id}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
