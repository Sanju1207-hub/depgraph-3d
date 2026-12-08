export interface SourceFile {
  id: string
  content: string
  lines: number
  language: 'TypeScript' | 'JavaScript'
  folder: string
  imports: string[]
}

export interface GraphNode extends SourceFile {
  inDegree: number
  outDegree: number
  isOrphan: boolean
  isCircular: boolean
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
