import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Copy, Crosshair, FileCode2, LocateFixed, X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { getDependents, getImports, getTieredImpact } from '../engine/graphAnalyzer'
import type { CodebaseGraphData, GraphNode } from '../engine/types'

interface NodeInspectorProps {
  data: CodebaseGraphData
  selected: GraphNode
  simulateEdit: boolean
  onToggleSimulate: () => void
  onClose: () => void
  onSelect: (node: GraphNode) => void
  onFlyTo: (id: string) => void
}

type InspectorTab = 'overview' | 'code' | 'impact'

const tabs: Array<{ id: InspectorTab; index: string; label: string }> = [
  { id: 'overview', index: '01', label: 'OVERVIEW' },
  { id: 'code', index: '02', label: 'CODE' },
  { id: 'impact', index: '03', label: 'IMPACT' },
]

const tabEase = [0.16, 1, 0.3, 1] as const

function nodeById(data: CodebaseGraphData, id: string): GraphNode | undefined {
  return data.nodes.find((node) => node.id === id)
}

function syntaxLine(line: string): ReactNode[] {
  const parts = line.split(/(\/\/.*$|".*?"|'.*?'|`.*?`|\b(?:const|let|var|function|class|interface|type|enum|import|from|export|default|return|async|await|extends|implements|new|true|false|null|undefined)\b|\b\d+(?:\.\d+)?\b)/g)
  return parts.map((part, index) => {
    let className = 'syntax-text'
    if (/^\/\//.test(part)) className = 'syntax-comment'
    else if (/^["'`]/.test(part)) className = 'syntax-string'
    else if (/^(const|let|var|function|class|interface|type|enum|import|from|export|default|return|async|await|extends|implements|new|true|false|null|undefined)$/.test(part)) className = 'syntax-keyword'
    else if (/^\d/.test(part)) className = 'syntax-number'
    return <span className={className} key={`${index}-${part}`}>{part}</span>
  })
}

function formatKind(kind: string): string {
  if (kind === 'function') return 'fn'
  if (kind === 'default') return 'default'
  return kind
}

export default function NodeInspector({
  data,
  selected,
  simulateEdit,
  onToggleSimulate,
  onClose,
  onSelect,
  onFlyTo,
}: NodeInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>('overview')
  const [history, setHistory] = useState<GraphNode[]>([])
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const [reportState, setReportState] = useState<'idle' | 'copied' | 'error'>('idle')
  const [checkState, setCheckState] = useState<{ nodeId: string; ids: Set<string> }>({ nodeId: selected.id, ids: new Set() })
  const checked = checkState.nodeId === selected.id ? checkState.ids : new Set<string>()
  const directImports = useMemo(() => getImports(selected.id, data.links).map((id) => nodeById(data, id)).filter((node): node is GraphNode => Boolean(node)), [data, selected.id])
  const directDependents = useMemo(() => getDependents(selected.id, data.links).map((id) => nodeById(data, id)).filter((node): node is GraphNode => Boolean(node)), [data, selected.id])
  const impact = useMemo(() => getTieredImpact(selected.id, data.links, data.nodes.length), [data.links, data.nodes.length, selected.id])
  const exports = selected.exports ?? []
  const importMetadata = selected.importMetadata ?? []
  const sourceLines = (selected.content || '').split(/\r?\n/)

  const pickNode = (node: GraphNode) => {
    setHistory((current) => [...current, selected].slice(-12))
    onSelect(node)
    onFlyTo(node.id)
  }

  const jumpFromImport = (nodeId: string) => {
    const target = nodeById(data, nodeId)
    if (target) pickNode(target)
  }

  const stepBack = () => {
    const previous = history[history.length - 1]
    if (!previous) return
    setHistory((current) => current.slice(0, -1))
    onSelect(previous)
    onFlyTo(previous.id)
  }

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(selected.content || '')
      setCopied(true)
      setCopyError(false)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      setCopied(false)
      setCopyError(true)
    }
  }

  const copyRiskReport = async () => {
    const lines = [
      `## PR Risk Report: \`${selected.id}\``,
      '',
      `- **Risk:** ${selected.risk}`,
      `- **Instability Index:** ${selected.instability.toFixed(2)}`,
      `- **Module Role:** ${selected.role}`,
      `- **Circular Dependency:** ${selected.isCircular ? 'Yes' : 'No'}`,
      `- **Tier 1 direct dependents:** ${impact.tier1.length}`,
      `- **Tier 2 indirect dependents:** ${impact.tier2.length}`,
      '',
      '### Testing checklist',
      ...impact.tier1.map((id) => `- [ ] Direct: \`${id}\``),
      ...impact.tier2.map((id) => `- [ ] Regression: \`${id}\``),
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setReportState('copied')
      window.setTimeout(() => setReportState('idle'), 1600)
    } catch {
      setReportState('error')
    }
  }

  const toggleCheck = (id: string) => {
    setCheckState((current) => {
      const base = current.nodeId === selected.id ? current.ids : new Set<string>()
      const next = new Set(base)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return { nodeId: selected.id, ids: next }
    })
  }

  const renderChecklist = (title: string, ids: string[], tierClass: string) => (
    <section className="impact-checklist">
      <div className="impact-checklist-title"><span>{title}</span><span className="mono">{ids.length}</span></div>
      {ids.map((id, index) => {
        const node = nodeById(data, id)
        if (!node) return null
        return (
          <motion.div
            className={`checklist-row ${checked.has(id) ? 'checked' : ''} ${tierClass}`}
            key={id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.09, duration: 0.35, ease: tabEase }}
          >
            <button type="button" className="checklist-box" aria-label={`Mark ${id} tested`} onClick={() => toggleCheck(id)}>
              {checked.has(id) && <Check size={11} />}
            </button>
            <span className="checklist-path mono">{id}</span>
            <button type="button" className="checklist-focus" onClick={() => onFlyTo(id)}><Crosshair size={12} />Focus</button>
          </motion.div>
        )
      })}
      {!ids.length && <div className="impact-empty">No files in this tier</div>}
    </section>
  )

  return (
    <motion.aside
      className="node-inspector hud-panel"
      initial={{ opacity: 0, x: 36, filter: 'blur(8px)' }}
      animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
      exit={{ opacity: 0, x: 26, filter: 'blur(6px)' }}
      transition={{ duration: 0.55, ease: tabEase }}
      aria-label="Code and impact inspector"
    >
      <header className="inspector-header">
        <div className="inspector-index-row">
          <span className="eyebrow">CODE &amp; IMPACT</span>
          <button type="button" className="icon-button" aria-label="Close inspector" onClick={onClose}><X size={15} /></button>
        </div>
        <div className="inspector-file">
          <span className="folder-dot" style={{ backgroundColor: selected.color }} />
          <div>
            <strong>{selected.id.split('/').pop()}</strong>
            <span className="mono">{selected.id}</span>
          </div>
        </div>
        {history.length > 0 && (
          <button type="button" className="back-breadcrumb" onClick={stepBack}><ArrowLeft size={12} />Back to {history[history.length - 1].id.split('/').pop()}</button>
        )}
        <nav className="inspector-tabs" aria-label="Inspector tabs">
          {tabs.map((item) => (
            <button type="button" key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>
              <span>{item.index}</span>{item.label}
            </button>
          ))}
        </nav>
      </header>

      <div className="inspector-tab-body">
        <AnimatePresence mode="wait">
          {tab === 'overview' && (
            <motion.div key="overview" className="inspector-tab" initial={{ opacity: 0, y: -6, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -6, filter: 'blur(6px)' }} transition={{ duration: 0.28, ease: tabEase }}>
              <div className="metric-strip">
                <div><span>In-Degree</span><strong className="mono">{selected.inDegree}</strong></div>
                <div><span>Out-Degree</span><strong className="mono">{selected.outDegree}</strong></div>
                <div><span>Risk</span><strong className={`risk-badge risk-${selected.risk.toLowerCase()}`}>{selected.risk}</strong></div>
              </div>
              <div className="instability-card">
                <span>Engineering Coupling</span>
                <strong className="mono">{selected.instability.toFixed(2)}</strong>
                <span className="role-badge">{selected.role}</span>
              </div>
              <section className="inspector-section export-section">
                <div className="section-title"><FileCode2 size={14} /><span>Exports</span><span className="list-count mono">{String(exports.length).padStart(2, '0')}</span></div>
                <div className="export-list">
                  {exports.map((item, index) => (
                    <motion.div className="export-row" key={`${item.kind}-${item.name}`} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.09, duration: 0.35, ease: tabEase }}>
                      <span className="export-kind mono">{formatKind(item.kind)}</span><span className="mono">{item.name}</span>
                    </motion.div>
                  ))}
                  {!exports.length && <div className="inspector-empty">No detected exports</div>}
                </div>
              </section>
              <section className="inspector-section">
                <div className="section-title"><ArrowRight size={14} /><span>Direct Dependents</span><span className="list-count mono">{String(directDependents.length).padStart(2, '0')}</span></div>
                <div className="quick-list">
                  {directDependents.map((node, index) => <motion.button type="button" key={node.id} initial={{ opacity: 0, x: 5 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.07, duration: 0.32, ease: tabEase }} onClick={() => pickNode(node)}><LocateFixed size={12} /><span className="mono">{node.id}</span><ArrowRight size={12} /></motion.button>)}
                  {!directDependents.length && <div className="inspector-empty">No direct dependents</div>}
                </div>
              </section>
              <section className="inspector-section">
                <div className="section-title"><ArrowLeft size={14} /><span>Direct Dependencies</span><span className="list-count mono">{String(directImports.length).padStart(2, '0')}</span></div>
                <div className="quick-list">
                  {directImports.map((node, index) => <motion.button type="button" key={node.id} initial={{ opacity: 0, x: 5 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.07, duration: 0.32, ease: tabEase }} onClick={() => pickNode(node)}><LocateFixed size={12} /><span className="mono">{node.id}</span><ArrowRight size={12} /></motion.button>)}
                  {!directImports.length && <div className="inspector-empty">No direct dependencies</div>}
                </div>
              </section>
            </motion.div>
          )}

          {tab === 'code' && (
            <motion.div key="code" className="inspector-tab code-tab" initial={{ opacity: 0, y: 8, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -6, filter: 'blur(6px)' }} transition={{ duration: 0.28, ease: tabEase }}>
              <div className="code-toolbar">
                <span className="mono">{selected.language} · {sourceLines.length} lines</span>
                <button type="button" onClick={copyCode}>{copied ? <Check size={13} /> : <Copy size={13} />}{copied ? 'Copied' : copyError ? 'Copy failed' : 'Copy'}</button>
              </div>
              <div className="code-view" role="region" aria-label={`Source code for ${selected.id}`}>
                {sourceLines.map((line, index) => {
                  const importMeta = importMetadata.find((item) => item.lineNumber === index + 1)
                  return (
                    <button type="button" className={`code-line ${importMeta ? 'linked-import' : ''}`} key={`${index}-${line}`} onClick={() => importMeta && jumpFromImport(importMeta.targetNodeId)} disabled={!importMeta}>
                      <span className="line-number mono">{String(index + 1).padStart(3, ' ')}</span>
                      <code>{syntaxLine(line)}</code>
                      {importMeta && <span className="jump-badge"><Crosshair size={10} />Jump in 3D</span>}
                    </button>
                  )
                })}
              </div>
            </motion.div>
          )}

          {tab === 'impact' && (
            <motion.div key="impact" className="inspector-tab" initial={{ opacity: 0, y: 8, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -6, filter: 'blur(6px)' }} transition={{ duration: 0.28, ease: tabEase }}>
              <button type="button" className={`simulate-button ${simulateEdit ? 'active' : ''}`} onClick={onToggleSimulate}><span>{simulateEdit ? 'Simulation Active' : 'Simulate Edit'}</span><span className="simulate-state mono">{simulateEdit ? 'ON' : 'OFF'}</span></button>
              <button type="button" className="risk-report-button" onClick={copyRiskReport}><Copy size={13} />{reportState === 'copied' ? 'Copied' : reportState === 'error' ? 'Copy failed' : 'Copy PR Risk Report'}</button>
              <div className="impact-summary">
                <div><span>Direct</span><strong className="mono tier-direct">{impact.tier1.length}</strong></div>
                <div><span>Indirect</span><strong className="mono tier-indirect">{impact.tier2.length}</strong></div>
                <div><span>Safe</span><strong className="mono">{impact.safeCount}</strong></div>
              </div>
              {renderChecklist('Tier 1 — Test First (Direct)', impact.tier1, 'tier1')}
              {renderChecklist('Tier 2 — Regression Check (Indirect)', impact.tier2, 'tier2')}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.aside>
  )
}
