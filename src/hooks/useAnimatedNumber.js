import { useEffect, useRef, useState } from 'react'

const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Counts from the previous value to the new one. An interrupted animation
// continues from wherever it got to, so rapid drops stay smooth.
export function useAnimatedNumber(target, duration = 450) {
  const [value, setValue] = useState(target)
  const current = useRef(target)

  useEffect(() => {
    const from = current.current
    if (from === target) return
    if (reducedMotion()) {
      current.current = target
      setValue(target)
      return
    }
    const start = performance.now()
    let frame
    const step = now => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - (1 - progress) ** 3
      current.current = Math.round(from + (target - from) * eased)
      setValue(current.current)
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return value
}

// Increments each time `value` changes after the first render; used as a key to replay an animation.
export function useChangeCount(value) {
  const [state, setState] = useState({ value, count: 0 })
  if (state.value !== value) setState({ value, count: state.count + 1 })
  return state.count
}
