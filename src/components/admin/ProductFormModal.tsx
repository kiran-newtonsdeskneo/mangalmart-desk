import React, { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  ImagePlus,
  Loader2,
  Package,
  Save,
  ScanBarcode,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_UPLOAD_PRESET,
  db,
} from '../../firebase';
import { useBackButton } from '../../hooks/useBackButton';
import { useLang } from '../../i18n';
import {
  DEFAULT_CATEGORIES,
  type Category,
  type Product,
  type ProductDeal,
} from '../../types';
import { formatCount } from '../../utils/format';
import { playScanSuccessBeep } from '../../utils/sound';
import BarcodeScanner from '../BarcodeScanner';

interface ProductFormModalProps {
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

export default function ProductFormModal({
  product,
  categories,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const { lang, t } = useLang();

  useBackButton(true, onClose, `product-form-${product?.id || 'new'}`);

  const categoryOptions = useMemo(() => {
    const names = new Set<string>();
    categories.forEach((c) => {
      if (c.name) names.add(c.name);
    });
    DEFAULT_CATEGORIES.forEach((c) => names.add(c.name));
    if (product?.category) names.add(product.category);
    return Array.from(names);
  }, [categories, product]);

  const [name, setName] = useState(product?.name || '');
  const [nameEn, setNameEn] = useState(product?.nameEn || '');
  const [category, setCategory] = useState(
    product?.category || categoryOptions[0] || ''
  );
  const [variant, setVariant] = useState(
    product?.variant || product?.unit || ''
  );
  const [price, setPrice] = useState(product ? String(product.price) : '');
  const [mrp, setMrp] = useState(product ? String(product.mrp) : '');
  const [stock, setStock] = useState(product ? String(product.stock) : '10');
  const [barcode, setBarcode] = useState(product?.barcode || '');
  const [isLoose, setIsLoose] = useState(Boolean(product?.isLoose));
  const [featured, setFeatured] = useState(Boolean(product?.featured));
  const [description, setDescription] = useState(product?.description || '');
  const [image, setImage] = useState(product?.image || '');

  // Deal item state
  const existingDeal = product?.deal;
  const [isDealItem, setIsDealItem] = useState(
    Boolean(existingDeal?.enabled || existingDeal?.type === 'unlock_item')
  );
  const [dealActive, setDealActive] = useState(
    existingDeal ? Boolean(existingDeal.enabled) : true
  );
  const [dealPrice, setDealPrice] = useState(
    existingDeal !== undefined && existingDeal !== null
      ? String(existingDeal.dealPrice ?? 0)
      : '0'
  );
  const [minCartValue, setMinCartValue] = useState(
    existingDeal !== undefined && existingDeal !== null
      ? String(existingDeal.minCartValue ?? 299)
      : '299'
  );
  const [maxQtyPerOrder, setMaxQtyPerOrder] = useState(
    existingDeal !== undefined && existingDeal !== null
      ? String(existingDeal.maxQtyPerOrder ?? 1)
      : '1'
  );
  const [startsAt, setStartsAt] = useState(existingDeal?.startsAt || '');
  const [endsAt, setEndsAt] = useState(existingDeal?.endsAt || '');
  const [stockLimit, setStockLimit] = useState(
    existingDeal?.stockLimit !== undefined && existingDeal?.stockLimit !== null
      ? String(existingDeal.stockLimit)
      : ''
  );

  const [showScanner, setShowScanner] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [imgBroken, setImgBroken] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const discountPercent = useMemo(() => {
    const p = Number(price);
    const m = Number(mrp);
    if (!Number.isFinite(p) || !Number.isFinite(m) || m <= 0 || p >= m) {
      return 0;
    }
    return Math.round(((m - p) / m) * 100);
  }, [price, mrp]);

  const priceAboveMrpWarning = useMemo(() => {
    const p = Number(price);
    const m = Number(mrp);
    return Number.isFinite(p) && Number.isFinite(m) && m > 0 && p > m;
  }, [price, mrp]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadError(null);
    setImgBroken(false);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
        {
          method: 'POST',
          body: formData,
        }
      );

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      const data = (await response.json()) as { secure_url?: string };
      if (!data.secure_url) {
        throw new Error('No secure_url returned');
      }
      setImage(data.secure_url);
    } catch {
      setUploadError(t('actionError'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedBn = name.trim();
    const trimmedEn = nameEn.trim();
    const trimmedVariant = variant.trim();

    if (!trimmedBn && !trimmedEn) {
      setError(t('errNameRequired'));
      return;
    }

    if (!category || !trimmedVariant) {
      setError(t('errVariantRequired'));
      return;
    }

    const parsedDealPrice = Number(dealPrice === '' ? 0 : dealPrice);
    const parsedMinCart = Number(minCartValue === '' ? 0 : minCartValue);
    const parsedMaxQty = Math.max(1, Math.floor(Number(maxQtyPerOrder || 1)));
    const parsedStockLimit =
      stockLimit.trim() !== '' ? Math.max(0, Math.floor(Number(stockLimit))) : null;

    if (isDealItem) {
      if (
        !Number.isFinite(parsedDealPrice) ||
        parsedDealPrice < 0 ||
        !Number.isFinite(parsedMinCart) ||
        parsedMinCart < 0
      ) {
        setError(t('errDealInvalid'));
        return;
      }
    }

    const rawPrice = price.trim() === '' && isDealItem ? String(parsedDealPrice) : price;
    const numPrice = Number(rawPrice);
    const numMrp = Number(mrp.trim() === '' ? rawPrice : mrp);
    const numStock = Math.max(0, Math.floor(Number(stock || 0)));

    if (!isDealItem && (!Number.isFinite(numPrice) || numPrice <= 0)) {
      setError(t('errNormalPriceZero'));
      return;
    }

    if (isDealItem && (!Number.isFinite(numPrice) || numPrice < 0)) {
      setError(t('errDealInvalid'));
      return;
    }

    const dealPayload: ProductDeal | null = isDealItem
      ? {
          enabled: dealActive,
          type: 'unlock_item',
          dealPrice: parsedDealPrice,
          minCartValue: parsedMinCart,
          maxQtyPerOrder: parsedMaxQty,
          startsAt: startsAt.trim() ? startsAt.trim() : null,
          endsAt: endsAt.trim() ? endsAt.trim() : null,
          stockLimit: parsedStockLimit,
        }
      : null;

    setSaving(true);
    try {
      const payload = {
        name: trimmedBn || trimmedEn,
        nameEn: trimmedEn || trimmedBn,
        category,
        variant: trimmedVariant,
        price: numPrice,
        mrp: Number.isFinite(numMrp) && numMrp > 0 ? numMrp : numPrice,
        stock: Number.isFinite(numStock) ? numStock : 0,
        barcode: barcode.trim(),
        isLoose,
        featured,
        description: description.trim(),
        image: image.trim(),
        deal: dealPayload,
        updatedAt: serverTimestamp(),
      };

      if (product) {
        await updateDoc(doc(db, 'products', product.id), payload);
      } else {
        await addDoc(collection(db, 'products'), payload);
      }

      onSaved(t('savedSuccess'));
      onClose();
    } catch {
      setError(t('actionError'));
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-900/55 md:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92dvh] w-full md:max-w-lg flex-col rounded-t-2xl md:rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        {/* Sticky Header */}
        <div className="shrink-0 flex items-center justify-between bg-[#0078ad] px-4 py-3 text-white">
          <h2 className="text-sm md:text-base font-bold">
            {product ? t('editProduct') : t('addProduct')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:h-9 md:w-9 items-center justify-center rounded-lg bg-white/15 text-white active:bg-white/25 md:hover:bg-white/25"
            aria-label={t('close')}
          >
            <X className="h-5 w-5 md:h-4 md:w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form
          id="product-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 overflow-y-auto overscroll-contain p-3.5 md:p-4 space-y-3"
        >
          {/* Image Upload & Preview */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              {t('prodImage')}
            </label>
            <div className="flex items-center gap-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
                {image && !imgBroken ? (
                  <img
                    src={image}
                    alt={name || nameEn || t('prodImage')}
                    referrerPolicy="no-referrer"
                    onError={() => setImgBroken(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Package className="h-6 w-6 text-slate-300" />
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <label
                  className={`inline-flex min-h-[44px] md:min-h-0 md:h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0078ad] px-3 text-xs font-semibold text-white active:bg-[#0c5273] md:hover:bg-[#0c5273] ${
                    uploading ? 'pointer-events-none opacity-65' : ''
                  }`}
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ImagePlus className="h-4 w-4" />
                  )}
                  <span>
                    {uploading ? t('uploadingImage') : t('uploadImageBtn')}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>

                <input
                  type="url"
                  value={image}
                  onChange={(e) => {
                    setImage(e.target.value);
                    setImgBroken(false);
                  }}
                  placeholder={t('imageUrlPlaceholder')}
                  className="h-10 md:h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#0078ad] focus:outline-none"
                />
              </div>
            </div>
            {uploadError && (
              <p className="mt-1.5 text-xs font-medium text-[#dc2626]">
                {uploadError}
              </p>
            )}
          </div>

          {/* Bilingual Names */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('prodNameBn')}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('prodNameEn')}
                </label>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
                />
              </div>
            </div>
            <p className="text-[11px] text-[#475569]">{t('prodNamesHint')}</p>
          </div>

          {/* Category & Unit/Weight */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('prodCategory')}
              </label>
              <select
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('prodVariant')}
              </label>
              <input
                type="text"
                required
                value={variant}
                onChange={(e) => setVariant(e.target.value)}
                placeholder={t('prodVariantPlaceholder')}
                className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
              />
            </div>
          </div>

          {/* Price, MRP & Stock */}
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('prodPrice')}
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 tabular-nums focus:border-[#0078ad] focus:outline-none"
                />
              </div>
              <div>
                <label className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>{t('prodMrp')}</span>
                  {discountPercent > 0 && (
                    <span className="text-[11px] font-bold text-[#15803d] tabular-nums">
                      {formatCount(discountPercent, lang)}% {t('offLabel')}
                    </span>
                  )}
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={mrp}
                  onChange={(e) => setMrp(e.target.value)}
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 tabular-nums focus:border-[#0078ad] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('prodStock')}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 tabular-nums focus:border-[#0078ad] focus:outline-none"
                />
              </div>
            </div>

            {priceAboveMrpWarning && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#d97706]" />
                <span>{t('warnPriceAboveMrp')}</span>
              </div>
            )}
          </div>

          {/* Deal Item Setup (Unlock at cart value) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isDealItem}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIsDealItem(checked);
                  if (checked && !existingDeal) {
                    setDealActive(true);
                    if (price.trim() === '') setPrice('0');
                  }
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0078ad] focus:ring-[#0078ad]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#0078ad] shrink-0" />
                  <span className="text-xs font-bold text-slate-900">
                    {t('dealToggleLabel')}
                  </span>
                </div>
                <p className="text-[11px] text-[#475569] mt-0.5">
                  {t('dealToggleSub')}
                </p>
              </div>
            </label>

            {isDealItem && (
              <div className="space-y-2.5 border-t border-slate-200 pt-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    {t('dealActiveToggle')}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dealActive}
                    onClick={() => setDealActive((prev) => !prev)}
                    className={`min-h-[36px] md:min-h-0 md:h-8 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      dealActive
                        ? 'border-emerald-200 bg-emerald-50 text-[#15803d]'
                        : 'border-slate-300 bg-white text-[#475569]'
                    }`}
                  >
                    {dealActive ? t('activeLabel') : t('inactiveLabel')}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      {t('dealPriceLabel')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={dealPrice}
                      onChange={(e) => setDealPrice(e.target.value)}
                      className="h-10 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      {t('dealMinCartLabel')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      required={isDealItem}
                      value={minCartValue}
                      onChange={(e) => setMinCartValue(e.target.value)}
                      className="h-10 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      {t('dealMaxQtyLabel')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={maxQtyPerOrder}
                      onChange={(e) => setMaxQtyPerOrder(e.target.value)}
                      className="h-10 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      {t('dealStockLimitLabel')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={stockLimit}
                      onChange={(e) => setStockLimit(e.target.value)}
                      placeholder="—"
                      className="h-10 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      {t('dealStartsAtLabel')}
                    </label>
                    <input
                      type="date"
                      value={startsAt}
                      onChange={(e) => setStartsAt(e.target.value)}
                      className="h-10 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      {t('dealEndsAtLabel')}
                    </label>
                    <input
                      type="date"
                      value={endsAt}
                      onChange={(e) => setEndsAt(e.target.value)}
                      className="h-10 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Barcode with 1-tap Camera Scanner */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              {t('prodBarcode')}
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <ScanBarcode className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="8901234567890"
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs font-mono text-slate-900 focus:border-[#0078ad] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowScanner((prev) => !prev)}
                className={`inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  showScanner
                    ? 'bg-slate-200 text-slate-800'
                    : 'bg-[#0c5273] text-white active:bg-[#0078ad] md:hover:bg-[#0078ad]'
                }`}
              >
                <Camera className="h-4 w-4" />
                <span>{showScanner ? t('close') : t('scanWithCamera')}</span>
              </button>
            </div>

            {showScanner && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                <BarcodeScanner
                  autoStart
                  compact
                  stopAfterScan
                  onScan={(code) => {
                    setBarcode(code);
                    playScanSuccessBeep();
                    setShowScanner(false);
                  }}
                />
              </div>
            )}
          </div>

          {/* Checkboxes */}
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex min-h-[44px] md:min-h-0 items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isLoose}
                onChange={(e) => setIsLoose(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0078ad] focus:ring-[#0078ad]"
              />
              <span>{t('prodIsLoose')}</span>
            </label>

            <label className="inline-flex min-h-[44px] md:min-h-0 items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0078ad] focus:ring-[#0078ad]"
              />
              <span>{t('prodFeatured')}</span>
            </label>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t('prodDesc')}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#dc2626]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </form>

        {/* Sticky Footer */}
        <div className="shrink-0 flex items-center justify-end gap-2 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="min-h-[44px] md:min-h-0 md:h-10 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 active:bg-slate-50 md:hover:bg-slate-50"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            form="product-form"
            disabled={saving || uploading}
            className="inline-flex min-h-[44px] md:min-h-0 md:h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg bg-[#0078ad] px-4 text-xs font-bold text-white active:bg-[#0c5273] md:hover:bg-[#0c5273] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? t('saving') : t('save')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
