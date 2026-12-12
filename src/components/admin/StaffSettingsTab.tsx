import React, { useEffect, useState } from 'react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import {
  Clock,
  Edit3,
  LogOut,
  MapPin,
  Plus,
  Save,
  Settings,
  Store,
  UserCircle2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { db } from '../../firebase';
import { useLang } from '../../i18n';
import {
  APP_BUILD_TAG,
  type StoreSettings,
  type StoreStatusOverride,
  type UserProfile,
} from '../../types';
import { formatCount, formatPhone } from '../../utils/format';

interface StaffSettingsTabProps {
  deliveryStaff: UserProfile[];
  storeSettings: StoreSettings;
  userProfile: UserProfile;
  onRequestLogout: () => void;
  onNotify: (msg: string) => void;
}

export default function StaffSettingsTab({
  deliveryStaff,
  storeSettings,
  userProfile,
  onRequestLogout,
  onNotify,
}: StaffSettingsTabProps) {
  const { lang, t } = useLang();

  const [uid, setUid] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffActive, setStaffActive] = useState(true);
  const [savingStaff, setSavingStaff] = useState(false);

  const [form, setForm] = useState<StoreSettings>(storeSettings);
  const [newArea, setNewArea] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setForm(storeSettings);
  }, [storeSettings]);

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUid = uid.trim();
    const cleanName = staffName.trim();
    if (!cleanUid || !cleanName) return;

    setSavingStaff(true);
    try {
      await setDoc(
        doc(db, 'users', cleanUid),
        {
          name: cleanName,
          email: staffEmail.trim(),
          phone: staffPhone.trim(),
          role: 'delivery',
          active: staffActive,
        },
        { merge: true }
      );
      setUid('');
      setStaffName('');
      setStaffEmail('');
      setStaffPhone('');
      setStaffActive(true);
      onNotify(t('savedSuccess'));
    } catch {
      onNotify(t('actionError'));
    } finally {
      setSavingStaff(false);
    }
  };

  const handleEditPartner = (partner: UserProfile) => {
    setUid(partner.uid);
    setStaffName(partner.name || '');
    setStaffEmail(partner.email || '');
    setStaffPhone(partner.phone || '');
    setStaffActive(partner.active !== false);
  };

  const handleTogglePartnerActive = async (partner: UserProfile) => {
    try {
      await updateDoc(doc(db, 'users', partner.uid), {
        active: partner.active === false,
      });
    } catch {
      onNotify(t('actionError'));
    }
  };

  const handleAddArea = () => {
    const clean = newArea.trim();
    if (!clean) return;
    if (form.deliveryAreas.includes(clean)) {
      setNewArea('');
      return;
    }
    setForm((prev) => ({
      ...prev,
      deliveryAreas: [...prev.deliveryAreas, clean],
    }));
    setNewArea('');
  };

  const handleRemoveArea = (area: string) => {
    setForm((prev) => ({
      ...prev,
      deliveryAreas: prev.deliveryAreas.filter((a) => a !== area),
    }));
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const deliveryFee = Math.max(
        0,
        Number(form.deliveryFee ?? form.deliveryCharge ?? 0)
      );
      const freeDeliveryMin = Math.max(
        0,
        Number(form.freeDeliveryMin ?? form.freeDeliveryMinOrder ?? 0)
      );
      const minOrderValue = Math.max(0, Number(form.minOrderValue || 0));
      const storeStatusOverride: StoreStatusOverride =
        form.storeStatusOverride || 'auto';
      const isStoreOpen = storeStatusOverride === 'closed' ? false : true;

      await setDoc(
        doc(db, 'settings', 'store'),
        {
          storeName: form.storeName.trim(),
          storeAddress: form.storeAddress.trim(),
          storeMapsUrl: form.storeMapsUrl.trim(),
          deliveryAreas: form.deliveryAreas,
          freeDeliveryMin,
          freeDeliveryMinOrder: freeDeliveryMin,
          deliveryFee,
          deliveryCharge: deliveryFee,
          minOrderValue,
          openingTime: form.openingTime || '08:00',
          closingTime: form.closingTime || '21:00',
          storeStatusOverride,
          isStoreOpen,
          sameDayCutoffHour: Math.min(
            23,
            Math.max(0, Number(form.sameDayCutoffHour || 0))
          ),
          appsScriptUrl: form.appsScriptUrl.trim(),
        },
        { merge: true }
      );
      onNotify(t('settingsSaved'));
    } catch {
      onNotify(t('actionError'));
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 md:gap-4 items-start">
      {/* Delivery Staff Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-3 md:p-4 space-y-3 md:space-y-4">
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#0078ad]" />
            <h2 className="text-sm md:text-base font-bold text-slate-900">
              {t('staffTitle')}
            </h2>
          </div>
          <span className="text-xs font-semibold text-[#475569] tabular-nums">
            {formatCount(deliveryStaff.length, lang)}
          </span>
        </div>

        <form onSubmit={handleSavePartner} className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-700">
            {t('addDeliveryPartner')}
          </p>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              {t('firebaseUid')}
            </label>
            <input
              type="text"
              required
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              placeholder={t('firebaseUidPlaceholder')}
              className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono text-slate-900 focus:border-[#0078ad] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t('staffName')}
              </label>
              <input
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t('staffPhone')}
              </label>
              <input
                type="tel"
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value)}
                className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              {t('staffEmail')}
            </label>
            <input
              type="email"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex min-h-[44px] md:min-h-0 items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={staffActive}
                onChange={(e) => setStaffActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0078ad]"
              />
              <span>{t('activeLabel')}</span>
            </label>

            <button
              type="submit"
              disabled={savingStaff}
              className="inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center gap-1.5 rounded-lg bg-[#0078ad] px-3.5 text-xs font-bold text-white active:bg-[#0c5273] md:hover:bg-[#0c5273] disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              <span>{savingStaff ? t('saving') : t('savePartner')}</span>
            </button>
          </div>
        </form>

        {/* Staff List */}
        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {deliveryStaff.length === 0 ? (
            <p className="py-5 text-center text-[13px] text-[#475569]">
              {t('noStaff')}
            </p>
          ) : (
            deliveryStaff.map((member) => {
              const isActive = member.active !== false;
              return (
                <div
                  key={member.uid}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {member.name}
                    </p>
                    <p className="text-[13px] text-[#475569] truncate tabular-nums">
                      {[
                        member.phone ? formatPhone(member.phone, lang) : '',
                        member.email,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 truncate">
                      {t('uidPrefix')} {member.uid}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePartnerActive(member)}
                      className={`min-h-[44px] md:min-h-0 md:h-8 rounded-lg border px-2.5 text-xs md:text-[11px] font-semibold transition-colors ${
                        isActive
                          ? 'border-emerald-200 bg-emerald-50 text-[#15803d]'
                          : 'border-slate-200 bg-slate-50 text-[#475569]'
                      }`}
                    >
                      {isActive ? t('activeLabel') : t('inactiveLabel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditPartner(member)}
                      className="flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:h-8 md:w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 active:bg-slate-50 md:hover:bg-slate-50"
                      aria-label={t('editPartnerAria')}
                    >
                      <Edit3 className="h-4 w-4 md:h-3.5 md:w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Store Settings Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-3 md:p-4 space-y-3 md:space-y-4">
        <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
          <Settings className="h-4 w-4 text-[#0078ad]" />
          <h2 className="text-sm md:text-base font-bold text-slate-900">
            {t('settingsTitle')}
          </h2>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              {t('storeName')}
            </label>
            <input
              type="text"
              value={form.storeName}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, storeName: e.target.value }))
              }
              className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              {t('storeAddress')}
            </label>
            <textarea
              rows={2}
              value={form.storeAddress}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, storeAddress: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              {t('storeMapsUrl')}
            </label>
            <input
              type="url"
              value={form.storeMapsUrl}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, storeMapsUrl: e.target.value }))
              }
              placeholder="https://maps.google.com/..."
              className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
            />
          </div>

          {/* Delivery Areas Interactive List */}
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              {t('deliveryAreas')}
            </label>
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <MapPin className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={newArea}
                  onChange={(e) => setNewArea(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddArea();
                    }
                  }}
                  placeholder={t('addAreaPlaceholder')}
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleAddArea}
                className="inline-flex min-h-[44px] md:min-h-0 md:h-9 items-center gap-1 rounded-lg bg-slate-800 px-3 text-xs font-semibold text-white active:bg-slate-900 md:hover:bg-slate-900 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('addBtn')}</span>
              </button>
            </div>

            {form.deliveryAreas.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {form.deliveryAreas.map((area) => (
                  <span
                    key={area}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 pl-2.5 pr-1 py-1 text-xs font-medium text-slate-700"
                  >
                    <span>{area}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveArea(area)}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 active:text-[#dc2626] md:hover:text-[#dc2626]"
                      aria-label={`${t('removeAreaAria')} ${area}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Delivery Settings & Store Hours Section */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
            <div className="flex items-center gap-2">
              <Store className="h-4 w-4 text-[#0078ad]" />
              <h3 className="text-xs md:text-sm font-bold text-slate-900">
                {t('deliverySettingsHeading')}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {t('standardDeliveryCharge')}
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.deliveryFee}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setForm((prev) => ({
                      ...prev,
                      deliveryFee: val,
                      deliveryCharge: val,
                    }));
                  }}
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {t('freeDeliveryMin')}
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.freeDeliveryMin}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setForm((prev) => ({
                      ...prev,
                      freeDeliveryMin: val,
                      freeDeliveryMinOrder: val,
                    }));
                  }}
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {t('minOrderValueLabel')}
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.minOrderValue}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      minOrderValue: Number(e.target.value),
                    }))
                  }
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {t('cutoffHour')}
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={form.sameDayCutoffHour}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      sameDayCutoffHour: Number(e.target.value),
                    }))
                  }
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-[#475569] mb-1">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>{t('openingTimeLabel')}</span>
                </label>
                <input
                  type="time"
                  value={form.openingTime}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, openingTime: e.target.value }))
                  }
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-[#475569] mb-1">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>{t('closingTimeLabel')}</span>
                </label>
                <input
                  type="time"
                  value={form.closingTime}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, closingTime: e.target.value }))
                  }
                  className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums text-slate-900 focus:border-[#0078ad] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                {t('storeStatusOverrideLabel')}
              </label>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-200/70 p-1">
                {(
                  [
                    { key: 'auto', label: t('overrideAuto') },
                    { key: 'open', label: t('overrideOpen') },
                    { key: 'closed', label: t('overrideClosed') },
                  ] as const
                ).map((opt) => {
                  const active = form.storeStatusOverride === opt.key;
                  const activeClasses =
                    opt.key === 'closed'
                      ? 'bg-[#dc2626] text-white shadow-xs'
                      : opt.key === 'open'
                        ? 'bg-[#15803d] text-white shadow-xs'
                        : 'bg-white text-[#0078ad] shadow-xs';
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          storeStatusOverride: opt.key,
                          isStoreOpen: opt.key === 'closed' ? false : true,
                        }))
                      }
                      className={`min-h-[42px] md:min-h-0 md:h-8 rounded-md px-2 text-[11px] font-bold transition-colors text-center leading-tight ${
                        active
                          ? activeClasses
                          : 'text-[#475569] active:text-slate-900 md:hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              {t('appsScriptUrl')}
            </label>
            <input
              type="url"
              value={form.appsScriptUrl}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, appsScriptUrl: e.target.value }))
              }
              placeholder="https://script.google.com/macros/s/..."
              className="h-11 md:h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#0078ad] focus:outline-none"
            />
            <p className="mt-1 text-xs leading-relaxed text-[#475569]">
              {t('appsScriptHelp')}
            </p>
          </div>

          <div className="pt-1 flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex min-h-[44px] md:min-h-0 md:h-10 items-center gap-1.5 rounded-lg bg-[#0078ad] px-4 text-xs font-bold text-white active:bg-[#0c5273] md:hover:bg-[#0c5273] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{savingSettings ? t('saving') : t('saveSettings')}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Account Section (Logout with custom in-app confirmation modal) */}
      <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-3 md:p-4 space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <UserCircle2 className="h-4 w-4 text-[#0078ad]" />
          <h2 className="text-sm md:text-base font-bold text-slate-900">
            {t('accountSectionTitle')}
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#475569]">
              {t('signedInAsLabel')} · {t('adminRole')}
            </p>
            <p className="text-sm font-bold text-slate-900 truncate">
              {userProfile.name}
            </p>
            {userProfile.email && (
              <p className="text-xs text-[#475569] truncate">
                {userProfile.email}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onRequestLogout}
            className="inline-flex min-h-[44px] md:min-h-0 md:h-10 items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 text-xs font-bold text-[#dc2626] active:bg-red-100 md:hover:bg-red-100 shrink-0"
          >
            <LogOut className="h-4 w-4" />
            <span>{t('signOut')}</span>
          </button>
        </div>
      </section>

      {/* Visible Live Deployment Verification Marker */}
      <div className="lg:col-span-2 flex items-center justify-center sm:justify-end px-1 pt-0.5">
        <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-mono font-semibold text-slate-500">
          Build: {APP_BUILD_TAG}
        </span>
      </div>
    </div>
  );
}
