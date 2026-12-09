import { parseImports, resolveAndAnalyze } from '../engine/importParser'
import type { SourceFile } from '../engine/types'

const definitions: Array<[string, string, string]> = [
  ['src/main.tsx', "import App from './App';\nimport './index.css';", 'createRoot(document.getElementById("root")!).render(<App />)'],
  ['src/App.tsx', "import CodebaseGraph from './components/CodebaseGraph';\nimport Hud from './components/Hud';\nimport useGraphData from './hooks/useGraphData';\nimport { useGraphStore } from './store/graphStore';", 'export default function App() { return <CodebaseGraph /> }'],
  ['src/components/CodebaseGraph.tsx', "import { getBlastRadius } from '../engine/graphAnalyzer';\nimport { useGraphStore } from '../store/graphStore';\nimport { GraphNode } from '../engine/types';", 'export default function CodebaseGraph() { return <canvas /> }'],
  ['src/components/Hud.tsx', "import Inspector from './Inspector';\nimport Legend from './Legend';\nimport CommandMenu from './CommandMenu';\nimport Button from '../ui/Button';\nimport { useSettingsStore } from '../store/settingsStore';", 'export default function Hud() { return <header /> }'],
  ['src/components/Inspector.tsx', "import MetricCard from './MetricCard';\nimport Tooltip from '../ui/Tooltip';\nimport { getImports, getDependents } from '../engine/graphAnalyzer';\nimport { formatPath } from '../lib/formatPath';", 'export function Inspector() { return <aside /> }'],
  ['src/components/Legend.tsx', "import { folderColor } from '../lib/colors';\nimport Button from '../ui/Button';", 'export function Legend() { return <section /> }'],
  ['src/components/CommandMenu.tsx', "import { useHotkeys } from '../hooks/useHotkeys';\nimport { normalizeRepo } from '../utils/normalizeRepo';\nimport EmptyState from '../ui/EmptyState';", 'export function CommandMenu() { return <dialog /> }'],
  ['src/components/MetricCard.tsx', "import Tooltip from '../ui/Tooltip';", 'export function MetricCard() { return <article /> }'],
  ['src/engine/types.ts', '', 'export interface GraphNode { id: string; inDegree: number }'],
  ['src/engine/githubFetcher.ts', "import { parseImports } from './importParser';\nimport { resolveAndAnalyze } from './graphAnalyzer';\nimport { createGitHubClient } from '../api/client';\nimport { normalizeRepo } from '../utils/normalizeRepo';", 'export async function fetchRepository() { return [] }'],
  ['src/engine/importParser.ts', "import { resolvePath } from '../utils/resolvePath';\nimport type { GraphNode } from './types';", 'export function parseImports(source: string) { return [] }'],
  ['src/engine/graphAnalyzer.ts', "import { GraphNode } from './types';", 'export function getBlastRadius() { return new Set() }'],
  ['src/engine/sampleData.ts', "import { parseImports } from './importParser';\nimport { resolveAndAnalyze } from './graphAnalyzer';", 'export const sampleRepository = []'],
  ['src/hooks/useGraphData.ts', "import { fetchRepository } from '../engine/githubFetcher';\nimport { sampleRepository } from '../engine/sampleData';\nimport { useGraphStore } from '../store/graphStore';\nimport { Toast } from '../ui/Toast';", 'export function useGraphData() { return { data: sampleRepository } }'],
  ['src/hooks/useHotkeys.ts', "import { useSettingsStore } from '../store/settingsStore';\nimport { debounce } from '../utils/debounce';", 'export function useHotkeys() {}'],
  ['src/lib/cn.ts', '', 'export const cn = (...tokens: string[]) => tokens.filter(Boolean).join(" ")'],
  ['src/lib/formatPath.ts', "import { cn } from './cn';", 'export function formatPath(path: string) { return path }'],
  ['src/lib/colors.ts', "import type { GraphNode } from '../engine/types';", 'export function folderColor(node: GraphNode) { return "#7DA6FF" }'],
  ['src/lib/formatDuration.ts', '', 'export function formatDuration(ms: number) { return `${ms}ms` }'],
  ['src/store/graphStore.ts', "import { useGraphData } from '../hooks/useGraphData';\nimport { useSettingsStore } from './settingsStore';\nimport type { GraphNode } from '../engine/types';", 'export const useGraphStore = create(() => ({ selected: null }))'],
  ['src/store/settingsStore.ts', "import { create } from 'zustand';\nimport { cn } from '../lib/cn';", 'export const useSettingsStore = create(() => ({ autoOrbit: true }))'],
  ['src/api/client.ts', "import { createGitHubClient } from './repository';", 'export function createGitHubClient() { return fetch }'],
  ['src/api/repository.ts', "import { fetchTree } from './tree';\nimport { normalizeRepo } from '../utils/normalizeRepo';", 'export async function getRepository() { return fetchTree() }'],
  ['src/api/tree.ts', "import { fetchRawFile } from './rawFile';\nimport { resolvePath } from '../utils/resolvePath';", 'export async function fetchTree() { return [] }'],
  ['src/api/rawFile.ts', '', 'export async function fetchRawFile(path: string) { return path }'],
  ['src/ui/Button.tsx', "import { cn } from '../lib/cn';", 'export function Button() { return <button /> }'],
  ['src/ui/Tooltip.tsx', "import { cn } from '../lib/cn';", 'export function Tooltip() { return <span /> }'],
  ['src/ui/Spinner.tsx', "import { cn } from '../lib/cn';", 'export function Spinner() { return <span /> }'],
  ['src/ui/EmptyState.tsx', "import { Button } from './Button';\nimport { cn } from '../lib/cn';", 'export function EmptyState() { return <div /> }'],
  ['src/ui/Toast.tsx', "import { cn } from '../lib/cn';\nimport { useSettingsStore } from '../store/settingsStore';", 'export function Toast() { return <div /> }'],
  ['src/utils/debounce.ts', '', 'export function debounce<T extends (...args: never[]) => void>(fn: T) { return fn }'],
  ['src/utils/normalizeRepo.ts', "import { formatPath } from '../lib/formatPath';", 'export function normalizeRepo(repo: string) { return repo.trim() }'],
  ['src/utils/resolvePath.ts', "import { formatPath } from '../lib/formatPath';", 'export function resolvePath(path: string) { return path }'],
  ['tests/graphAnalyzer.test.ts', "import { getBlastRadius } from '../src/engine/graphAnalyzer';\nimport { sampleRepository } from '../src/engine/sampleData';", 'describe("graph analysis", () => { expect(getBlastRadius).toBeDefined() })'],
  ['docs/architecture.ts', '', 'export const architectureNotes = "Data flows from repository to graph."'],
]

const files: SourceFile[] = definitions.map(([id, imports, code]) => {
  const content = `${imports}${imports ? '\n\n' : ''}${code}`
  return {
    id,
    content,
    lines: content.split('\n').length,
    language: /\.(?:ts|tsx)$/i.test(id) ? 'TypeScript' : 'JavaScript',
    folder: id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : 'root',
    imports: parseImports(content),
  }
})

export const SAMPLE_REPOSITORY = resolveAndAnalyze(files)
