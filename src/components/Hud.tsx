import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Legend from './Legend'
import NodeInspector from './NodeInspector'
import TopBar from './TopBar'
import type { CodebaseGraphData, GraphNode } from '../engine/types'

interface HudProps {
  data: CodebaseGraphData
  introOpen: boolean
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
}

export default function Hud({
  data,
  introOpen,
  selected,
  repository,
  loading,
  error,
  autoOrbit,
  circularOnly,
  showOrphans,
  onRepositoryChange,
  onAnalyze,
  onLoadSample,
  onToggleAutoOrbit,
  onToggleCircular,
  onToggleOrphans,
  onSelect,
  onFlyTo,
  onDismissError,
  simulateEdit,
  onToggleSimulate,
  onLoadLocal,
  token,
  reducedMotion,
  onTokenChange,
  onSaveToken,
  healthGrade,
}: HudProps) {
  const [tokenOpen, setTokenOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [pointerOnNode, setPointerOnNode] = useState(false)
  const introWasOpen = useRef(introOpen)
  const matches = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return []
    return data.nodes.filter((node) => node.id.toLowerCase().includes(query)).slice(0, 8)
  }, [data.nodes, searchQuery])

  const selectFile = useCallback((node: GraphNode) => {
    onSelect(node)
    onFlyTo(node.id)
    setSearchQuery('')
  }, [onFlyTo, onSelect])

  useEffect(() => {
    const justClosed = introWasOpen.current && !introOpen
    introWasOpen.current = introOpen
    if (!justClosed) return
    const timer = window.setTimeout(() => {
      document.querySelector<HTMLInputElement>('.repo-form input')?.focus()
    }, 200)
    return () => window.clearTimeout(timer)
  }, [introOpen])

  useEffect(() => {
    const pointerQuery = window.matchMedia('(pointer: fine)')
    if (!pointerQuery.matches) return
    const cursor = document.querySelector<HTMLElement>('.precision-cursor')
    if (!cursor) return
    const moveCursor = (event: PointerEvent) => {
      cursor.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0) translate(-50%, -50%)`
    }
    const handleNodeHover = (event: Event) => {
      setPointerOnNode((event as CustomEvent<boolean>).detail)
    }
    window.addEventListener('pointermove', moveCursor, { passive: true })
    window.addEventListener('xray-node-hover', handleNodeHover)
    return () => {
      window.removeEventListener('pointermove', moveCursor)
      window.removeEventListener('xray-node-hover', handleNodeHover)
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      const typing = target instanceof HTMLElement
        && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      if (event.key.toLowerCase() === 'f' && !typing) {
        event.preventDefault()
        onFlyTo('__fit__')
        return
      }
      if (event.key !== 'Escape') return
      if (tokenOpen) setTokenOpen(false)
      else if (searchQuery) setSearchQuery('')
      else if (selected) {
        onSelect(null)
        onFlyTo('')
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onFlyTo, onSelect, searchQuery, selected, tokenOpen])

  return (
    <div className="hud-layer">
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
          searchQuery={searchQuery}
          searchResults={matches}
          onRepositoryChange={onRepositoryChange}
          onAnalyze={onAnalyze}
          onLoadSample={onLoadSample}
          onLoadLocal={onLoadLocal}
          onToggleAutoOrbit={onToggleAutoOrbit}
          onTokenChange={onTokenChange}
          onTokenSave={onSaveToken}
          onToggleToken={() => setTokenOpen((open) => !open)}
          onSearchQueryChange={setSearchQuery}
          onSelectFile={selectFile}
        />
        {error && (
          <div className="error-toast" role="alert">
            <span className="error-mark" aria-hidden="true">!</span>
            <span>{error}</span>
            <button type="button" aria-label="Dismiss error" onClick={onDismissError}>×</button>
          </div>
        )}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {selected ? (
          <motion.div
            key="selected-inspector"
            className="inspector-motion"
            initial={{ opacity: 0, filter: 'blur(4px)', y: 5 }}
            animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
            exit={{ opacity: 0, filter: 'blur(3px)', y: 3 }}
            transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.2, 0.8, 0.2, 1] }}
          >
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
          </motion.div>
        ) : null}
      </AnimatePresence>

      <Legend
        data={data}
        circularOnly={circularOnly}
        showOrphans={showOrphans}
        onToggleCircular={onToggleCircular}
        onToggleOrphans={onToggleOrphans}
      />

      <footer className="workspace-footer">
        <div className="workspace-count mono">{data.nodes.length} files <span>·</span> {data.links.length} links</div>
        <div className="shortcut-hints" aria-label="Keyboard and mouse controls">
          <span><kbd>/</kbd> search</span>
          <span><kbd>Esc</kbd> deselect</span>
          <span><kbd>F</kbd> fit graph <i>·</i> Drag orbit</span>
        </div>
        <div className="graph-status mono">
          <span>Built by Majji Sanjay</span>
          <span className="status-divider" aria-hidden="true">·</span>
          <a href="https://github.com/Sanju1207-hub/depgraph-3d" target="_blank" rel="noopener noreferrer">GitHub</a>
        </div>
      </footer>
      <div className={`precision-cursor${pointerOnNode ? ' is-active' : ''}`} aria-hidden="true" />
    </div>
  )
}
