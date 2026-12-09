type BrandLogoProps = {
  compact?: boolean
  showTagline?: boolean
}

export default function BrandLogo({
  compact = false,
  showTagline = false,
}: BrandLogoProps) {
  return (
    <div className="ll-brand">
      <span className="ll-brand-mark" aria-hidden="true">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 7V5a1 1 0 0 1 1-1h2" />
          <path d="M17 4h2a1 1 0 0 1 1 1v2" />
          <path d="M20 17v2a1 1 0 0 1-1 1h-2" />
          <path d="M7 20H5a1 1 0 0 1-1-1v-2" />
          <path d="M8 9.5 12 7l4 2.5v5L12 17l-4-2.5v-5Z" />
          <path d="M12 12v5" />
          <path d="m8 9.5 4 2.5 4-2.5" />
        </svg>
      </span>

      {!compact && (
        <span className="ll-brand-text">
          <span className="ll-brand-name">LandLens</span>
          {showTagline && (
            <span className="ll-brand-tagline">Land Registry OS</span>
          )}
        </span>
      )}
    </div>
  )
}
