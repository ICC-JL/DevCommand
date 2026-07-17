import type { Transition, Variants } from "framer-motion"

export const easeOutQuart: [number, number, number, number] = [0.22, 1, 0.36, 1]

export const pageTransition: Transition = { duration: 0.2, ease: easeOutQuart }

export const fadeRise: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 }
}

export const staggerContainer: Variants = {
  initial: {},
  animate: { transition: { staggerChildren: 0.05, delayChildren: 0.02 } }
}

export const staggerItem: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.25, ease: easeOutQuart } }
}
