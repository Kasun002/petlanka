import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useDialogFocus } from '../../hooks/useDialogFocus';

interface Props {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** False: only the content's own button closes it. */
  dismissable?: boolean;
}

export default function Modal({ title, onClose, children, dismissable = true }: Readonly<Props>) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation('common');
  const panelRef = useDialogFocus(!dismissable);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (dismissable && e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose, dismissable]);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 !m-0 z-50 flex items-center justify-center bg-black/30"
      onClick={(e) => { if (dismissable && e.target === overlayRef.current) onClose(); }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto [overflow-wrap:anywhere]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-black/[0.06]">
          <h3 className="text-[15px] font-bold">{title}</h3>
          {dismissable && (
            <button
              onClick={onClose}
              aria-label={t('close')}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:bg-surface transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="block">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          )}
        </div>
        <div data-dialog-body className="p-6">{children}</div>
      </div>
    </div>
  );
}
