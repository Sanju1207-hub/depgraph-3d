import { useCallback, useEffect, useRef, useState } from 'react'
import CodebaseGraph from './components/CodebaseGraph'
import Hud from './components/Hud'
import { fetchGitHubRepository } from './engine/githubFetcher'
import { fetchLocalDirectory } from './engine/localFetcher'
import { getRepositoryHealthGrade } from './engine/graphAnalyzer'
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
  const [simulateEdit, setSimulateEdit] = useState(false)
  const [tourStep, setTourStep] = useState(-1)
  const [token, setToken] = useState(() => {
    try {
      return sessionStorage.getItem('codebase-xray-github-token') ?? ''
    } catch {
      return ''
    }
  })
  const [flyToNode, setFlyToNode] = useState<(id: string) => void>(() => () => {})
  const requestRef = useRef<AbortController | null>(null)
  const cursorRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => () => requestRef.current?.abort(), [])
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let targetX = -100
    let targetY = -100
    let currentX = -100
    let currentY = -100
    let frame = 0
    const onMove = (event: PointerEvent) => {
      targetX = event.clientX
      targetY = event.clientY
      const interactive = (event.target as Element).closest('button, a, input, .code-line, canvas')
      cursorRef.current?.classList.toggle('cursor-active', Boolean(interactive))
    }
    const animate = () => {
      currentX += (targetX - currentX) * 0.14
      currentY += (targetY - currentY) * 0.14
      if (cursorRef.current) cursorRef.current.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`
      frame = window.requestAnimationFrame(animate)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    frame = window.requestAnimationFrame(animate)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.cancelAnimationFrame(frame)
    }
  }, [])

  const analyzeRepository = useCallback(async () => {
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setLoading(true)
    setError(null)
    setSelected(null)
    setSimulateEdit(false)
    try {
      const graph = await fetchGitHubRepository(repository, controller.signal, token)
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
  }, [repository, token])

  const loadLocalDirectory = useCallback(async (files: FileList) => {
    requestRef.current?.abort()
    requestRef.current = null
    setLoading(true)
    setError(null)
    setSelected(null)
    setSimulateEdit(false)
    try {
      setData(await fetchLocalDirectory(files))
      const folderName = files[0]?.webkitRelativePath.split('/')[0] || 'Local folder'
      setRepository(`Local · ${folderName}`)
      setTourStep(-1)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not read the selected folder.')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadSample = useCallback(() => {
    requestRef.current?.abort()
    requestRef.current = null
    setLoading(false)
    setError(null)
    setRepository('')
    setSelected(null)
    setSimulateEdit(false)
    setData(SAMPLE_REPOSITORY)
    setTourStep(-1)
  }, [])

  const registerFlyTo = useCallback((flyTo: (id: string) => void) => setFlyToNode(() => flyTo), [])
  const handleSelect = useCallback((node: GraphNode | null) => {
    setSelected(node)
    if (!node) setSimulateEdit(false)
  }, [])
  const pauseOrbit = useCallback(() => setAutoOrbit(false), [])

  return (
    <main className="app-shell">
      <div className="film-grain" aria-hidden="true" />
      <div className="ambient-glow glow-amber" aria-hidden="true" />
      <div className="ambient-glow glow-vermilion" aria-hidden="true" />
      <div ref={cursorRef} className="trailing-cursor" aria-hidden="true" />
      <CodebaseGraph
        data={data}
        selectedId={selected?.id ?? null}
        circularOnly={circularOnly}
        showOrphans={showOrphans}
        autoOrbit={autoOrbit}
        onSelect={handleSelect}
        onInteraction={pauseOrbit}
        onFlyToReady={registerFlyTo}
        simulateEdit={simulateEdit}
        impactNodeId={selected?.id ?? null}
        tourStep={tourStep}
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
        simulateEdit={simulateEdit}
        onToggleSimulate={() => setSimulateEdit((value) => !value)}
        onLoadLocal={loadLocalDirectory}
        token={token}
        onTokenChange={setToken}
        onSaveToken={() => {
          try {
            if (token) sessionStorage.setItem('codebase-xray-github-token', token)
            else sessionStorage.removeItem('codebase-xray-github-token')
          } catch {
            setError('Could not save the token in this browser session.')
          }
        }}
        healthGrade={getRepositoryHealthGrade(data.nodes)}
        tourStep={tourStep}
        onTourStep={(step) => { setAutoOrbit(false); setTourStep(step) }}
      />
      <div className="canvas-vignette" aria-hidden="true" />
    </main>
  )
}

export default App
