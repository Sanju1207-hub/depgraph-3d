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

interface GitHubFileContent {
  content: string
  encoding: string
}

interface GitHubErrorResponse {
  message?: string
}

const SOURCE_FILE = /\.(?:ts|tsx|js|jsx)$/i
const IGNORED_PATH = /(^|\/)(?:node_modules|dist|build|\.git)(\/|$)/i
const MAX_FILES = 200
const BATCH_SIZE = 15

async function githubJson<T>(url: string, signal?: AbortSignal, token?: string): Promise<T> {
  const response = await fetch(url, {
    signal,
    headers: {
      Accept: 'application/vnd.github+json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
  if (!response.ok) {
    if (response.status === 403 || response.status === 429) {
      const reset = response.headers.get('x-ratelimit-reset')
      const resetTime = reset ? Number(reset) : NaN
      const retryAt = Number.isFinite(resetTime) ? new Date(resetTime * 1000).toLocaleTimeString() : null
      throw new Error(`GitHub rate limit or access restriction (${response.status}).${retryAt ? ` Try again after ${retryAt}.` : ' Try again later or check your token.'}`)
    }
    let message = response.statusText
    try {
      const body = await response.json() as GitHubErrorResponse
      if (body.message) message = body.message
    } catch {
      message = response.statusText || 'Unknown GitHub API error'
    }
    throw new Error(`GitHub request failed (${response.status}): ${message}`)
  }
  return response.json() as Promise<T>
}

function parseRepositoryName(input: string): [string, string] {
  const value = input.trim()
  let path = value
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value)
      if (url.hostname.toLowerCase() !== 'github.com') throw new Error()
      path = url.pathname.replace(/^\/|\/$/g, '')
    } catch {
      throw new Error('Enter a GitHub repository as owner/repo or a github.com repository URL.')
    }
  }
  const match = path.replace(/\.git$/i, '').match(/^([A-Za-z0-9-]+)\/([A-Za-z0-9_.-]+)$/)
  if (!match) throw new Error('Enter a GitHub repository as owner/repo or a github.com repository URL.')
  return [match[1], match[2]]
}

export async function fetchGitHubRepository(repository: string, signal?: AbortSignal, token?: string): Promise<CodebaseGraphData> {
  const [owner, repo] = parseRepositoryName(repository)
  const apiRoot = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
  const details = await githubJson<GitRepository>(apiRoot, signal, token)
  const tree = await githubJson<{ tree: GitTreeEntry[]; truncated?: boolean }>(
    `${apiRoot}/git/trees/${encodeURIComponent(details.default_branch)}?recursive=1`,
    signal,
    token,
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
      const response = await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/${branchPath}/${entry.path.split('/').map(encodeURIComponent).join('/')}`, {
        signal,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      })
      if (response.ok) return response.text()
      if (!token && (response.status === 403 || response.status === 429)) {
        throw new Error(`GitHub rate limit or access restriction (${response.status}) while fetching ${entry.path}. Try again later or use an optional GitHub token.`)
      }
      if (!token) throw new Error(`Could not fetch ${entry.path} (${response.status}).`)
      const path = entry.path.split('/').map(encodeURIComponent).join('/')
      const privateContent = await githubJson<GitHubFileContent>(
        `${apiRoot}/contents/${path}?ref=${encodeURIComponent(details.default_branch)}`,
        signal,
        token,
      )
      if (privateContent.encoding !== 'base64') throw new Error(`GitHub returned an unsupported encoding for ${entry.path}.`)
      const binary = atob(privateContent.content.replace(/\s/g, ''))
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
      return new TextDecoder().decode(bytes)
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
