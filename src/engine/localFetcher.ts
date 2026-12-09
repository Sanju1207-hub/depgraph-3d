import { parseImports, resolveAndAnalyze } from './importParser'
import type { CodebaseGraphData, SourceFile } from './types'

const SOURCE_FILE = /\.(?:ts|tsx|js|jsx)$/i
const IGNORED_PATH = /(^|\/)(?:node_modules|dist|build|\.git)(\/|$)/i

export async function fetchLocalDirectory(files: FileList | File[]): Promise<CodebaseGraphData> {
  const entries = Array.from(files)
    .filter((file) => SOURCE_FILE.test(file.name) && !IGNORED_PATH.test(file.webkitRelativePath || file.name))
  if (!entries.length) throw new Error('No TypeScript or JavaScript files were found in that folder.')

  const sources: SourceFile[] = await Promise.all(entries.map(async (file) => {
    const content = await file.text()
    const id = file.webkitRelativePath.split('/').slice(1).join('/') || file.name
    return {
      id,
      content,
      lines: content.split(/\r?\n/).length,
      language: /\.(?:ts|tsx)$/i.test(file.name) ? 'TypeScript' : 'JavaScript',
      folder: id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : 'root',
      imports: parseImports(content),
    }
  }))
  return resolveAndAnalyze(sources)
}
