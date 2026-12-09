import { AlertTriangle, RotateCw } from 'lucide-react'
import type { CodebaseGraphData, GraphNode } from '../engine/types'

interface GraphFallbackProps {
  data: CodebaseGraphData
  message: string
  onSelect: (node: GraphNode | null) => void
  onRetry: () => void
}

export default function GraphFallback({ data, message, onSelect, onRetry }: GraphFallbackProps) {
  return (
    <section className="graph-fallback" aria-labelledby="graph-fallback-title">
      <header className="graph-fallback-header">
        <div className="graph-fallback-heading">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <h1 id="graph-fallback-title">3D view unavailable</h1>
            <p>{message}</p>
          </div>
        </div>
        <button type="button" className="fallback-retry" onClick={onRetry}>
          <RotateCw size={14} aria-hidden="true" /> Retry 3D
        </button>
      </header>
      <div className="fallback-summary" aria-label="Repository summary">
        <span><strong>{data.nodes.length}</strong> files</span>
        <span><strong>{data.links.length}</strong> imports</span>
        <span><strong>{data.nodes.filter((node) => node.isCircular).length}</strong> circular files</span>
        <span><strong>{data.nodes.filter((node) => node.isOrphan).length}</strong> orphans</span>
      </div>
      <div className="fallback-list-wrap">
        <h2>Files and dependencies</h2>
        <ul className="fallback-list">
          {data.nodes.map((node) => (
            <li key={node.id}>
              <button type="button" onClick={() => onSelect(node)}>
                <span className="fallback-file">
                  <i style={{ backgroundColor: node.color }} aria-hidden="true" />
                  <span>{node.id}</span>
                </span>
                <span className="fallback-degrees">
                  {node.inDegree} imports · {node.outDegree} dependents
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
