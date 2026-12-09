import { motion } from 'framer-motion'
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
    <motion.section className="legend hud-panel" aria-label="Graph legend and filters" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <div className="legend-title"><span>FOLDERS</span><span className="legend-hint">COLOR MAP</span></div>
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
          <span className="toggle-check" aria-hidden="true">{circularOnly ? '✓' : ''}</span>
          <span className="cycle-indicator" aria-hidden="true" />Circular loops only
        </button>
        <button type="button" className={`filter-toggle ${showOrphans ? 'active' : ''}`} aria-pressed={showOrphans} onClick={onToggleOrphans}>
          <span className="toggle-check" aria-hidden="true">{showOrphans ? '✓' : ''}</span>
          Show orphans <span className="orphan-count mono">{orphanCount}</span>
        </button>
      </div>
      <div className="legend-footer"><span><i className="legend-line" />IMPORT FLOW</span><span><i className="legend-ring" />SELECTED</span></div>
    </motion.section>
  )
}
