import type { GraphLink, GraphNode, RiskLevel } from './types'

export interface ImpactResult {
  tier1: string[]
  tier2: string[]
  safeCount: number
  totalDependents: number
}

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

export function getTieredImpact(nodeId: string, links: GraphLink[], nodeCount: number): ImpactResult {
  const dependents = new Map<string, string[]>()
  for (const link of links) {
    const importer = idOf(link.source)
    const imported = idOf(link.target)
    const current = dependents.get(imported) ?? []
    if (!current.includes(importer)) current.push(importer)
    dependents.set(imported, current)
  }

  const tier1 = [...new Set(dependents.get(nodeId) ?? [])]
  const visited = new Set<string>([nodeId, ...tier1])
  const tier2: string[] = []
  for (const direct of tier1) {
    for (const indirect of dependents.get(direct) ?? []) {
      if (!visited.has(indirect)) {
        visited.add(indirect)
        tier2.push(indirect)
      }
    }
  }
  let changed = true
  while (changed) {
    changed = false
    for (const dependent of [...tier2]) {
      for (const indirect of dependents.get(dependent) ?? []) {
        if (!visited.has(indirect)) {
          visited.add(indirect)
          tier2.push(indirect)
          changed = true
        }
      }
    }
  }
  return {
    tier1,
    tier2,
    safeCount: Math.max(0, nodeCount - visited.size),
    totalDependents: visited.size - 1,
  }
}

export function getRiskLevel(dependentCount: number, isCircular: boolean): RiskLevel {
  if (isCircular || dependentCount >= 7) return 'Critical'
  if (dependentCount >= 3) return 'Medium'
  return 'Low'
}

export function getRepositoryHealthGrade(nodes: GraphNode[]): string {
  if (!nodes.length) return '—'
  const circular = nodes.filter((node) => node.isCircular).length
  const critical = nodes.filter((node) => node.risk === 'Critical').length
  const orphans = nodes.filter((node) => node.isOrphan).length
  const score = Math.max(0, 100
    - (circular / nodes.length) * 30
    - (critical / nodes.length) * 45
    - (orphans / nodes.length) * 20)
  if (score >= 90) return 'A'
  if (score >= 80) return 'B'
  if (score >= 70) return 'C'
  if (score >= 60) return 'D'
  return 'F'
}
