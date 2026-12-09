import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  ChevronRight,
  CircleHelp,
  Command,
  Crosshair,
  FileCode2,
  GitBranch,
  LocateFixed,
  Search,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import NodeInspector from './NodeInspector'
import type { GraphNode } from '../engine/types'
import type { CodebaseGraphData } from '../engine/types'

interface HudProps {
  data: CodebaseGraphData
  selected: GraphNode | null
  repository: string
  loading: boolean
  error: string | null
  autoOrbit: boolean
  circularOnly: boolean
  showOrphans: boolean
  onRepositoryChange: (repository: string) => void
  onAnalyze: () => void
  onLoadSample: () => void
  onToggleAutoOrbit: () => void
  onToggleCircular: () => void
  onToggleOrphans: () => void
  onSelect: (node: GraphNode | null) => void
  onFlyTo: (id: string) => void
  onDismissError: () => void
  simulateEdit: boolean
  onToggleSimulate: () => void
}

const panelTransition = { duration: 0.46, ease: [0.16, 1, 0.3, 1] as const }

export default function Hud(props: HudProps) {
  const {
    data, selected, repository, loading, error, autoOrbit, circularOnly, showOrphans,
    onRepositoryChange, onAnalyze, onLoadSample, onToggleAutoOrbit, onToggleCircular,
    onToggleOrphans, onSelect, onFlyTo, onDismissError, simulateEdit, onToggleSimulate,
  } = props
  const [commandOpen, setCommandOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeRow, setActiveRow] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const filteredNodes = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return data.nodes.filter((node) => node.id.toLowerCase().includes(needle)).slice(0, 9)
  }, [data.nodes, query])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setQuery('')
        setActiveRow(0)
        setCommandOpen((open) => !open)
      } else if (event.key === 'Escape') {
        setCommandOpen(false)
        onSelect(null)
        onFlyTo('')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onFlyTo, onSelect])

  useEffect(() => {
    if (commandOpen) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 80)
      return () => window.clearTimeout(timer)
    }
  }, [commandOpen])

  const pickNode = (node: GraphNode) => {
    onSelect(node)
    onFlyTo(node.id)
    setCommandOpen(false)
  }

  return (
    <div className="hud-layer">
      <div className="hud-top-wrap">
        <motion.header
          className="topbar hud-panel"
          initial={{ opacity: 0, y: -16, rotateX: -4, z: -16 }}
          animate={{ opacity: 1, y: 0, rotateX: 0, z: 0 }}
          transition={panelTransition}
        >
          <div className="brand-lockup">
            <span className="brand-mark"><Crosshair size={16} /></span>
            <span className="brand-name">X-RAY</span>
            <span className="brand-separator" />
            <span className="repo-count mono">{data.nodes.length} FILES</span>
          </div>
          <form className="repo-form" onSubmit={(event) => { event.preventDefault(); onAnalyze() }}>
            <GitBranch size={15} />
            <input
              aria-label="GitHub repository"
              placeholder="owner/repository"
              value={repository}
              onChange={(event) => onRepositoryChange(event.target.value)}
              spellCheck={false}
            />
            {loading && <span className="loading-dot" />}
            <button type="submit" className="button button-primary" disabled={loading}>{loading ? 'Loading' : 'Analyze'}</button>
          </form>
          <div className="topbar-actions">
            <button type="button" className="button button-quiet" onClick={onLoadSample}><Activity size={15} />Sample Repo</button>
            <button type="button" className={`button button-quiet orbit-button ${autoOrbit ? 'is-on' : ''}`} onClick={onToggleAutoOrbit}>
              <LocateFixed size={15} />Auto-Orbit<span className="toggle-dot" />
            </button>
            <button type="button" className="search-trigger" onClick={() => { setQuery(''); setActiveRow(0); setCommandOpen(true) }} aria-label="Search files">
              <Search size={15} /><span>Find file</span><kbd><Command size={11} /> K</kbd>
            </button>
          </div>
        </motion.header>
        <AnimatePresence>
          {error && (
            <motion.div className="error-toast hud-panel" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
              <CircleHelp size={15} />{error}
              <button type="button" aria-label="Dismiss error" onClick={onDismissError}><X size={14} /></button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {selected && (
          <NodeInspector
            data={data}
            selected={selected}
            simulateEdit={simulateEdit}
            onToggleSimulate={onToggleSimulate}
            onClose={() => onSelect(null)}
            onSelect={onSelect}
            onFlyTo={onFlyTo}
          />
        )}
      </AnimatePresence>

      <motion.div className="legend hud-panel" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...panelTransition, delay: 0.12 }}>
        <div className="legend-title"><span>FOLDERS</span><span className="legend-hint">COLOR MAP</span></div>
        <div className="folder-swatches">
          {Array.from(new Map(data.nodes.map((node) => [node.folder, node.color])).entries()).slice(0, 6).map(([folder, color]) => (
            <div className="folder-swatch" key={folder} title={folder}><span style={{ backgroundColor: color }} />{folder.split('/').filter(Boolean).slice(-1)[0] || 'root'}</div>
          ))}
        </div>
        <div className="legend-toggles">
          <button type="button" className={`filter-toggle ${circularOnly ? 'active' : ''}`} onClick={onToggleCircular}><span className="toggle-check">{circularOnly ? '✓' : ''}</span><span className="cycle-indicator" />Circular loops only</button>
          <button type="button" className={`filter-toggle ${showOrphans ? 'active' : ''}`} onClick={onToggleOrphans}><span className="toggle-check">{showOrphans ? '✓' : ''}</span>Show orphans <span className="orphan-count mono">{data.nodes.filter((node) => node.isOrphan).length}</span></button>
        </div>
        <div className="legend-footer"><span><i className="legend-line" />IMPORT FLOW</span><span><i className="legend-ring" />SELECTED</span></div>
      </motion.div>

      <div className="graph-status mono"><span className="status-live" />INTERACTIVE GRAPH <span className="status-divider">/</span> {data.links.length} LINKS</div>

      <AnimatePresence>
        {commandOpen && (
          <motion.div className="command-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCommandOpen(false)
          }}>
            <motion.div
              className="command-modal hud-panel"
              initial={{ opacity: 0, y: -22, rotateX: -5, z: -30 }}
              animate={{ opacity: 1, y: 0, rotateX: 0, z: 0 }}
              exit={{ opacity: 0, y: -16, rotateX: -3 }}
              transition={panelTransition}
            >
              <div className="command-search"><Search size={16} /><input ref={inputRef} value={query} onChange={(event) => { setQuery(event.target.value); setActiveRow(0) }} onKeyDown={(event) => {
                if (event.key === 'ArrowDown') { event.preventDefault(); setActiveRow((row) => Math.min(row + 1, filteredNodes.length - 1)) }
                if (event.key === 'ArrowUp') { event.preventDefault(); setActiveRow((row) => Math.max(row - 1, 0)) }
                if (event.key === 'Enter' && filteredNodes[activeRow]) pickNode(filteredNodes[activeRow])
              }} placeholder="Search files in this codebase..." /><kbd>ESC</kbd></div>
              <div className="command-results">
                <div className="command-caption">{query ? 'MATCHING FILES' : 'QUICK ACCESS'}<span>{filteredNodes.length} RESULTS</span></div>
                {filteredNodes.length ? filteredNodes.map((node, index) => (
                  <button type="button" key={node.id} className={`command-row ${index === activeRow ? 'active' : ''}`} onMouseEnter={() => setActiveRow(index)} onClick={() => pickNode(node)}>
                    <FileCode2 size={15} color={node.color} /><span className="mono">{node.id}</span><span className="command-degree">{node.inDegree} IN <ChevronRight size={12} /> {node.outDegree} OUT</span><kbd>↵</kbd>
                  </button>
                )) : <div className="no-results">No files match “{query}”</div>}
              </div>
              <div className="command-footer"><span><kbd>↑</kbd><kbd>↓</kbd> TO NAVIGATE</span><span><kbd>↵</kbd> TO FOCUS</span><span><kbd>ESC</kbd> TO CLOSE</span></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
