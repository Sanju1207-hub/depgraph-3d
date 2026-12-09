import { useCallback, useState } from 'react'
import type { GraphNode } from '../engine/types'

export function useGraphControls() {
  const [selected, setSelected] = useState<GraphNode | null>(null)
  const [autoOrbit, setAutoOrbit] = useState(true)
  const [circularOnly, setCircularOnly] = useState(false)
  const [showOrphans, setShowOrphans] = useState(true)
  const [simulateEdit, setSimulateEdit] = useState(false)
  const [tourStep, setTourStep] = useState(-1)
  const [flyToNode, setFlyToNode] = useState<(id: string) => void>(() => () => {})

  const registerFlyTo = useCallback((flyTo: (id: string) => void) => setFlyToNode(() => flyTo), [])
  const selectNode = useCallback((node: GraphNode | null) => {
    setSelected(node)
    if (!node) setSimulateEdit(false)
  }, [])
  const toggleAutoOrbit = useCallback(() => setAutoOrbit((value) => !value), [])
  const toggleCircularOnly = useCallback(() => setCircularOnly((value) => !value), [])
  const toggleOrphans = useCallback(() => setShowOrphans((value) => !value), [])
  const toggleSimulateEdit = useCallback(() => setSimulateEdit((value) => !value), [])
  const setTourChapter = useCallback((step: number) => {
    setAutoOrbit(false)
    setTourStep(step)
  }, [])
  const pauseOrbit = useCallback(() => setAutoOrbit(false), [])

  return {
    selected,
    autoOrbit,
    circularOnly,
    showOrphans,
    simulateEdit,
    tourStep,
    flyToNode,
    registerFlyTo,
    selectNode,
    toggleAutoOrbit,
    toggleCircularOnly,
    toggleOrphans,
    toggleSimulateEdit,
    setTourChapter,
    pauseOrbit,
  }
}
