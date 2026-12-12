import { useEffect, useRef } from 'react';

/**
 * Intercepts Android hardware / browser Back button using the History API so
 * open modals, bottom sheets, or expanded panels close cleanly instead of
 * exiting the app.
 */
export function useBackButton(
  isOpen: boolean,
  onClose: () => void,
  overlayId: string
) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const pushedRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;

    try {
      window.history.pushState({ mmOverlay: overlayId }, '');
      pushedRef.current = true;
    } catch {
      pushedRef.current = false;
    }

    const handlePopState = () => {
      if (pushedRef.current) {
        pushedRef.current = false;
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (pushedRef.current) {
        pushedRef.current = false;
        try {
          window.history.back();
        } catch {
          // ignore history errors in restricted WebViews
        }
      }
    };
  }, [isOpen, overlayId]);
}
