type SkeletonProps = {
  width?: string
  height?: string
  className?: string
}

export function Skeleton({
  width = '100%',
  height = '16px',
  className = '',
}: SkeletonProps) {
  return (
    <span
      className={`ll-skeleton ${className}`.trim()}
      style={{ display: 'block', width, height }}
      aria-hidden="true"
    />
  )
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        padding: '16px',
      }}
      aria-busy="true"
      aria-label="Loading records"
    >
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          style={{
            display: 'grid',
            gridTemplateColumns: '1.6fr 1fr 1fr 1fr 0.8fr',
            gap: '12px',
            alignItems: 'center',
          }}
        >
          <Skeleton height="18px" />
          <Skeleton height="16px" />
          <Skeleton height="16px" />
          <Skeleton height="22px" width="90px" />
          <Skeleton height="28px" width="64px" />
        </div>
      ))}
    </div>
  )
}
