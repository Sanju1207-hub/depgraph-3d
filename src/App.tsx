import { useCallback, useState } from 'react'
import GraphCanvas from './components/GraphCanvas'
import Hud from './components/Hud'
import IntroSplash from './components/IntroSplash'
import { getRepositoryHealthGrade } from './engine/graphAnalyzer'
import { useGraphControls } from './hooks/useGraphControls'
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion'
import { useRepositorySession } from './hooks/useRepositorySession'
import './App.css'

function App() {
  const [showIntro, setShowIntro] = useState(true)
  const session = useRepositorySession()
  const graph = useGraphControls()
  const prefersReducedMotion = usePrefersReducedMotion()
  const autoOrbit = graph.autoOrbit && !prefersReducedMotion
  const dismissIntro = useCallback(() => setShowIntro(false), [])

  const loadSample = () => {
    session.loadSample()
    graph.selectNode(null)
    graph.setTourChapter(-1)
  }

  const analyzeRepository = () => {
    graph.selectNode(null)
    return session.analyzeRepository()
  }

  const loadLocalDirectory = (files: FileList) => {
    graph.selectNode(null)
    graph.setTourChapter(-1)
    return session.loadLocalDirectory(files)
  }

  return (
    <main className="app-shell">
      <div className="app-content" inert={showIntro} aria-hidden={showIntro}>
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
          tourStep={graph.tourStep}
        />
        <Hud
          data={session.data}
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
          onFlyTo={graph.flyToNode}
          onDismissError={session.dismissError}
          simulateEdit={graph.simulateEdit}
          onToggleSimulate={graph.toggleSimulateEdit}
          onLoadLocal={loadLocalDirectory}
          token={session.token}
          reducedMotion={prefersReducedMotion}
          onTokenChange={session.setToken}
          onSaveToken={session.saveToken}
          healthGrade={getRepositoryHealthGrade(session.data.nodes)}
          tourStep={graph.tourStep}
          onTourStep={graph.setTourChapter}
        />
      </div>
      <IntroSplash show={showIntro} reducedMotion={prefersReducedMotion} onDismiss={dismissIntro} />
    </main>
  )
}

export default App
