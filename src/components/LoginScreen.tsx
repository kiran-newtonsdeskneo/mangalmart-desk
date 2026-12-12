import React, { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { Eye, EyeOff, Lock, Mail, AlertCircle, Store, Globe } from 'lucide-react';
import { auth } from '../firebase';
import { useLang } from '../i18n';

interface LoginScreenProps {
  externalError: string | null;
  onClearExternalError: () => void;
}

export default function LoginScreen({
  externalError,
  onClearExternalError,
}: LoginScreenProps) {
  const { lang, setLang, t } = useLang();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const errorMsg = localError || externalError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearExternalError();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setLocalError(t('invalidCredentials'));
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-email'
      ) {
        setLocalError(t('invalidCredentials'));
      } else if (code === 'auth/network-request-failed') {
        setLocalError(t('networkError'));
      } else if (code === 'auth/too-many-requests') {
        setLocalError(t('tooManyRequests'));
      } else {
        setLocalError(t('loginFailed'));
      }
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#f8fafc] flex flex-col">
      {/* Compact top brand strip with safe-area top inset */}
      <header className="bg-[#0078ad] pt-[env(safe-area-inset-top)] text-white">
        <div className="flex h-12 md:h-14 px-3 md:px-6 items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/15">
              <Store className="h-4 w-4 text-white" />
            </div>
            <span className="text-sm md:text-base font-bold tracking-tight truncate">
              {t('brandName')}
            </span>
          </div>

          {/* Language Toggle (বাংলা | English) */}
          <div className="flex items-center rounded-lg bg-[#0c5273] p-0.5 text-xs font-semibold shrink-0">
            <button
              type="button"
              onClick={() => setLang('bn')}
              className={`min-h-[36px] md:min-h-0 px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                lang === 'bn'
                  ? 'bg-white text-[#0c5273]'
                  : 'text-white/90 active:text-white md:hover:text-white'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`min-h-[36px] md:min-h-0 px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-white text-[#0c5273]'
                  : 'text-white/90 active:text-white md:hover:text-white'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </header>

      {/* Main centered operational login card */}
      <main className="flex-1 flex items-center justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 md:p-7 shadow-sm">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0078ad] text-white">
              <Store className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg md:text-xl font-bold text-slate-900 leading-tight">
                {t('loginTitle')}
              </h1>
              <p className="text-[13px] text-[#475569] mt-0.5">{t('brandSub')}</p>
            </div>
          </div>

          <p className="mt-3 text-[13px] text-[#475569]">{t('loginSubtitle')}</p>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-[#dc2626]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5" noValidate>
            <div>
              <label
                htmlFor="desk-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {t('email')}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="desk-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder={t('emailPlaceholder')}
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0078ad] focus:outline-none focus:ring-2 focus:ring-[#0078ad]/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="desk-password"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {t('password')}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="desk-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder={t('passwordPlaceholder')}
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-12 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0078ad] focus:outline-none focus:ring-2 focus:ring-[#0078ad]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-0 top-1/2 -translate-y-1/2 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-slate-500 active:text-slate-700 md:hover:text-slate-700"
                  aria-label={
                    showPassword ? t('hidePassword') : t('showPassword')
                  }
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 min-h-[44px] h-11 w-full rounded-lg bg-[#0078ad] text-sm font-bold text-white transition-colors active:bg-[#0c5273] md:hover:bg-[#0c5273] active:scale-[0.99] disabled:opacity-60"
            >
              {loading ? t('signingIn') : t('signIn')}
            </button>
          </form>

          <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#475569]">
            <span className="inline-flex items-center gap-1">
              <Globe className="h-3.5 w-3.5" />
              {lang === 'bn' ? 'বাংলা / English' : 'English / বাংলা'}
            </span>
            <span>{t('brandName')}</span>
          </div>
        </div>
      </main>
    </div>
  );
}
