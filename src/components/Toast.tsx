import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import type { ToastMessage } from '../hooks/useToast';

const ICONS = { success: CheckCircle2, error: AlertCircle, info: Info } as const;

/** Always rendered so screen readers announce new messages in the live region. In the body, so it sits above the bottom bar wherever it is used. */
export function Toast({ toast }: { toast: ToastMessage | null }) {
  const Icon = toast ? ICONS[toast.tone] : null;
  return createPortal(
    <div className="toast-region" role="status" aria-live="polite">
      {toast && Icon && (
        <div key={toast.id} className={`toast toast--${toast.tone}`}>
          <Icon size={20} aria-hidden="true" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>,
    document.body,
  );
}
