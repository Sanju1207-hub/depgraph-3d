import type { CodebaseGraphData } from '../engine/types'

interface LegendProps {
  data: CodebaseGraphData
  circularOnly: boolean
  showOrphans: boolean
  onToggleCircular: () => void
  onToggleOrphans: () => void
}

export default function Legend({ data, circularOnly, showOrphans, onToggleCircular, onToggleOrphans }: LegendProps) {
  const folders = Array.from(new Map(data.nodes.map((node) => [node.folder, node.color])).entries()).slice(0, 6)
  const orphanCount = data.nodes.filter((node) => node.isOrphan).length

  return (
    <aside className="legend" aria-label="Graph filters">
      <header className="dock-heading">
        <span>MODULE MAP</span>
        <span className="mono">{folders.length.toString().padStart(2, '0')}</span>
      </header>
      <div className="folder-swatches">
        {folders.map(([folder, color]) => (
          <div className="folder-swatch" key={folder} title={folder}>
            <span style={{ backgroundColor: color }} aria-hidden="true" />
            {folder.split('/').filter(Boolean).slice(-1)[0] || 'root'}
          </div>
        ))}
      </div>
      <div className="legend-toggles">
        <button type="button" className={`filter-toggle ${circularOnly ? 'active' : ''}`} aria-pressed={circularOnly} onClick={onToggleCircular}>
          <span className="filter-mark cycle-mark" aria-hidden="true">{circularOnly ? '✓' : ''}</span>
          <span>Cycles only</span>
        </button>
        <button type="button" className={`filter-toggle ${showOrphans ? 'active' : ''}`} aria-pressed={showOrphans} onClick={onToggleOrphans}>
          <span className="filter-mark" aria-hidden="true">{showOrphans ? '✓' : ''}</span>
          <span>Orphans</span>
          <span className="orphan-count mono">{orphanCount}</span>
        </button>
      </div>
      <div className="legend-footer mono">
        <span><i className="legend-line" aria-hidden="true" />IMPORT</span>
        <span><i className="legend-ring" aria-hidden="true" />FOCUS</span>
      </div>
    </aside>
  )
}
