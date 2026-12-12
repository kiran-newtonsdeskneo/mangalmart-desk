import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, CameraOff, AlertCircle } from 'lucide-react';
import { useLang } from '../i18n';

interface BarcodeScannerProps {
  onScan: (decodedText: string) => void;
  autoStart?: boolean;
  compact?: boolean;
  stopAfterScan?: boolean;
}

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.QR_CODE,
];

export default function BarcodeScanner({
  onScan,
  autoStart = false,
  compact = false,
  stopAfterScan = false,
}: BarcodeScannerProps) {
  const { t } = useLang();
  const uniqueId = useId().replace(/:/g, '');
  const regionId = `mm-scanner-${uniqueId}`;

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const mountedRef = useRef(true);

  const [isScanning, setIsScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stopCamera = async () => {
    const instance = scannerRef.current;
    if (!instance) {
      if (mountedRef.current) setIsScanning(false);
      return;
    }
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      instance.clear();
    } catch {
      // Ignore cleanup race errors
    } finally {
      scannerRef.current = null;
      if (mountedRef.current) {
        setIsScanning(false);
        setStarting(false);
      }
    }
  };

  const startCamera = async () => {
    if (isScanning || starting) return;
    setError(null);
    setStarting(true);

    try {
      const html5QrCode = new Html5Qrcode(regionId, {
        formatsToSupport: SUPPORTED_FORMATS,
        verbose: false,
      });
      scannerRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: compact
            ? { width: 220, height: 110 }
            : { width: 250, height: 130 },
          aspectRatio: 1.6,
        },
        (decodedText) => {
          const code = decodedText.trim();
          const now = Date.now();
          if (
            code === lastScanRef.current.code &&
            now - lastScanRef.current.time < 1500
          ) {
            return;
          }
          lastScanRef.current = { code, time: now };
          onScanRef.current(code);
          if (stopAfterScan) {
            void stopCamera();
          }
        },
        () => {
          // Per-frame scan misses are normal; do nothing
        }
      );

      if (mountedRef.current) {
        setIsScanning(true);
        setStarting(false);
      } else {
        await stopCamera();
      }
    } catch {
      if (mountedRef.current) {
        setError(t('cameraError'));
        setIsScanning(false);
        setStarting(false);
      }
      scannerRef.current = null;
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    if (autoStart) {
      void startCamera();
    }
    return () => {
      mountedRef.current = false;
      void stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => (isScanning ? void stopCamera() : void startCamera())}
          disabled={starting}
          className={`inline-flex min-h-[44px] md:min-h-0 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isScanning
              ? 'bg-[#dc2626] text-white active:bg-red-700 md:hover:bg-red-700'
              : 'bg-[#0078ad] text-white active:bg-[#0c5273] md:hover:bg-[#0c5273]'
          } disabled:opacity-60`}
        >
          {isScanning ? (
            <>
              <CameraOff className="w-4 h-4" />
              <span>{t('stopCamera')}</span>
            </>
          ) : (
            <>
              <Camera className="w-4 h-4" />
              <span>{starting ? '...' : t('startCamera')}</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#dc2626]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div
        id={regionId}
        data-scanner-region="true"
        className={`w-full overflow-hidden rounded-lg bg-slate-900 ${
          isScanning || starting
            ? compact
              ? 'h-44 border border-slate-300'
              : 'h-52 border border-slate-300'
            : 'h-0'
        }`}
      />
    </div>
  );
}
