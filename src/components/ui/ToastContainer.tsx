import {
  AlertCircle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react'
import type { ToastItem } from '../../types/landRecord'

type ToastContainerProps = {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}

export default function ToastContainer({
  toasts,
  onDismiss,
}: ToastContainerProps) {
  if (toasts.length === 0) return null

  return (
    <div
      className="ll-toast-region"
      role="status"
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`ll-toast ll-toast-${toast.type}`}
        >
          <span className="ll-toast-icon" aria-hidden="true">
            {toast.type === 'success' && <CheckCircle2 size={17} />}
            {toast.type === 'warning' && <AlertCircle size={17} />}
            {toast.type === 'error' && <AlertCircle size={17} />}
            {toast.type === 'info' && <Info size={17} />}
          </span>

          <div className="ll-toast-body">
            <strong className="ll-toast-title">{toast.title}</strong>
            {toast.message && (
              <p className="ll-toast-message">{toast.message}</p>
            )}
          </div>

          <button
            type="button"
            className="ll-toast-close"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  )
}
