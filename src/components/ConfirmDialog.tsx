import { AlertTriangle, X } from 'lucide-react';
import { useBackButton } from '../hooks/useBackButton';
import { useLang } from '../i18n';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { t } = useLang();

  useBackButton(open, () => {
    if (!loading) onCancel();
  }, 'confirm-dialog');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-900/55 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full md:max-w-sm rounded-t-2xl md:rounded-2xl border border-slate-200 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                danger ? 'bg-red-50 text-[#dc2626]' : 'bg-blue-50 text-[#0078ad]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3
              id="confirm-dialog-title"
              className="text-sm md:text-base font-bold text-slate-900"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="flex min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:h-8 md:w-8 -mr-2 -mt-2 md:m-0 items-center justify-center rounded-lg text-slate-500 active:bg-slate-100 md:hover:bg-slate-100"
            aria-label={t('close')}
          >
            <X className="h-5 w-5 md:h-4 md:w-4" />
          </button>
        </div>

        <p className="mt-2.5 text-[13px] leading-relaxed text-[#475569]">
          {message}
        </p>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="min-h-[44px] md:min-h-0 md:h-9 flex-1 md:flex-none rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 active:bg-slate-50 md:hover:bg-slate-50 whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`min-h-[44px] md:min-h-0 md:h-9 flex-1 md:flex-none rounded-lg px-3.5 text-xs font-semibold text-white whitespace-nowrap disabled:opacity-60 ${
              danger
                ? 'bg-[#dc2626] active:bg-red-700 md:hover:bg-red-700'
                : 'bg-[#0078ad] active:bg-[#0c5273] md:hover:bg-[#0c5273]'
            }`}
          >
            {loading ? t('saving') : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
