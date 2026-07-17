export function Calcifer() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed bottom-6 right-6 z-0 animate-calcifer-bounce"
      style={{ width: 112, height: 112 }}
    >
      <svg
        viewBox="0 0 120 120"
        fill="none"
        className="h-full w-full animate-calcifer-flicker"
        style={{ filter: "drop-shadow(0 0 24px rgba(251, 146, 60, 0.55))" }}
      >
        <defs>
          <radialGradient id="calciferBody" cx="0.5" cy="0.65" r="0.55">
            <stop offset="0%" stopColor="#fff7ed" />
            <stop offset="35%" stopColor="#fbbf24" />
            <stop offset="75%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#c2410c" />
          </radialGradient>
        </defs>
        <path
          d="M60 108 C36 108 22 88 22 64 C22 44 34 28 48 20 C52 30 56 36 60 36 C64 36 68 30 72 20 C86 28 98 44 98 64 C98 88 84 108 60 108 Z"
          fill="url(#calciferBody)"
          opacity="0.92"
        />
        <ellipse cx="45" cy="58" rx="6" ry="8" fill="#1a1a1e" />
        <ellipse cx="75" cy="58" rx="6" ry="8" fill="#1a1a1e" />
        <ellipse cx="60" cy="74" rx="5" ry="3" fill="#991b1b" />
        <path
          d="M55 44 Q60 38 65 44"
          stroke="#c2410c"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
          opacity="0.6"
        />
      </svg>
    </div>
  )
}
