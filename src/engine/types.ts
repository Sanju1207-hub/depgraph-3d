export interface SourceFile {
  id: string
  content: string
  lines: number
  language: 'TypeScript' | 'JavaScript'
  folder: string
  imports: string[]
  exports?: ExportItem[]
  importMetadata?: ImportLineMetadata[]
}

export type ExportKind = 'function' | 'const' | 'class' | 'interface' | 'type' | 'default'

export interface ExportItem {
  name: string
  kind: ExportKind
}

export interface ImportLineMetadata {
  lineNumber: number
  rawLine: string
  targetNodeId: string
}

export type RiskLevel = 'Low' | 'Medium' | 'Critical'

export interface GraphNode extends SourceFile {
  inDegree: number
  outDegree: number
  isOrphan: boolean
  isCircular: boolean
  risk: RiskLevel
  color: string
  x?: number
  y?: number
  z?: number
  vx?: number
  vy?: number
  vz?: number
}

export interface GraphLink {
  source: string | GraphNode
  target: string | GraphNode
  isCircular: boolean
}

export interface CodebaseGraphData {
  nodes: GraphNode[]
  links: GraphLink[]
}
