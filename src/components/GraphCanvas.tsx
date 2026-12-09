import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import GraphErrorBoundary from './GraphErrorBoundary'
import GraphFallback from './GraphFallback'
import type { CodebaseGraphProps } from './GraphRenderer'

type GraphCanvasProps = Omit<CodebaseGraphProps, 'onWebGLError'>
const GraphRenderer = lazy(() => import('./GraphRenderer'))

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    if (!context) return false
    context.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

export default function GraphCanvas(props: GraphCanvasProps) {
  const [capability, setCapability] = useState<'checking' | 'ready' | 'unavailable'>('checking')
  const [runtimeError, setRuntimeError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const reportWebGLError = useCallback((error: Error) => setRuntimeError(error.message), [])
  const retry = useCallback(() => {
    setRuntimeError(null)
    setCapability('checking')
    setAttempt((value) => value + 1)
  }, [])

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setCapability(supportsWebGL() ? 'ready' : 'unavailable'))
    return () => window.cancelAnimationFrame(frame)
  }, [attempt])

  const fallbackMessage = capability === 'checking'
    ? 'Checking browser WebGL support…'
    : runtimeError ?? 'This browser or device could not create a WebGL context. Enable hardware acceleration or use the 2D file list below.'

  if (capability !== 'ready' || runtimeError) {
    return <GraphFallback data={props.data} message={fallbackMessage} onSelect={props.onSelect} onRetry={retry} />
  }

  return (
    <GraphErrorBoundary
      key={attempt}
      data={props.data}
      onSelect={props.onSelect}
      onRetry={retry}
    >
      <Suspense fallback={<GraphFallback data={props.data} message="Loading the 3D renderer…" onSelect={props.onSelect} onRetry={retry} />}>
        <GraphRenderer {...props} onWebGLError={reportWebGLError} />
      </Suspense>
    </GraphErrorBoundary>
  )
}
