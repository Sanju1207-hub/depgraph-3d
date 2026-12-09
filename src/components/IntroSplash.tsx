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

    const timer = window.setTimeout(onDismiss, reducedMotion ? 650 : 5000)
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' && event.key !== 'Enter' && event.key !== ' ' && event.code !== 'Space') return
      event.preventDefault()
      onDismiss()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onDismiss, reducedMotion, show])

  const transitionDuration = reducedMotion ? 0.2 : 0.35

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="intro-splash"
          role="dialog"
          aria-modal="true"
          aria-label="Codebase Dependency Graph introduction"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: transitionDuration }}
        >
          <motion.div
            className="intro-card"
            initial={{ opacity: 0, y: reducedMotion ? 0 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -6 }}
            transition={{ duration: transitionDuration, ease: [0.16, 1, 0.3, 1] }}
          >
            <span className="intro-eyebrow">CODEBASE DEPENDENCY GRAPH</span>
            <h1 className="intro-title">X-RAY 3D</h1>
            <p className="intro-attribution">Built by Majji Sanjay (@Sanju1207-hub)</p>
            <div className="intro-progress" aria-hidden="true">
              <motion.div
                className="intro-progress-fill"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: reducedMotion ? 0.35 : 5, ease: 'linear' }}
              />
            </div>
            <div className="intro-footer">
              <span className="intro-status">INITIALIZING GRAPH</span>
              <button type="button" className="intro-skip" autoFocus onClick={onDismiss}>Skip intro</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
