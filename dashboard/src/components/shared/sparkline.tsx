import { useId } from "react"
import { motion, useReducedMotion } from "framer-motion"

interface SparklineProps {
  data: number[]
  width?: number
  height?: number
  stroke?: string
  strokeWidth?: number
  className?: string
}

export function Sparkline({
  data,
  width = 80,
  height = 28,
  stroke = "currentColor",
  strokeWidth = 1.5,
  className,
}: SparklineProps) {
  const gradientId = useId().replace(/:/g, "")
  const reducedMotion = useReducedMotion()

  if (data.length < 2) return null

  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1

  const padding = 3
  const chartWidth = width - padding * 2
  const chartHeight = height - padding * 2

  const coords = data.map((value, i) => ({
    x: padding + (i / (data.length - 1)) * chartWidth,
    y: padding + chartHeight - ((value - min) / range) * chartHeight,
  }))

  const points = coords.map((p) => `${p.x},${p.y}`)
  const pathD = `M ${points.join(" L ")}`

  // Area fill path
  const areaD = `${pathD} L ${width - padding},${height - padding} L ${padding},${height - padding} Z`

  const last = coords[coords.length - 1]

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      aria-hidden="true"
    >
      <title>{`Latest ${data[data.length - 1]} · range ${min}–${max}`}</title>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.25" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path
        d={areaD}
        fill={`url(#${gradientId})`}
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: reducedMotion ? 0 : 0.35 }}
      />
      <motion.path
        d={pathD}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.8"
        initial={reducedMotion ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
      />
      <motion.circle
        cx={last.x}
        cy={last.y}
        r={2.5}
        fill={stroke}
        initial={reducedMotion ? false : { scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.2, delay: reducedMotion ? 0 : 0.65 }}
      />
    </svg>
  )
}
