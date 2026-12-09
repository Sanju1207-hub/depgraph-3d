import { useEffect, useRef, useState } from 'react'
import TokenPopover from './TokenPopover'
import type { CodebaseGraphData, GraphNode } from '../engine/types'

interface TopBarProps {
  data: CodebaseGraphData
  repository: string
  loading: boolean
  autoOrbit: boolean
  healthGrade: string
  token: string
  reducedMotion: boolean
  tokenOpen: boolean
  searchQuery: string
  searchResults: GraphNode[]
  onRepositoryChange: (repository: string) => void
  onAnalyze: () => void
  onLoadSample: () => void
  onLoadLocal: (files: FileList) => void
  onToggleAutoOrbit: () => void
  onTokenChange: (token: string) => void
  onTokenSave: () => boolean
  onToggleToken: () => void
  onSearchQueryChange: (query: string) => void
  onSelectFile: (node: GraphNode) => void
}

export default function TopBar({
  data,
  repository,
  loading,
  autoOrbit,
  healthGrade,
  token,
  reducedMotion,
  tokenOpen,
  searchQuery,
  searchResults,
  onRepositoryChange,
  onAnalyze,
  onLoadSample,
  onLoadLocal,
  onToggleAutoOrbit,
  onTokenChange,
  onTokenSave,
  onToggleToken,
  onSearchQueryChange,
  onSelectFile,
}: TopBarProps) {
  const directoryRef = useRef<HTMLInputElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const [activeResult, setActiveResult] = useState(0)
  const listId = 'file-search-results'

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target
      const typing = target instanceof HTMLElement
        && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      const searchShortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k'
      if (!searchShortcut && (event.key !== '/' || typing)) return
      event.preventDefault()
      searchRef.current?.focus()
    }

    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  const activeIndex = Math.min(activeResult, Math.max(searchResults.length - 1, 0))

  const chooseResult = (node: GraphNode) => {
    onSelectFile(node)
    searchRef.current?.blur()
  }

  return (
    <header className="topbar">
      <div className="brand-lockup" aria-label="Codebase X-Ray">
        <svg className="brand-mark" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 5.5 12 9l7-4M5 5.5v13l7-3.5 7 3.5v-13M12 9v5.5" />
          <circle cx="5" cy="5.5" r="1.5" /><circle cx="19" cy="5.5" r="1.5" />
          <circle cx="12" cy="9" r="1.5" /><circle cx="12" cy="14.5" r="1.5" />
        </svg>
        <span className="brand-name">X-RAY</span>
        <span className="brand-separator" aria-hidden="true" />
        <span className="repo-count mono">{data.nodes.length} files</span>
        <span className="health-grade" title="Repository health grade"><span>GRADE</span><strong>{healthGrade}</strong></span>
      </div>

      <form className="repo-form" aria-label="Analyze a GitHub repository" onSubmit={(event) => {
        event.preventDefault()
        onAnalyze()
      }}>
        <span className="field-prefix mono">REPO</span>
        <input
          aria-label="GitHub repository"
          placeholder="owner/repo"
          value={repository}
          onChange={(event) => onRepositoryChange(event.target.value)}
          spellCheck={false}
          autoComplete="url"
        />
        {loading && <span className="loading-dot" aria-label="Loading repository" />}
        <button type="submit" className="button button-primary" disabled={loading}>
          {loading ? 'Loading' : 'Analyze'}
        </button>
      </form>

      <div className="file-search">
        <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.8" cy="6.8" r="4.3" /><path d="m10 10 3.5 3.5" /></svg>
        <input
          ref={searchRef}
          role="combobox"
          aria-label="Find a file"
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={Boolean(searchQuery.trim())}
          aria-activedescendant={searchResults[activeIndex] ? `file-option-${activeIndex}` : undefined}
          autoComplete="off"
          placeholder="Find file  /"
          value={searchQuery}
          onChange={(event) => {
            onSearchQueryChange(event.target.value)
            setActiveResult(0)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' && searchResults.length) {
              event.preventDefault()
              setActiveResult((index) => Math.min(index + 1, searchResults.length - 1))
            } else if (event.key === 'ArrowUp' && searchResults.length) {
              event.preventDefault()
              setActiveResult((index) => Math.max(index - 1, 0))
            } else if (event.key === 'Enter' && searchResults[activeIndex]) {
              event.preventDefault()
              chooseResult(searchResults[activeIndex])
            } else if (event.key === 'Escape') {
              onSearchQueryChange('')
              searchRef.current?.blur()
            }
          }}
        />
        {searchQuery && (
          <button type="button" className="search-clear" aria-label="Clear file search" onClick={() => {
            onSearchQueryChange('')
            searchRef.current?.focus()
          }}>×</button>
        )}
        {searchQuery.trim() && (
          <div className="file-search-results" id={listId} role="listbox" aria-label="Matching files">
            {searchResults.length ? searchResults.map((node, index) => (
              <button
                type="button"
                id={`file-option-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                className={`file-search-option${index === activeIndex ? ' active' : ''}`}
                key={node.id}
                onMouseEnter={() => setActiveResult(index)}
                onClick={() => chooseResult(node)}
              >
                <span className="mono">{node.id}</span>
                <span className="search-degree mono">{node.inDegree} in · {node.outDegree} out</span>
              </button>
            )) : <div className="search-empty">No matching files</div>}
          </div>
        )}
      </div>

      <div className="topbar-actions">
        <input
          className="directory-input"
          ref={directoryRef}
          type="file"
          multiple
          webkitdirectory=""
          onChange={(event) => {
            if (event.currentTarget.files?.length) onLoadLocal(event.currentTarget.files)
            event.currentTarget.value = ''
          }}
          aria-label="Choose local folder"
        />
        <button type="button" className="button button-quiet local-folder-button" onClick={() => directoryRef.current?.click()}>
          <span className="control-glyph mono" aria-hidden="true">DIR</span>Folder
        </button>
        <TokenPopover
          token={token}
          open={tokenOpen}
          onTokenChange={onTokenChange}
          onSave={onTokenSave}
          onToggle={onToggleToken}
        />
        <button type="button" className="button button-quiet sample-button" onClick={onLoadSample}>
          <span className="control-glyph mono" aria-hidden="true">EX</span>Sample
        </button>
        <button
          type="button"
          className={`button button-quiet orbit-button ${autoOrbit ? 'is-on' : ''}`}
          aria-label="Toggle automatic camera orbit"
          aria-pressed={autoOrbit}
          disabled={reducedMotion}
          title={reducedMotion ? 'Auto orbit disabled by reduced motion preference' : undefined}
          onClick={onToggleAutoOrbit}
        >
          <span className="orbit-glyph" aria-hidden="true" />Orbit
        </button>
      </div>
    </header>
  )
}
