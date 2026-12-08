import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion'
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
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
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getBlastRadius } from '../engine/graphAnalyzer'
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
}

const panelTransition = { duration: 0.46, ease: [0.16, 1, 0.3, 1] as const }

function TiltCard({ label, value, icon }: { label: string; value: string | number; icon: ReactNode }) {
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const rotateX = useSpring(rawX, { stiffness: 240, damping: 26 })
  const rotateY = useSpring(rawY, { stiffness: 240, damping: 26 })
  return (
    <motion.div
      className="metric-card"
      style={{ rotateX, rotateY, transformPerspective: 800 }}
      onPointerMove={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect()
        rawX.set(-((event.clientY - bounds.top) / bounds.height - 0.5) * 8)
        rawY.set(((event.clientX - bounds.left) / bounds.width - 0.5) * 8)
      }}
      onPointerLeave={() => {
        rawX.set(0)
        rawY.set(0)
      }}
    >
      <div className="metric-card-top"><span>{label}</span>{icon}</div>
      <strong className="mono">{value}</strong>
    </motion.div>
  )
}

function NodeList({ title, icon, nodes, onPick }: {
  title: string
  icon: ReactNode
  nodes: GraphNode[]
  onPick: (node: GraphNode) => void
}) {
  return (
    <section className="inspector-section">
      <div className="section-title">{icon}<span>{title}</span><span className="list-count mono">{String(nodes.length).padStart(2, '0')}</span></div>
      {nodes.length ? (
        <div className="file-list">
          {nodes.slice(0, 8).map((node) => (
            <button type="button" className="file-row" key={node.id} onClick={() => onPick(node)}>
              <FileCode2 size={14} color={node.color} />
              <span className="mono">{node.id}</span>
              <ChevronRight size={14} className="row-chevron" />
            </button>
          ))}
          {nodes.length > 8 && <div className="more-note">+{nodes.length - 8} more files</div>}
        </div>
      ) : <p className="empty-note">No connected files</p>}
    </section>
  )
}

export default function Hud(props: HudProps) {
  const {
    data, selected, repository, loading, error, autoOrbit, circularOnly, showOrphans,
    onRepositoryChange, onAnalyze, onLoadSample, onToggleAutoOrbit, onToggleCircular,
    onToggleOrphans, onSelect, onFlyTo, onDismissError,
  } = props
  const [commandOpen, setCommandOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeRow, setActiveRow] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const imports = useMemo(() => selected
    ? data.links.filter((link) => (typeof link.source === 'string' ? link.source : link.source.id) === selected.id)
      .map((link) => data.nodes.find((node) => node.id === (typeof link.target === 'string' ? link.target : link.target.id)))
      .filter((node): node is GraphNode => Boolean(node))
    : [], [data.links, data.nodes, selected])
  const dependents = useMemo(() => selected
    ? data.links.filter((link) => (typeof link.target === 'string' ? link.target : link.target.id) === selected.id)
      .map((link) => data.nodes.find((node) => node.id === (typeof link.source === 'string' ? link.source : link.source.id)))
      .filter((node): node is GraphNode => Boolean(node))
    : [], [data.links, data.nodes, selected])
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
          <motion.aside
            className="inspector hud-panel"
            initial={{ opacity: 0, x: 28, rotateY: -5, z: -18 }}
            animate={{ opacity: 1, x: 0, rotateY: 0, z: 0 }}
            exit={{ opacity: 0, x: 22, rotateY: -4 }}
            transition={panelTransition}
          >
            <div className="inspector-head">
              <div><span className="eyebrow">FILE INSPECTOR</span><button type="button" className="icon-button close-inspector" aria-label="Close inspector" onClick={() => onSelect(null)}><X size={16} /></button></div>
              <div className="selected-path mono"><FileCode2 size={15} color={selected.color} />{selected.id}</div>
              <div className="selected-meta"><span className="language-chip">{selected.language}</span><span>{selected.lines} lines</span>{selected.isCircular && <span className="cycle-chip">CIRCULAR</span>}</div>
            </div>
            <div className="metric-grid">
              <TiltCard label="Lines" value={selected.lines} icon={<FileCode2 size={14} />} />
              <TiltCard label="In-degree" value={selected.inDegree} icon={<ArrowDownLeft size={14} />} />
              <TiltCard label="Out-degree" value={selected.outDegree} icon={<ArrowUpRight size={14} />} />
              <TiltCard label="Blast radius" value={getBlastRadius(selected.id, data.links).size} icon={<Crosshair size={14} />} />
            </div>
            <NodeList title="Imports" icon={<ArrowUpRight size={14} />} nodes={imports} onPick={pickNode} />
            <NodeList title="Dependents" icon={<ArrowDownLeft size={14} />} nodes={dependents} onPick={pickNode} />
            <button type="button" className="focus-button" onClick={() => onFlyTo(selected.id)}><LocateFixed size={15} />Focus in graph</button>
          </motion.aside>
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
