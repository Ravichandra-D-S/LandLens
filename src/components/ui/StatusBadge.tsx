import { AlertCircle, CheckCircle2, Clock3 } from 'lucide-react'
import type { RecordStatus } from '../../types/landRecord'

type StatusBadgeProps = {
  status: RecordStatus
  size?: 'sm' | 'md'
}

export default function StatusBadge({
  status,
  size = 'md',
}: StatusBadgeProps) {
  const iconSize = size === 'sm' ? 12 : 13

  if (status === 'Verified') {
    return (
      <span className="ll-badge ll-badge-verified">
        <CheckCircle2 size={iconSize} />
        <span>Verified</span>
      </span>
    )
  }

  if (status === 'Processing') {
    return (
      <span className="ll-badge ll-badge-processing">
        <Clock3 size={iconSize} />
        <span>Processing</span>
      </span>
    )
  }

  return (
    <span className="ll-badge ll-badge-review">
      <AlertCircle size={iconSize} />
      <span>Needs Review</span>
    </span>
  )
}
