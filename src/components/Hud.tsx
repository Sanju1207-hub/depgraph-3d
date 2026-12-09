import { useCallback, useEffect, useMemo, useState } from 'react'
import Legend from './Legend'
import NodeInspector from './NodeInspector'
import TopBar from './TopBar'
import type { CodebaseGraphData, GraphNode } from '../engine/types'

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
}

export default function Hud({
  data,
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
    const handleKeyDown = (event: KeyboardEvent) => {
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

      {selected ? (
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
      ) : (
        <aside className="node-inspector inspector-placeholder" aria-label="File inspector">
          <span className="inspector-kicker">FILE INSPECTOR</span>
          <span className="inspector-placeholder-state">NO FILE SELECTED</span>
        </aside>
      )}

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
          <span><kbd>Esc</kbd> clear / deselect</span>
          <span>Drag orbit <i>·</i> Scroll zoom</span>
        </div>
        <div className="graph-status mono">
          <span>Built by Majji Sanjay</span>
          <span className="status-divider" aria-hidden="true">·</span>
          <a href="https://github.com/Sanju1207-hub/depgraph-3d" target="_blank" rel="noopener noreferrer">GitHub</a>
        </div>
      </footer>
    </div>
  )
}
