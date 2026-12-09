import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'

interface IntroSplashProps {
  show: boolean
  reducedMotion: boolean
  onDismiss: () => void
}

export default function IntroSplash({ show, reducedMotion, onDismiss }: IntroSplashProps) {
  useEffect(() => {
    if (!show) return

    const timer = window.setTimeout(onDismiss, reducedMotion ? 1500 : 5000)
    const handleKeyDown = (event: KeyboardEvent) => {
      const enterOnIntro = event.key === 'Enter'
        && event.target instanceof HTMLElement
        && Boolean(event.target.closest('.intro-card'))
      if (event.key !== 'Escape' && !enterOnIntro) return
      event.preventDefault()
      onDismiss()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onDismiss, reducedMotion, show])

  const transitionDuration = reducedMotion ? 0.15 : 0.2

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="intro-splash"
          role="dialog"
          aria-modal="false"
          aria-label="Codebase X-Ray 3D introduction"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 0.99 }}
          transition={{ duration: transitionDuration, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <motion.div
            className="intro-card"
            initial={{ opacity: 0, y: reducedMotion ? 0 : 6, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 3, scale: 0.99 }}
            transition={{ duration: transitionDuration, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <span className="intro-eyebrow">CODEBASE X-RAY 3D</span>
            <h1 className="intro-title">Map imports, cycles, and blast radius in 3D.</h1>
            <p className="intro-attribution">Built by Majji Sanjay</p>
            <div className="intro-progress" aria-hidden="true">
              <motion.div
                className="intro-progress-fill"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: reducedMotion ? 0 : 1 }}
                transition={{ duration: 5, ease: 'linear' }}
              />
            </div>
            <div className="intro-footer">
              <span className="intro-status">SAMPLE GRAPH READY</span>
              <button type="button" className="intro-skip" autoFocus onClick={onDismiss}>Skip</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
