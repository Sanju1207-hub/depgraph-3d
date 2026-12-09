import type { ExportItem, GraphLink, GraphNode, ImportLineMetadata, SourceFile } from './types'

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

export function extractExports(code: string): ExportItem[] {
  const found = new Map<string, ExportItem['kind']>()
  const patterns: Array<[RegExp, ExportItem['kind']]> = [
    [/^\s*export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm, 'function'],
    [/^\s*export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm, 'const'],
    [/^\s*export\s+class\s+([A-Za-z_$][\w$]*)/gm, 'class'],
    [/^\s*export\s+interface\s+([A-Za-z_$][\w$]*)/gm, 'interface'],
    [/^\s*export\s+type\s+([A-Za-z_$][\w$]*)/gm, 'type'],
    [/^\s*export\s+enum\s+([A-Za-z_$][\w$]*)/gm, 'type'],
  ]
  for (const [pattern, kind] of patterns) {
    for (const match of code.matchAll(pattern)) found.set(match[1], kind)
  }
  const defaultPattern = /^\s*export\s+default\s+(?:(?:async\s+)?(?:function|class)\s+([A-Za-z_$][\w$]*))?/gm
  for (const match of code.matchAll(defaultPattern)) found.set(match[1] || 'default', 'default')
  for (const match of code.matchAll(/^\s*export\s*\{([^}]*)\}/gm)) {
    for (const item of match[1].split(',')) {
      const name = item.trim().split(/\s+as\s+/)[0]?.trim()
      if (name) found.set(name, 'const')
    }
  }
  return [...found].map(([name, kind]) => ({ name, kind }))
}

export function resolveRelativeImport(importer: string, specifier: string, available: Set<string>): string | undefined {
  const isAlias = specifier.startsWith('@/') || specifier === '@'
  if (!specifier.startsWith('.') && !isAlias) return undefined
  let bases: string[]
  if (isAlias) {
    const aliasPath = specifier.slice(2)
    bases = [`src/${aliasPath}`, aliasPath]
  } else {
    const parts = importer.split('/')
    parts.pop()
    for (const part of specifier.split('/')) {
      if (part === '.' || part === '') continue
      if (part === '..') parts.pop()
      else parts.push(part)
    }
    bases = [parts.join('/')]
  }
  for (const candidateBase of bases) {
    const hasJsExtension = /\.(?:js|jsx)$/i.test(candidateBase)
    const extensionless = candidateBase.replace(/\.(?:js|jsx)$/i, '')
    const extensions = hasJsExtension
      ? ['.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js', '/index.jsx']
      : EXTENSIONS
    const result = extensions.map((extension) => `${extensionless}${extension}`).find((candidate) => available.has(candidate))
    if (result) return result
  }
  return undefined
}

export function extractImportMetadata(code: string, importer: string, available: Set<string>): ImportLineMetadata[] {
  const metadata: ImportLineMetadata[] = []
  code.split(/\r?\n/).forEach((rawLine, index) => {
    const match = rawLine.match(/\b(?:import|export)\b[\s\S]*?\bfrom\s+['"]([^'"]+)['"]|^\s*import\s+['"]([^'"]+)['"]|(?:import|require)\s*\(\s*['"]([^'"]+)['"]\s*\)/)
    const specifier = match?.[1] ?? match?.[2] ?? match?.[3]
    if (!specifier) return
    const targetNodeId = resolveRelativeImport(importer, specifier, available)
    if (targetNodeId) metadata.push({ lineNumber: index + 1, rawLine, targetNodeId })
  })
  return metadata
}

export function createLinks(files: SourceFile[]): GraphLink[] {
  const available = new Set(files.map((file) => file.id))
  const links: GraphLink[] = []
  for (const file of files) {
    for (const specifier of file.imports) {
      const target = resolveRelativeImport(file.id, specifier, available)
      if (target && target !== file.id) links.push({ source: file.id, target, isCircular: false })
    }
  }
  return links
}

export function resolveAndAnalyze(files: SourceFile[]): { nodes: GraphNode[]; links: GraphLink[] } {
  const links = createLinks(files)
  const available = new Set(files.map((file) => file.id))
  const nodes: GraphNode[] = files.map((file, index) => ({
    ...file,
    exports: file.exports ?? extractExports(file.content),
    importMetadata: file.importMetadata ?? extractImportMetadata(file.content, file.id, available),
    inDegree: 0,
    outDegree: 0,
    isOrphan: false,
    isCircular: false,
    risk: 'Low',
    instability: 0,
    role: 'Balanced Module',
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
    const degree = node.inDegree + node.outDegree
    node.instability = degree ? node.outDegree / degree : 0
    node.role = node.instability <= 0.3 ? 'Core Foundation' : node.instability >= 0.7 ? 'Leaf / UI Module' : 'Balanced Module'
  }
  const reverse = new Map<string, string[]>()
  for (const link of links) {
    const source = typeof link.source === 'string' ? link.source : link.source.id
    const target = typeof link.target === 'string' ? link.target : link.target.id
    reverse.set(target, [...(reverse.get(target) ?? []), source])
  }
  for (const node of nodes) {
    const visited = new Set([node.id])
    const queue = [node.id]
    while (queue.length) {
      for (const dependent of reverse.get(queue.shift()!) ?? []) {
        if (!visited.has(dependent)) {
          visited.add(dependent)
          queue.push(dependent)
        }
      }
    }
    const dependentCount = visited.size - 1
    node.risk = node.isCircular || dependentCount >= 7 ? 'Critical' : dependentCount >= 3 ? 'Medium' : 'Low'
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
