import { useCallback, useEffect, useRef, useState } from 'react'
import { SAMPLE_REPOSITORY } from '../data/sampleRepository'
import { fetchGitHubRepository } from '../engine/githubFetcher'
import { fetchLocalDirectory } from '../engine/localFetcher'
import type { CodebaseGraphData } from '../engine/types'

const TOKEN_STORAGE_KEY = 'codebase-xray-github-token'

function readToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function useRepositorySession() {
  const [data, setData] = useState<CodebaseGraphData>(SAMPLE_REPOSITORY)
  const [repository, setRepository] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState(readToken)
  const requestRef = useRef<AbortController | null>(null)
  const operationRef = useRef(0)

  useEffect(() => () => {
    operationRef.current += 1
    requestRef.current?.abort()
  }, [])

  const updateRepository = useCallback((value: string) => {
    setRepository(value)
    setError(null)
  }, [])

  const analyzeRepository = useCallback(async () => {
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    const operation = ++operationRef.current
    setLoading(true)
    setError(null)
    try {
      const graph = await fetchGitHubRepository(repository, controller.signal, token)
      if (operation === operationRef.current) setData(graph)
    } catch (reason) {
      if (reason instanceof Error && reason.name !== 'AbortError' && operation === operationRef.current) {
        setError(reason.message)
      }
    } finally {
      if (operation === operationRef.current) {
        requestRef.current = null
        setLoading(false)
      }
    }
  }, [repository, token])

  const loadLocalDirectory = useCallback(async (files: FileList) => {
    requestRef.current?.abort()
    requestRef.current = null
    const operation = ++operationRef.current
    setLoading(true)
    setError(null)
    try {
      const graph = await fetchLocalDirectory(files)
      if (operation === operationRef.current) {
        setData(graph)
        const folderName = files[0]?.webkitRelativePath.split('/')[0] || 'Local folder'
        setRepository(`Local · ${folderName}`)
      }
    } catch (reason) {
      if (operation === operationRef.current) {
        setError(reason instanceof Error ? reason.message : 'Could not read the selected folder.')
      }
    } finally {
      if (operation === operationRef.current) setLoading(false)
    }
  }, [])

  const loadSample = useCallback(() => {
    operationRef.current += 1
    requestRef.current?.abort()
    requestRef.current = null
    setLoading(false)
    setError(null)
    setRepository('')
    setData(SAMPLE_REPOSITORY)
  }, [])

  const saveToken = useCallback(() => {
    try {
      if (token) sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
      else sessionStorage.removeItem(TOKEN_STORAGE_KEY)
      return true
    } catch {
      setError('Could not save the token in this browser session.')
      return false
    }
  }, [token])

  const dismissError = useCallback(() => setError(null), [])

  return {
    data,
    repository,
    loading,
    error,
    token,
    setToken,
    updateRepository,
    analyzeRepository,
    loadLocalDirectory,
    loadSample,
    saveToken,
    dismissError,
  }
}
