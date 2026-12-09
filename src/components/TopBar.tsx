import { motion } from 'framer-motion'
import { Activity, Command, Crosshair, FolderOpen, GitBranch, LocateFixed, Search } from 'lucide-react'
import { useRef } from 'react'
import TokenPopover from './TokenPopover'
import type { CodebaseGraphData } from '../engine/types'

interface TopBarProps {
  data: CodebaseGraphData
  repository: string
  loading: boolean
  autoOrbit: boolean
  healthGrade: string
  token: string
  reducedMotion: boolean
  tokenOpen: boolean
  onRepositoryChange: (repository: string) => void
  onAnalyze: () => void
  onLoadSample: () => void
  onLoadLocal: (files: FileList) => void
  onToggleAutoOrbit: () => void
  onTokenChange: (token: string) => void
  onTokenSave: () => boolean
  onToggleToken: () => void
  onSearch: () => void
}

const transition = { duration: 0.38, ease: [0.16, 1, 0.3, 1] as const }

export default function TopBar({
  data,
  repository,
  loading,
  autoOrbit,
  healthGrade,
  token,
  reducedMotion,
  tokenOpen,
  onRepositoryChange,
  onAnalyze,
  onLoadSample,
  onLoadLocal,
  onToggleAutoOrbit,
  onTokenChange,
  onTokenSave,
  onToggleToken,
  onSearch,
}: TopBarProps) {
  const directoryRef = useRef<HTMLInputElement>(null)

  return (
    <motion.header
      className="topbar hud-panel"
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={transition}
    >
      <div className="brand-lockup">
        <span className="brand-mark"><Crosshair size={16} aria-hidden="true" /></span>
        <span className="brand-name">X-RAY</span>
        <span className="brand-separator" />
        <span className="repo-count mono">{data.nodes.length} FILES</span>
        <span className="health-grade" title="Repository health grade">
          <span>HEALTH</span><strong>{healthGrade}</strong>
        </span>
      </div>
      <form className="repo-form" aria-label="Analyze a GitHub repository" onSubmit={(event) => {
        event.preventDefault()
        onAnalyze()
      }}>
        <GitBranch size={15} aria-hidden="true" />
        <input
          aria-label="GitHub repository"
          placeholder="owner/repository"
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
        <button type="button" className="button button-quiet local-folder-button" aria-label="Choose local folder" onClick={() => directoryRef.current?.click()}>
          <FolderOpen size={14} aria-hidden="true" />Local Folder
        </button>
        <TokenPopover
          token={token}
          open={tokenOpen}
          onTokenChange={onTokenChange}
          onSave={onTokenSave}
          onToggle={onToggleToken}
        />
        <button type="button" className="button button-quiet sample-button" aria-label="Load sample repository" onClick={onLoadSample}>
          <Activity size={15} aria-hidden="true" />Sample Repo
        </button>
        <button
          type="button"
          className={`button button-quiet orbit-button ${autoOrbit ? 'is-on' : ''}`}
          aria-label="Toggle automatic camera orbit"
          aria-pressed={autoOrbit}
          disabled={reducedMotion}
          title={reducedMotion ? 'Auto-Orbit is disabled by the reduced motion preference' : undefined}
          onClick={onToggleAutoOrbit}
        >
          <LocateFixed size={15} aria-hidden="true" />Auto-Orbit<span className="toggle-dot" />
        </button>
        <button type="button" className="search-trigger" onClick={onSearch} aria-label="Search files">
          <Search size={15} aria-hidden="true" /><span>Find file</span><kbd><Command size={11} aria-hidden="true" /> K</kbd>
        </button>
      </div>
    </motion.header>
  )
}
