import { useCallback, useState } from 'react'
import GraphCanvas from './components/GraphCanvas'
import Hud from './components/Hud'
import IntroSplash from './components/IntroSplash'
import { getRepositoryHealthGrade } from './engine/graphAnalyzer'
import { useGraphControls } from './hooks/useGraphControls'
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion'
import { useRepositorySession } from './hooks/useRepositorySession'
import './App.css'

const INTRO_SEEN_KEY = 'xray-intro-seen'

function hasSeenIntro(): boolean {
  try {
    return sessionStorage.getItem(INTRO_SEEN_KEY) === '1'
  } catch (error) {
    console.warn('Could not read intro state from sessionStorage.', error)
    return false
  }
}

function App() {
  const [showIntro, setShowIntro] = useState(() => !hasSeenIntro())
  const session = useRepositorySession()
  const graph = useGraphControls()
  const prefersReducedMotion = usePrefersReducedMotion()
  const autoOrbit = graph.autoOrbit && !prefersReducedMotion
  const dismissIntro = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, '1')
    } catch (error) {
      console.warn('Could not save intro state to sessionStorage.', error)
    }
    setShowIntro(false)
  }, [])
  const flyTo = (id: string) => {
    graph.pauseOrbit()
    graph.flyToNode(id)
  }

  const loadSample = () => {
    session.loadSample()
    graph.selectNode(null)
  }

  const analyzeRepository = () => {
    graph.selectNode(null)
    return session.analyzeRepository()
  }

  const loadLocalDirectory = (files: FileList) => {
    graph.selectNode(null)
    return session.loadLocalDirectory(files)
  }

  return (
    <main className="app-shell">
      <div className="app-content">
        <GraphCanvas
          data={session.data}
          selectedId={graph.selected?.id ?? null}
          circularOnly={graph.circularOnly}
          showOrphans={graph.showOrphans}
          autoOrbit={autoOrbit}
          onSelect={graph.selectNode}
          onInteraction={graph.pauseOrbit}
          onFlyToReady={graph.registerFlyTo}
          simulateEdit={graph.simulateEdit}
          impactNodeId={graph.selected?.id ?? null}
        />
        <Hud
          data={session.data}
          introOpen={showIntro}
          selected={graph.selected}
          repository={session.repository}
          loading={session.loading}
          error={session.error}
          autoOrbit={autoOrbit}
          circularOnly={graph.circularOnly}
          showOrphans={graph.showOrphans}
          onRepositoryChange={session.updateRepository}
          onAnalyze={analyzeRepository}
          onLoadSample={loadSample}
          onToggleAutoOrbit={graph.toggleAutoOrbit}
          onToggleCircular={graph.toggleCircularOnly}
          onToggleOrphans={graph.toggleOrphans}
          onSelect={graph.selectNode}
          onFlyTo={flyTo}
          onDismissError={session.dismissError}
          simulateEdit={graph.simulateEdit}
          onToggleSimulate={graph.toggleSimulateEdit}
          onLoadLocal={loadLocalDirectory}
          token={session.token}
          reducedMotion={prefersReducedMotion}
          onTokenChange={session.setToken}
          onSaveToken={session.saveToken}
          healthGrade={getRepositoryHealthGrade(session.data.nodes)}
        />
      </div>
      <IntroSplash show={showIntro} reducedMotion={prefersReducedMotion} onDismiss={dismissIntro} />
    </main>
  )
}

export default App
