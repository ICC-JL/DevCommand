export function NoFace() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed bottom-0 right-0 z-0 opacity-[0.15] dark:opacity-[0.22]"
      style={{ width: 160, height: 280 }}
    >
      <svg
        viewBox="0 0 120 260"
        fill="none"
        className="h-full w-full animate-noface-drift"
        style={{ filter: "drop-shadow(0 0 18px rgba(247, 244, 236, 0.25))" }}
      >
        <path
          d="M60 18 C32 18 22 75 22 120 C22 175 36 235 60 235 C84 235 98 175 98 120 C98 75 88 18 60 18 Z"
          fill="#1a1a1e"
        />
        <ellipse cx="60" cy="72" rx="26" ry="32" fill="#f7f4ec" opacity="0.92" />
        <ellipse cx="51" cy="70" rx="4.5" ry="6.5" fill="#1a1a1e" />
        <ellipse cx="69" cy="70" rx="4.5" ry="6.5" fill="#1a1a1e" />
        <path
          d="M54 88 Q60 93 66 88"
          stroke="#1a1a1e"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    </div>
  )
}
