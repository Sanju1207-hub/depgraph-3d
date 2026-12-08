import { parseImports, resolveAndAnalyze } from './importParser'
import type { CodebaseGraphData, SourceFile } from './types'

interface GitTreeEntry {
  path: string
  type: string
  url: string
}

interface GitRepository {
  default_branch: string
}

const SOURCE_FILE = /\.(?:ts|tsx|js|jsx)$/i
const IGNORED_PATH = /(^|\/)(?:node_modules|dist)(\/|$)/
const MAX_FILES = 200
const BATCH_SIZE = 15

async function githubJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    signal,
    headers: { Accept: 'application/vnd.github+json' },
  })
  if (!response.ok) {
    throw new Error(`GitHub request failed (${response.status}): ${url}`)
  }
  return response.json() as Promise<T>
}

export async function fetchGitHubRepository(repository: string, signal?: AbortSignal): Promise<CodebaseGraphData> {
  const match = repository.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').match(/^([^/]+)\/([^/]+)$/)
  if (!match) throw new Error('Enter a GitHub repository as owner/repo.')

  const [, owner, repo] = match
  const apiRoot = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
  const details = await githubJson<GitRepository>(apiRoot, signal)
  const tree = await githubJson<{ tree: GitTreeEntry[]; truncated?: boolean }>(
    `${apiRoot}/git/trees/${encodeURIComponent(details.default_branch)}?recursive=1`,
    signal,
  )
  if (tree.truncated) {
    throw new Error('GitHub truncated this repository tree; select a smaller repository to analyze it completely.')
  }

  const entries = tree.tree
    .filter((entry) => entry.type === 'blob' && SOURCE_FILE.test(entry.path) && !IGNORED_PATH.test(entry.path))
    .slice(0, MAX_FILES)
  if (!entries.length) throw new Error('No supported source files were found in that repository.')

  const files: SourceFile[] = []
  for (let start = 0; start < entries.length; start += BATCH_SIZE) {
    const batch = entries.slice(start, start + BATCH_SIZE)
    const contents = await Promise.all(batch.map(async (entry) => {
      const branchPath = details.default_branch.split('/').map(encodeURIComponent).join('/')
      const response = await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/${branchPath}/${entry.path.split('/').map(encodeURIComponent).join('/')}`, { signal })
      if (!response.ok) throw new Error(`Could not fetch ${entry.path} (${response.status}).`)
      return response.text()
    }))
    batch.forEach((entry, index) => {
      const content = contents[index]
      const id = entry.path
      files.push({
        id,
        content,
        lines: content.split(/\r?\n/).length,
        language: /\.(?:ts|tsx)$/i.test(id) ? 'TypeScript' : 'JavaScript',
        folder: id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : 'root',
        imports: parseImports(content),
      })
    })
  }
  return resolveAndAnalyze(files)
}
