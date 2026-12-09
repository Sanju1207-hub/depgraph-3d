import type { WheelEvent } from 'react'

interface ChapterTourProps {
  tourStep: number
  onTourStep: (step: number) => void
}

const chapters = ['Entry Points', 'Core Modules', 'Import Flows', 'Circular & Orphans', 'Free Explore']

export default function ChapterTour({ tourStep, onTourStep }: ChapterTourProps) {
  const advance = (event: WheelEvent<HTMLElement>) => {
    event.preventDefault()
    const current = tourStep < 0 ? 0 : tourStep
    onTourStep(Math.max(0, Math.min(4, current + (event.deltaY > 0 ? 1 : -1))))
  }

  return (
    <nav className="chapter-tour hud-panel" aria-label="Dependency graph views" onWheel={advance}>
      <span className="chapter-label">VIEWS</span>
      {chapters.map((chapter, index) => (
        <button
          type="button"
          key={chapter}
          className={tourStep === index ? 'active' : ''}
          title={chapter}
          aria-current={tourStep === index ? 'step' : undefined}
          onClick={() => onTourStep(index)}
        >
          <span>{index + 1}</span><b>{chapter}</b>
        </button>
      ))}
    </nav>
  )
}
