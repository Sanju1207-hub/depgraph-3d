import { useCallback, useEffect, useRef, useState } from 'react'
import CodebaseGraph from './components/CodebaseGraph'
import Hud from './components/Hud'
import { fetchGitHubRepository } from './engine/githubFetcher'
import { SAMPLE_REPOSITORY } from './engine/sampleData'
import type { GraphNode } from './engine/types'
import './App.css'

function App() {
  const [data, setData] = useState(SAMPLE_REPOSITORY)
  const [selected, setSelected] = useState<GraphNode | null>(null)
  const [repository, setRepository] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [autoOrbit, setAutoOrbit] = useState(true)
  const [circularOnly, setCircularOnly] = useState(false)
  const [showOrphans, setShowOrphans] = useState(true)
  const [flyToNode, setFlyToNode] = useState<(id: string) => void>(() => () => {})
  const requestRef = useRef<AbortController | null>(null)

  useEffect(() => () => requestRef.current?.abort(), [])

  const analyzeRepository = useCallback(async () => {
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setLoading(true)
    setError(null)
    setSelected(null)
    try {
      const graph = await fetchGitHubRepository(repository, controller.signal)
      setData(graph)
    } catch (reason) {
      if (reason instanceof Error && reason.name !== 'AbortError') {
        setError(reason.message)
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null
        setLoading(false)
      }
    }
  }, [repository])

  const loadSample = useCallback(() => {
    requestRef.current?.abort()
    requestRef.current = null
    setLoading(false)
    setError(null)
    setRepository('')
    setSelected(null)
    setData(SAMPLE_REPOSITORY)
  }, [])

  const registerFlyTo = useCallback((flyTo: (id: string) => void) => setFlyToNode(() => flyTo), [])
  const handleSelect = useCallback((node: GraphNode | null) => setSelected(node), [])
  const pauseOrbit = useCallback(() => setAutoOrbit(false), [])

  return (
    <main className="app-shell">
      <CodebaseGraph
        data={data}
        selectedId={selected?.id ?? null}
        circularOnly={circularOnly}
        showOrphans={showOrphans}
        autoOrbit={autoOrbit}
        onSelect={handleSelect}
        onInteraction={pauseOrbit}
        onFlyToReady={registerFlyTo}
      />
      <Hud
        data={data}
        selected={selected}
        repository={repository}
        loading={loading}
        error={error}
        autoOrbit={autoOrbit}
        circularOnly={circularOnly}
        showOrphans={showOrphans}
        onRepositoryChange={(value) => { setRepository(value); setError(null) }}
        onAnalyze={analyzeRepository}
        onLoadSample={loadSample}
        onToggleAutoOrbit={() => setAutoOrbit((value) => !value)}
        onToggleCircular={() => setCircularOnly((value) => !value)}
        onToggleOrphans={() => setShowOrphans((value) => !value)}
        onSelect={handleSelect}
        onFlyTo={flyToNode}
        onDismissError={() => setError(null)}
      />
      <div className="canvas-vignette" aria-hidden="true" />
    </main>
  )
}

export default App
