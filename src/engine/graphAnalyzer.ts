import type { GraphLink, GraphNode } from './types'

function idOf(endpoint: string | GraphNode): string {
  return typeof endpoint === 'string' ? endpoint : endpoint.id
}

export function getBlastRadius(nodeId: string, links: GraphLink[]): Set<string> {
  const dependents = new Map<string, string[]>()
  for (const link of links) {
    const importer = idOf(link.source)
    const imported = idOf(link.target)
    const current = dependents.get(imported) ?? []
    current.push(importer)
    dependents.set(imported, current)
  }

  const visited = new Set<string>([nodeId])
  const queue = [nodeId]
  while (queue.length) {
    const current = queue.shift()!
    for (const dependent of dependents.get(current) ?? []) {
      if (!visited.has(dependent)) {
        visited.add(dependent)
        queue.push(dependent)
      }
    }
  }
  visited.delete(nodeId)
  return visited
}

export function getImports(nodeId: string, links: GraphLink[]): string[] {
  return links.filter((link) => idOf(link.source) === nodeId).map((link) => idOf(link.target))
}

export function getDependents(nodeId: string, links: GraphLink[]): string[] {
  return links.filter((link) => idOf(link.target) === nodeId).map((link) => idOf(link.source))
}
