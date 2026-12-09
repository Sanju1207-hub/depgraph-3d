import type { WheelEvent } from 'react'

interface ChapterTourProps {
  tourStep: number
  onTourStep: (step: number) => void
}

const chapters = ['The Entry Gate', 'The Core Sanctuaries', 'The Sacred Flows', 'Shadow Loops & Orphans', 'Free Exploration']
const numerals = ['I', 'II', 'III', 'IV', 'V']

export default function ChapterTour({ tourStep, onTourStep }: ChapterTourProps) {
  const advance = (event: WheelEvent<HTMLElement>) => {
    event.preventDefault()
    const current = tourStep < 0 ? 0 : tourStep
    onTourStep(Math.max(0, Math.min(4, current + (event.deltaY > 0 ? 1 : -1))))
  }

  return (
    <nav className="chapter-tour hud-panel" aria-label="Guided 3D camera tour" onWheel={advance}>
      <span className="chapter-label">CAMERA TOUR</span>
      {chapters.map((chapter, index) => (
        <button
          type="button"
          key={chapter}
          className={tourStep === index ? 'active' : ''}
          title={chapter}
          aria-current={tourStep === index ? 'step' : undefined}
          onClick={() => onTourStep(index)}
        >
          <span>{numerals[index]}</span><b>{chapter}</b>
        </button>
      ))}
    </nav>
  )
}
