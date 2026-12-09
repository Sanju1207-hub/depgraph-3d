import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { ChevronRight, CircleHelp, FileCode2, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import ChapterTour from './ChapterTour'
import Legend from './Legend'
import NodeInspector from './NodeInspector'
import TopBar from './TopBar'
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
  onLoadLocal: (files: FileList) => void
  token: string
  reducedMotion: boolean
  onTokenChange: (token: string) => void
  onSaveToken: () => boolean
  healthGrade: string
  tourStep: number
  onTourStep: (step: number) => void
}

const panelTransition = { duration: 0.38, ease: [0.16, 1, 0.3, 1] as const }

export default function Hud(props: HudProps) {
  const {
    data, selected, repository, loading, error, autoOrbit, circularOnly, showOrphans,
    onRepositoryChange, onAnalyze, onLoadSample, onToggleAutoOrbit, onToggleCircular,
    onToggleOrphans, onSelect, onFlyTo, onDismissError, simulateEdit, onToggleSimulate,
    onLoadLocal, token, reducedMotion, onTokenChange, onSaveToken, healthGrade, tourStep, onTourStep,
  } = props
  const [commandOpen, setCommandOpen] = useState(false)
  const [tokenOpen, setTokenOpen] = useState(false)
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
        if (commandOpen) setCommandOpen(false)
        else if (tokenOpen) setTokenOpen(false)
        else if (selected) {
          onSelect(null)
          onFlyTo('')
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [commandOpen, onFlyTo, onSelect, selected, tokenOpen])

  useEffect(() => {
    if (!commandOpen) return
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80)
    return () => window.clearTimeout(timer)
  }, [commandOpen])

  const openSearch = () => {
    setQuery('')
    setActiveRow(0)
    setCommandOpen(true)
  }
  const pickNode = (node: GraphNode) => {
    onSelect(node)
    onFlyTo(node.id)
    setCommandOpen(false)
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className={`hud-layer${selected ? ' has-selection' : ''}`}>
      <div className="hud-top-wrap">
        <TopBar
          data={data}
          repository={repository}
          loading={loading}
          autoOrbit={autoOrbit}
          healthGrade={healthGrade}
          token={token}
          reducedMotion={reducedMotion}
          tokenOpen={tokenOpen}
          onRepositoryChange={onRepositoryChange}
          onAnalyze={onAnalyze}
          onLoadSample={onLoadSample}
          onLoadLocal={onLoadLocal}
          onToggleAutoOrbit={onToggleAutoOrbit}
          onTokenChange={onTokenChange}
          onTokenSave={onSaveToken}
          onToggleToken={() => setTokenOpen((open) => !open)}
          onSearch={openSearch}
        />
        <AnimatePresence>
          {error && (
            <motion.div className="error-toast hud-panel" role="alert" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
              <CircleHelp size={15} aria-hidden="true" />{error}
              <button type="button" aria-label="Dismiss error" onClick={onDismissError}><X size={14} aria-hidden="true" /></button>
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
            onClose={() => {
              onSelect(null)
              onFlyTo('')
            }}
            onSelect={onSelect}
            onFlyTo={onFlyTo}
          />
        )}
      </AnimatePresence>

      <Legend
        data={data}
        circularOnly={circularOnly}
        showOrphans={showOrphans}
        onToggleCircular={onToggleCircular}
        onToggleOrphans={onToggleOrphans}
      />
      <div className="graph-status mono">
        <span>{data.links.length} links</span>
        <span className="status-divider" aria-hidden="true">·</span>
        <span>Built by Majji Sanjay</span>
        <span className="status-divider" aria-hidden="true">·</span>
        <a href="https://github.com/Sanju1207-hub/depgraph-3d" target="_blank" rel="noopener noreferrer">GitHub</a>
      </div>
      <ChapterTour tourStep={tourStep} onTourStep={onTourStep} />

      <AnimatePresence>
        {commandOpen && (
          <motion.div
            className="command-scrim"
            role="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setCommandOpen(false)
            }}
          >
            <motion.div
              className="command-modal hud-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Search files"
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={panelTransition}
            >
              <div className="command-search">
                <Search size={16} aria-hidden="true" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setActiveRow(0)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault()
                      setActiveRow((row) => Math.min(row + 1, filteredNodes.length - 1))
                    }
                    if (event.key === 'ArrowUp') {
                      event.preventDefault()
                      setActiveRow((row) => Math.max(row - 1, 0))
                    }
                    if (event.key === 'Enter' && filteredNodes[activeRow]) pickNode(filteredNodes[activeRow])
                  }}
                  aria-label="Search files in this codebase"
                  placeholder="Search files in this codebase..."
                />
                <kbd>ESC</kbd>
              </div>
              <div className="command-results">
                <div className="command-caption">{query ? 'MATCHING FILES' : 'QUICK ACCESS'}<span>{filteredNodes.length} RESULTS</span></div>
                {filteredNodes.length ? filteredNodes.map((node, index) => (
                  <button
                    type="button"
                    key={node.id}
                    className={`command-row ${index === activeRow ? 'active' : ''}`}
                    aria-current={index === activeRow ? 'true' : undefined}
                    onMouseEnter={() => setActiveRow(index)}
                    onClick={() => pickNode(node)}
                  >
                    <FileCode2 size={15} color={node.color} aria-hidden="true" />
                    <span className="mono">{node.id}</span>
                    <span className="command-degree">{node.inDegree} IN <ChevronRight size={12} aria-hidden="true" /> {node.outDegree} OUT</span>
                    <kbd>↵</kbd>
                  </button>
                )) : <div className="no-results">No files match “{query}”</div>}
              </div>
              <div className="command-footer"><span><kbd>↑</kbd><kbd>↓</kbd> TO NAVIGATE</span><span><kbd>↵</kbd> TO FOCUS</span><span><kbd>ESC</kbd> TO CLOSE</span></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  )
}
