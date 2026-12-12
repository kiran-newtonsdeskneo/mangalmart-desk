import React, { useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  FolderPlus,
  Layers,
  Plus,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { db } from '../../firebase';
import { useLang } from '../../i18n';
import {
  DEFAULT_CATEGORIES,
  type Category,
  type Coupon,
  type CouponType,
} from '../../types';
import { formatCount, formatINR } from '../../utils/format';

interface CouponsCategoriesTabProps {
  coupons: Coupon[];
  categories: Category[];
  onNotify: (msg: string) => void;
}

export default function CouponsCategoriesTab({
  coupons,
  categories,
  onNotify,
}: CouponsCategoriesTabProps) {
  const { lang, t } = useLang();

  const [code, setCode] = useState('');
  const [type, setType] = useState<CouponType>('percent');
  const [value, setValue] = useState('10');
  const [minOrder, setMinOrder] = useState('299');
  const [maxDiscount, setMaxDiscount] = useState('100');
  const [active, setActive] = useState(true);
  const [savingCoupon, setSavingCoupon] = useState(false);

  const [catName, setCatName] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [savingCat, setSavingCat] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) return;

    setSavingCoupon(true);
    try {
      await setDoc(doc(db, 'coupons', cleanCode), {
        type,
        value: Number(value || 0),
        minOrder: Number(minOrder || 0),
        maxDiscount: Number(maxDiscount || 0),
        active,
      });
      setCode('');
      onNotify(t('savedSuccess'));
    } catch {
      onNotify(t('actionError'));
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleToggleCoupon = async (coupon: Coupon) => {
    try {
      await updateDoc(doc(db, 'coupons', coupon.id), {
        active: !coupon.active,
      });
    } catch {
      onNotify(t('actionError'));
    }
  };

  const handleDeleteCoupon = async (couponId: string) => {
    try {
      await deleteDoc(doc(db, 'coupons', couponId));
      onNotify(t('savedSuccess'));
    } catch {
      onNotify(t('actionError'));
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = catName.trim();
    if (!cleanName) return;

    setSavingCat(true);
    try {
      await addDoc(collection(db, 'categories'), {
        name: cleanName,
        nameEn: catNameEn.trim(),
      });
      setCatName('');
      setCatNameEn('');
      onNotify(t('savedSuccess'));
    } catch {
      onNotify(t('actionError'));
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'categories', id));
      onNotify(t('savedSuccess'));
    } catch {
      onNotify(t('actionError'));
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      await Promise.all(
        DEFAULT_CATEGORIES.map((cat) =>
          addDoc(collection(db, 'categories'), {
            name: cat.name,
            nameEn: cat.nameEn,
          })
        )
      );
      onNotify(t('savedSuccess'));
    } catch {
      onNotify(t('actionError'));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 md:gap-4 items-start">
      {/* Coupons Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-3 md:p-4 space-y-3 md:space-y-4">
        <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
          <Tag className="h-4 w-4 text-[#0078ad]" />
          <h2 className="text-sm md:text-base font-bold text-slate-900">
            {t('couponsTitle')}
          </h2>
        </div>

        <form onSubmit={handleCreateCoupon} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t('couponCode')}
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="MANGAL10"
                className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono font-bold uppercase text-slate-900 focus:border-[#0078ad] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t('couponType')}
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as CouponType)}
                className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
              >
                <option value="percent">{t('percentType')}</option>
                <option value="flat">{t('flatType')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t('couponValue')}
              </label>
              <input
                type="number"
                required
                min={1}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t('minOrder')}
              </label>
              <input
                type="number"
                min={0}
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t('maxDiscount')}
              </label>
              <input
                type="number"
                min={0}
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex min-h-[44px] md:min-h-0 items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0078ad]"
              />
              <span>{t('activeLabel')}</span>
            </label>

            <button
              type="submit"
              disabled={savingCoupon}
              className="inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center gap-1.5 rounded-lg bg-[#0078ad] px-3.5 text-xs font-bold text-white active:bg-[#0c5273] md:hover:bg-[#0c5273] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>{t('createCoupon')}</span>
            </button>
          </div>
        </form>

        {/* Coupons List */}
        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {coupons.length === 0 ? (
            <p className="py-5 text-center text-[13px] text-[#475569]">
              {t('noCoupons')}
            </p>
          ) : (
            coupons.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {c.id}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        c.active ? 'text-[#15803d]' : 'text-slate-500'
                      }`}
                    >
                      {c.active ? t('activeLabel') : t('inactiveLabel')}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#475569] tabular-nums">
                    {c.type === 'percent'
                      ? `${formatCount(c.value, lang)}%`
                      : formatINR(c.value, lang)}{' '}
                    · {t('minOrderShort')} {formatINR(c.minOrder, lang)}
                    {c.maxDiscount > 0
                      ? ` · ${t('maxDiscountShort')} ${formatINR(c.maxDiscount, lang)}`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleCoupon(c)}
                    className={`min-h-[44px] md:min-h-0 md:h-8 rounded-lg border px-2.5 text-xs md:text-[11px] font-semibold transition-colors ${
                      c.active
                        ? 'border-emerald-200 bg-emerald-50 text-[#15803d] active:bg-emerald-100 md:hover:bg-emerald-100'
                        : 'border-slate-200 bg-slate-50 text-[#475569] active:bg-slate-100 md:hover:bg-slate-100'
                    }`}
                  >
                    {c.active ? t('activeLabel') : t('inactiveLabel')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCoupon(c.id)}
                    className="flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:h-8 md:w-8 items-center justify-center rounded-lg border border-red-200 text-[#dc2626] active:bg-red-50 md:hover:bg-red-50"
                    aria-label={t('delete')}
                  >
                    <Trash2 className="h-4 w-4 md:h-3.5 md:w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Categories Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-3 md:p-4 space-y-3 md:space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#0078ad]" />
            <h2 className="text-sm md:text-base font-bold text-slate-900">
              {t('categoriesTitle')}
            </h2>
          </div>
          <span className="text-xs font-semibold text-[#475569] tabular-nums">
            {formatCount(categories.length, lang)}
          </span>
        </div>

        <form onSubmit={handleAddCategory} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t('catNameBn')}
              </label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="চাল ও ডাল"
                className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t('catNameEn')}
              </label>
              <input
                type="text"
                value={catNameEn}
                onChange={(e) => setCatNameEn(e.target.value)}
                placeholder="Rice & Dal"
                className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingCat}
              className="inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center gap-1.5 rounded-lg bg-[#0078ad] px-3.5 text-xs font-bold text-white active:bg-[#0c5273] md:hover:bg-[#0c5273] disabled:opacity-60"
            >
              <FolderPlus className="h-4 w-4" />
              <span>{t('addCategory')}</span>
            </button>
          </div>
        </form>

        {/* Categories List or 1-Click Seed Button */}
        <div className="border-t border-slate-100 pt-2">
          {categories.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center space-y-3">
              <p className="text-[13px] text-[#475569]">{t('noCategories')}</p>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedDefaults}
                className="inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center gap-1.5 rounded-lg bg-[#15803d] px-4 text-xs font-bold text-white active:bg-emerald-800 md:hover:bg-emerald-800 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {seeding ? t('saving') : t('seedDefaultCategories')}
                </span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {cat.name}
                    </p>
                    {cat.nameEn && (
                      <p className="text-[13px] text-[#475569] truncate">
                        {cat.nameEn}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:h-8 md:w-8 shrink-0 items-center justify-center rounded-lg border border-red-200 text-[#dc2626] active:bg-red-50 md:hover:bg-red-50"
                    aria-label={t('delete')}
                  >
                    <Trash2 className="h-4 w-4 md:h-3.5 md:w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
