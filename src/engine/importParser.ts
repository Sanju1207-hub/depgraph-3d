import type { GraphLink, GraphNode, SourceFile } from './types'

const IMPORT_PATTERNS = [
  /\bimport\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g,
  /\bexport\s+[\s\S]*?\s+from\s+['"]([^'"]+)['"]/g,
  /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
]

const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js', '/index.jsx']

export function parseImports(content: string): string[] {
  const found = new Set<string>()
  for (const pattern of IMPORT_PATTERNS) {
    for (const match of content.matchAll(pattern)) found.add(match[1])
  }
  return [...found]
}

function resolveImport(importer: string, specifier: string, available: Set<string>): string | undefined {
  if (!specifier.startsWith('.')) return undefined

  const parts = importer.split('/')
  parts.pop()
  for (const part of specifier.split('/')) {
    if (part === '.' || part === '') continue
    if (part === '..') parts.pop()
    else parts.push(part)
  }

  const base = parts.join('/')
  return EXTENSIONS.map((extension) => `${base}${extension}`).find((candidate) => available.has(candidate))
}

export function createLinks(files: SourceFile[]): GraphLink[] {
  const available = new Set(files.map((file) => file.id))
  const links: GraphLink[] = []
  for (const file of files) {
    for (const specifier of file.imports) {
      const target = resolveImport(file.id, specifier, available)
      if (target && target !== file.id) links.push({ source: file.id, target, isCircular: false })
    }
  }
  return links
}

export function resolveAndAnalyze(files: SourceFile[]): { nodes: GraphNode[]; links: GraphLink[] } {
  const links = createLinks(files)
  const nodes: GraphNode[] = files.map((file, index) => ({
    ...file,
    inDegree: 0,
    outDegree: 0,
    isOrphan: false,
    isCircular: false,
    color: folderColor(file.folder),
    x: Math.cos(index * 2.4) * 5,
    y: Math.sin(index * 1.7) * 5,
    z: Math.cos(index * 1.1) * 5,
  }))
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const circularLinks = markCircularLinks(nodes, links)

  for (const link of links) {
    const sourceId = typeof link.source === 'string' ? link.source : link.source.id
    const targetId = typeof link.target === 'string' ? link.target : link.target.id
    const source = byId.get(sourceId)
    const target = byId.get(targetId)
    if (source) source.outDegree += 1
    if (target) target.inDegree += 1
    if (circularLinks.has(`${sourceId}->${targetId}`)) link.isCircular = true
  }

  for (const node of nodes) {
    node.isOrphan = node.inDegree === 0 && node.outDegree === 0
    node.isCircular = circularLinks.has(node.id)
  }
  return { nodes, links }
}

function markCircularLinks(nodes: GraphNode[], links: GraphLink[]): Set<string> {
  const adjacency = new Map<string, string[]>()
  for (const node of nodes) adjacency.set(node.id, [])
  for (const link of links) {
    const source = typeof link.source === 'string' ? link.source : link.source.id
    const target = typeof link.target === 'string' ? link.target : link.target.id
    adjacency.get(source)?.push(target)
  }

  const state = new Map<string, number>()
  const stack: string[] = []
  const cycleNodes = new Set<string>()
  const cycleEdges = new Set<string>()

  const visit = (id: string) => {
    state.set(id, 1)
    stack.push(id)
    for (const next of adjacency.get(id) ?? []) {
      if (state.get(next) === 1) {
        const cycleStart = stack.lastIndexOf(next)
        for (let index = cycleStart; index < stack.length; index += 1) {
          cycleNodes.add(stack[index])
          cycleEdges.add(`${stack[index]}->${stack[index + 1] ?? next}`)
        }
        cycleEdges.add(`${id}->${next}`)
      } else if (!state.has(next)) {
        visit(next)
      }
    }
    stack.pop()
    state.set(id, 2)
  }

  for (const node of nodes) if (!state.has(node.id)) visit(node.id)
  return new Set([...cycleEdges, ...cycleNodes])
}

function folderColor(folder: string): string {
  const palette = ['#7DA6FF', '#6FC9B4', '#E3B76B', '#C19BEB', '#E58C83', '#78B9D2']
  let hash = 0
  for (const char of folder) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return palette[hash % palette.length]
}
