import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ForceGraph3D, { type ForceGraphMethods, type LinkObject, type NodeObject } from 'react-force-graph-3d'
import {
  BufferGeometry,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Color,
  FogExp2,
  GridHelper,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { getBlastRadius, getImports, getTieredImpact } from '../engine/graphAnalyzer'
import type { CodebaseGraphData, GraphLink, GraphNode } from '../engine/types'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

export interface CodebaseGraphProps {
  data: CodebaseGraphData
  selectedId: string | null
  circularOnly: boolean
  showOrphans: boolean
  autoOrbit: boolean
  onSelect: (node: GraphNode | null) => void
  onInteraction: () => void
  onFlyToReady: (flyTo: (id: string) => void) => void
  simulateEdit: boolean
  impactNodeId: string | null
  tourStep: number
  onWebGLError: (error: Error) => void
}

const sphereGeometry = new SphereGeometry(2.2, 12, 10)
const hubGeometry = new IcosahedronGeometry(3.1, 0)
const lanternCoreGeometry = new SphereGeometry(1.7, 16, 12)
const lanternCageGeometry = new IcosahedronGeometry(4.5, 1)
const entryGeometry = new OctahedronGeometry(2.8, 0)
const entryRingGeometry = new TorusGeometry(5.1, 0.045, 6, 48)
const gatePillarGeometry = new CylinderGeometry(0.13, 0.18, 4.8, 6)
const ringGeometry = new TorusGeometry(4.5, 0.075, 6, 48)
const ringMaterial = new MeshBasicMaterial({ color: '#E7EDF7', transparent: true, opacity: 0.48 })
const selectedRingMaterial = new MeshBasicMaterial({ color: '#ECEAE4', transparent: true, opacity: 0.74 })
const tier1RingMaterial = new MeshBasicMaterial({ color: '#E04836', transparent: true, opacity: 0.86 })
const tier2RingMaterial = new MeshBasicMaterial({ color: '#E8943A', transparent: true, opacity: 0.78 })
const cycleRingMaterial = new MeshBasicMaterial({ color: '#E04836', transparent: true, opacity: 0.72 })
const lanternCoreMaterial = new MeshStandardMaterial({ color: '#C6A36B', emissive: '#9B622C', emissiveIntensity: 0.24, roughness: 0.38, metalness: 0.24 })
const lanternCageMaterial = new MeshBasicMaterial({ color: '#E8943A', wireframe: true, transparent: true, opacity: 0.5 })
const gateMaterial = new MeshStandardMaterial({ color: '#243B42', emissive: '#54B9C1', emissiveIntensity: 0.23, metalness: 0.72, roughness: 0.28 })
const cycleNodeMaterial = new MeshStandardMaterial({ color: '#451C20', emissive: '#E04836', emissiveIntensity: 0.34, roughness: 0.38, metalness: 0.18 })
const hubNodeMaterial = new MeshStandardMaterial({ color: '#30251A', emissive: '#9B622C', emissiveIntensity: 0.12, metalness: 0.55, roughness: 0.42 })
const materialCache = new Map<string, MeshStandardMaterial>()
const frostedMaterialCache = new Map<string, MeshPhysicalMaterial>()
const linkMaterialCache = new Map<string, LineBasicMaterial>()
const starGeometry = new BufferGeometry()
const starPositions = new Float32Array(1500)
let seed = 41
for (let index = 0; index < starPositions.length; index += 1) {
  seed = (seed * 16807) % 2147483647
  starPositions[index] = (seed / 2147483647 - 0.5) * 950
}
starGeometry.setAttribute('position', new Float32BufferAttribute(starPositions, 3))
const starMaterial = new PointsMaterial({ color: '#A8B4C7', size: 0.8, transparent: true, opacity: 0.22, sizeAttenuation: true })

function nodeMaterial(color: string, dimmed = false): MeshStandardMaterial {
  const key = `${color}:${dimmed ? 'dim' : 'bright'}`
  const cached = materialCache.get(key)
  if (cached) return cached
  const material = new MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: dimmed ? 0.025 : 0.16,
    roughness: 0.48,
    metalness: 0.08,
    transparent: dimmed,
    opacity: dimmed ? 0.08 : 1,
    depthWrite: !dimmed,
  })
  materialCache.set(key, material)
  return material
}

function linkMaterial(color: string, opacity: number): LineBasicMaterial {
  const key = `${color}:${opacity}`
  const cached = linkMaterialCache.get(key)
  if (cached) return cached
  const material = new LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
  linkMaterialCache.set(key, material)
  return material
}

function frostedMaterial(color: string, dimmed: boolean): MeshPhysicalMaterial {
  const key = `${color}:${dimmed ? 'dim' : 'active'}`
  const cached = frostedMaterialCache.get(key)
  if (cached) return cached
  const material = new MeshPhysicalMaterial({
    color: '#111820',
    emissive: color,
    emissiveIntensity: dimmed ? 0.02 : 0.11,
    roughness: 0.42,
    metalness: 0.34,
    transmission: 0,
    transparent: dimmed,
    opacity: dimmed ? 0.1 : 1,
    depthWrite: !dimmed,
    clearcoat: 0.62,
    clearcoatRoughness: 0.24,
  })
  frostedMaterialCache.set(key, material)
  return material
}

function endpointId(endpoint: string | GraphNode): string {
  return typeof endpoint === 'string' ? endpoint : endpoint.id
}

export default function GraphRenderer({
  data,
  selectedId,
  circularOnly,
  showOrphans,
  autoOrbit,
  onSelect,
  onInteraction,
  onFlyToReady,
  simulateEdit,
  impactNodeId,
  tourStep,
  onWebGLError,
}: CodebaseGraphProps) {
  const graphRef = useRef<ForceGraphMethods<NodeObject<GraphNode>, LinkObject<GraphNode, GraphLink>> | undefined>(undefined)
  const objectsRef = useRef(new Map<string, Group>())
  const selectedRef = useRef<string | null>(selectedId)
  const hoveredRef = useRef<string | null>(null)
  const dataRef = useRef(data)
  const nodesByIdRef = useRef(new Map(data.nodes.map((node) => [node.id, node])))
  const cameraTimerRef = useRef<number | null>(null)
  const orbitAngleRef = useRef(0)
  const previousFrameTimeRef = useRef(0)
  const parallaxTargetRef = useRef({ x: 0, y: 0 })
  const parallaxCurrentRef = useRef({ x: 0, y: 0 })
  const pointerDownRef = useRef(false)
  const [tier2ReadyForNode, setTier2ReadyForNode] = useState<string | null>(null)
  const reducedMotion = usePrefersReducedMotion()
  const tier2Ready = simulateEdit && impactNodeId !== null && tier2ReadyForNode === impactNodeId
  const hubIds = useMemo(() => new Set(
    [...data.nodes]
      .sort((a, b) => b.inDegree - a.inDegree)
      .slice(0, Math.max(1, Math.ceil(data.nodes.length * 0.12)))
      .filter((node) => node.inDegree > 0)
      .map((node) => node.id),
  ), [data.nodes])
  const driftPhases = useMemo(() => new Map(data.nodes.map((node) => [
    node.id,
    node.id.split('').reduce((sum, character) => sum + character.charCodeAt(0), 0) * 0.017,
  ])), [data.nodes])
  const stars = useMemo(() => new Points(starGeometry, starMaterial), [])
  const dustGeometry = useMemo(() => {
    const geometry = new BufferGeometry()
    const positions = new Float32Array(180 * 3)
    let value = 173
    for (let index = 0; index < positions.length; index += 1) {
      value = (value * 16807) % 2147483647
      positions[index] = (value / 2147483647 - 0.5) * 520
    }
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    return geometry
  }, [])
  const dust = useMemo(() => new Points(dustGeometry, new PointsMaterial({
    color: '#D8C8A9',
    size: 0.48,
    transparent: true,
    opacity: 0.22,
    sizeAttenuation: true,
  })), [dustGeometry])
  const rain = useMemo(() => {
    const geometry = new BufferGeometry()
    const positions = new Float32Array(210 * 3)
    let value = 917
    for (let index = 0; index < positions.length; index += 1) {
      value = (value * 16807) % 2147483647
      positions[index] = (value / 2147483647 - 0.5) * 460
    }
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    return new Points(geometry, new PointsMaterial({ color: '#8198A5', size: 0.25, transparent: true, opacity: 0.17, sizeAttenuation: true }))
  }, [])

  useEffect(() => {
    selectedRef.current = selectedId
    dataRef.current = data
    nodesByIdRef.current = new Map(data.nodes.map((node) => [node.id, node]))
  }, [data, selectedId])

  useEffect(() => {
    if (!simulateEdit || !impactNodeId) return
    const timer = window.setTimeout(() => setTier2ReadyForNode(impactNodeId), 150)
    return () => window.clearTimeout(timer)
  }, [impactNodeId, simulateEdit])

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      parallaxTargetRef.current = {
        x: (event.clientX / window.innerWidth - 0.5) * 2,
        y: (event.clientY / window.innerHeight - 0.5) * 2,
      }
    }
    const releasePointer = () => { pointerDownRef.current = false }
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointerup', releasePointer, { passive: true })
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', releasePointer)
    }
  }, [])

  const nodeThreeObject = useCallback((node: GraphNode) => {
    const group = new Group()
    group.userData.nodeId = node.id
    const isHub = hubIds.has(node.id)
    const isEntry = node.inDegree === 0 && node.outDegree > 0
    const isCircular = node.isCircular
    group.userData.kind = isCircular ? 'cycle' : isHub ? 'hub' : isEntry ? 'entry' : 'module'
    const geometry = isEntry ? entryGeometry : isHub || isCircular ? hubGeometry : sphereGeometry
    const material = isCircular
      ? cycleNodeMaterial
      : isHub
      ? hubNodeMaterial
      : isEntry
        ? gateMaterial
        : frostedMaterial(node.color, false)
    const mesh = new Mesh(geometry, material)
    group.userData.nodeBody = mesh
    group.userData.baseMaterial = material
    group.add(mesh)
    if (isHub) {
      const core = new Mesh(lanternCoreGeometry, lanternCoreMaterial)
      group.userData.lanternCore = core
      group.add(core)
      const cage = new Mesh(lanternCageGeometry, lanternCageMaterial)
      group.userData.lanternCage = cage
      group.add(cage)
    }
    if (isEntry) {
      const ring = new Mesh(entryRingGeometry, gateMaterial)
      ring.rotation.x = Math.PI / 2
      group.userData.gatewayRing = ring
      group.add(ring)
      for (const x of [-1.6, 1.6]) {
        const pillar = new Mesh(gatePillarGeometry, gateMaterial)
        pillar.position.set(x, 0, 0)
        group.add(pillar)
      }
    }
    const ring = new Mesh(ringGeometry, ringMaterial)
    ring.visible = false
    group.userData.selectionRing = ring
    group.add(ring)
    objectsRef.current.set(node.id, group)
    return group
  }, [hubIds])

  const highlightedIds = useMemo(() => {
    if (simulateEdit && impactNodeId) {
      const impact = getTieredImpact(impactNodeId, data.links, data.nodes.length)
      return new Set([impactNodeId, ...impact.tier1, ...impact.tier2])
    }
    if (!selectedId) return null
    const ids = new Set([selectedId, ...getImports(selectedId, data.links), ...getBlastRadius(selectedId, data.links)])
    return ids
  }, [data.links, data.nodes.length, impactNodeId, selectedId, simulateEdit])
  const impactWaves = useMemo(() => simulateEdit && impactNodeId
    ? getTieredImpact(impactNodeId, data.links, data.nodes.length)
    : null, [data.links, data.nodes.length, impactNodeId, simulateEdit])
  useEffect(() => {
    const nodeIds = new Set(data.nodes.map((node) => node.id))
    for (const id of objectsRef.current.keys()) {
      if (!nodeIds.has(id)) objectsRef.current.delete(id)
    }
  }, [data.nodes])
  const visibleNodes = useCallback((node: GraphNode) => showOrphans || !node.isOrphan, [showOrphans])
  const visibleLinks = useCallback((link: GraphLink) => {
    if (circularOnly && !link.isCircular) return false
    if (!showOrphans) {
      const source = data.nodes.find((node) => node.id === endpointId(link.source))
      const target = data.nodes.find((node) => node.id === endpointId(link.target))
      if (source?.isOrphan || target?.isOrphan) return false
    }
    return true
  }, [circularOnly, data.nodes, showOrphans])
  const isHighlightedLink = useCallback((link: GraphLink) => !highlightedIds
    || highlightedIds.has(endpointId(link.source))
    || highlightedIds.has(endpointId(link.target)), [highlightedIds])
  const linkColor = useCallback((link: GraphLink) => {
    const source = endpointId(link.source)
    const target = endpointId(link.target)
    if (simulateEdit && impactWaves) {
      if (impactWaves.tier1.includes(source) || impactWaves.tier1.includes(target)) return '#E04836'
      if (tier2Ready && (impactWaves.tier2.includes(source) || impactWaves.tier2.includes(target))) return '#E8943A'
      return '#1D2227'
    }
    if (link.isCircular) return '#EF4444'
    if (highlightedIds && !isHighlightedLink(link)) return '#343a45'
    return '#667487'
  }, [highlightedIds, impactWaves, isHighlightedLink, simulateEdit, tier2Ready])
  const linkLineMaterial = useCallback((link: GraphLink) => {
    const source = endpointId(link.source)
    const target = endpointId(link.target)
    if (simulateEdit && impactWaves) {
      if (impactWaves.tier1.includes(source) || impactWaves.tier1.includes(target)) return linkMaterial('#E04836', 0.92)
      if (tier2Ready && (impactWaves.tier2.includes(source) || impactWaves.tier2.includes(target))) return linkMaterial('#E8943A', 0.82)
      return linkMaterial('#1D2227', 0.12)
    }
    if (link.isCircular) return linkMaterial('#EF4444', 0.92)
    if (highlightedIds && !isHighlightedLink(link)) return linkMaterial('#343a45', 0.08)
    return linkMaterial('#667487', highlightedIds ? 0.68 : 0.48)
  }, [highlightedIds, impactWaves, isHighlightedLink, simulateEdit, tier2Ready])
  const linkWidth = useCallback((link: GraphLink) => link.isCircular ? 1.15 : 0.45, [])

  const flyToPoint = useCallback((position: Vector3, target: Vector3, durationOverride?: number) => {
    const graph = graphRef.current
    if (!graph) return
    const camera = graph.camera()
    const controls = graph.controls() as OrbitControls
    const start = camera.position.clone()
    const startTarget = controls.target.clone()
    const duration = reducedMotion ? 1 : durationOverride ?? 1250
    const started = performance.now()
    const animateCamera = (now: number) => {
      const raw = Math.min(1, (now - started) / duration)
      const decay = 7
      const end = 1 - (1 + decay) * Math.exp(-decay)
      const eased = raw >= 1 ? 1 : (1 - (1 + decay * raw) * Math.exp(-decay * raw)) / end
      camera.position.lerpVectors(start, position, eased)
      controls.target.lerpVectors(startTarget, target, eased)
      controls.update()
      if (raw < 1) {
        cameraTimerRef.current = window.requestAnimationFrame(animateCamera)
      } else {
        cameraTimerRef.current = null
      }
    }
    if (cameraTimerRef.current !== null) cancelAnimationFrame(cameraTimerRef.current)
    cameraTimerRef.current = window.requestAnimationFrame(animateCamera)
  }, [reducedMotion])
  const flyTo = useCallback((id: string) => {
    if (!id) {
      flyToPoint(new Vector3(0, 40, 260), new Vector3(0, 0, 0))
      return
    }
    const node = dataRef.current.nodes.find((candidate) => candidate.id === id)
    if (!node) return
    const target = new Vector3(node.x ?? 0, node.y ?? 0, node.z ?? 0)
    const direction = target.clone().normalize()
    if (!direction.length()) direction.set(0, 0, 1)
    const position = target.clone().add(direction.multiplyScalar(40)).add(new Vector3(14, 8, 0))
    flyToPoint(position, target, 1250)
  }, [flyToPoint])

  useEffect(() => {
    onFlyToReady(flyTo)
  }, [flyTo, onFlyToReady])

  useEffect(() => {
    const graph = graphRef.current
    if (!graph) return
    const canvas = graph.renderer().domElement
    graph.renderer().setPixelRatio(Math.min(window.devicePixelRatio, 2))
    const onContextLost = (event: Event) => {
      event.preventDefault()
      onWebGLError(new Error('The WebGL context was lost. Retry 3D or use the 2D file list below.'))
    }
    canvas.addEventListener('webglcontextlost', onContextLost)
    const scene = graph.scene()
    scene.background = new Color(0x060a0d)
    scene.fog = new FogExp2(0x050a0e, 0.0022)
    const camera = graph.camera()
    if (camera instanceof PerspectiveCamera) {
      camera.fov = 43
      camera.updateProjectionMatrix()
    }
    camera.position.set(0, 0, 185)
    camera.lookAt(0, 0, 0)
    scene.add(stars)
    if (!reducedMotion) scene.add(dust, rain)
    const fill = new HemisphereLight('#C8D1DC', '#151A20', 0.72)
    scene.add(fill)
    const keyLight = new DirectionalLight('#DCE4EC', 1.25)
    keyLight.position.set(-85, 110, 95)
    scene.add(keyLight)
    const rimLight = new DirectionalLight('#8299B0', 0.42)
    rimLight.position.set(95, 28, -105)
    scene.add(rimLight)
    const grid = new GridHelper(520, 52, '#34414D', '#1B252E')
    grid.position.y = -72
    const gridMaterials = Array.isArray(grid.material) ? grid.material : [grid.material]
    for (const material of gridMaterials) {
      material.transparent = true
      material.opacity = 0.14
      material.depthWrite = false
    }
    scene.add(grid)
    const controls = graph.controls() as OrbitControls
    controls.enableDamping = true
    controls.dampingFactor = 0.075
    controls.rotateSpeed = 0.72
    controls.zoomSpeed = 0.86
    return () => {
      scene.remove(stars, dust, rain, fill, keyLight, rimLight, grid)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      grid.geometry.dispose()
      for (const material of gridMaterials) material.dispose()
    }
  }, [dust, onWebGLError, rain, reducedMotion, stars])

  useEffect(() => () => {
    for (const geometry of [sphereGeometry, hubGeometry, lanternCoreGeometry, lanternCageGeometry, entryGeometry, entryRingGeometry, gatePillarGeometry, ringGeometry, starGeometry]) {
      geometry.dispose()
    }
    for (const material of [
      ringMaterial,
      selectedRingMaterial,
      tier1RingMaterial,
      tier2RingMaterial,
      cycleRingMaterial,
      lanternCoreMaterial,
      lanternCageMaterial,
      gateMaterial,
      cycleNodeMaterial,
      hubNodeMaterial,
      ...materialCache.values(),
      ...frostedMaterialCache.values(),
      ...linkMaterialCache.values(),
      dust.material as PointsMaterial,
      rain.material as PointsMaterial,
      stars.material as PointsMaterial,
    ]) {
      material.dispose()
    }
    materialCache.clear()
    frostedMaterialCache.clear()
    linkMaterialCache.clear()
  }, [dust, rain, stars])

  useEffect(() => {
    if (tourStep < 0) return
    let nodes: GraphNode[] = []
    let distance = 220
    if (tourStep === 0) {
      nodes = data.nodes.filter((node) => node.inDegree === 0 && node.outDegree > 0)
      distance = 245
    } else if (tourStep === 1) {
      nodes = [...data.nodes].sort((a, b) => b.inDegree - a.inDegree).slice(0, 6)
      distance = 128
    } else if (tourStep === 2) {
      nodes = [...data.nodes].sort((a, b) => (b.inDegree + b.outDegree) - (a.inDegree + a.outDegree)).slice(0, 12)
      distance = 178
    } else if (tourStep === 3) {
      nodes = data.nodes.filter((node) => node.isCircular || node.isOrphan)
      distance = 190
    } else {
      distance = 270
    }
    if (!nodes.length && tourStep < 4) nodes = data.nodes.slice(0, Math.min(8, data.nodes.length))
    const target = nodes.length
      ? nodes.reduce((center, node) => center.add(new Vector3(node.x ?? 0, node.y ?? 0, node.z ?? 0)), new Vector3()).divideScalar(nodes.length)
      : new Vector3()
    const cameraPosition = target.clone().add(new Vector3(0, distance * 0.27, distance))
    const framingTarget = selectedId ? target.clone().add(new Vector3(14, 0, 0)) : target
    flyToPoint(cameraPosition, framingTarget, 1550)
  }, [data, flyToPoint, selectedId, tourStep])

  useEffect(() => {
    let frame = 0
    const animate = (now: number) => {
      frame = requestAnimationFrame(animate)
      const time = now * 0.001
      const deltaScale = previousFrameTimeRef.current
        ? Math.min((now - previousFrameTimeRef.current) / 16.67, 2)
        : 1
      previousFrameTimeRef.current = now
      if (autoOrbit && !reducedMotion) {
        const camera = graphRef.current?.camera()
        if (camera) {
          orbitAngleRef.current += 0.00032 * deltaScale
          const angle = orbitAngleRef.current
          camera.position.set(Math.cos(angle) * 185, 58 + Math.sin(angle * 0.55) * 12, Math.sin(angle) * 185)
          camera.lookAt(0, 0, 0)
        }
      }
      const activeId = selectedRef.current ?? hoveredRef.current
      for (const [id, group] of objectsRef.current) {
        const dimmed = (selectedRef.current !== null || simulateEdit)
          && id !== selectedRef.current
          && !highlightedIds?.has(id)
        const desiredScale = dimmed ? 0.62 : 1
        group.scale.setScalar(reducedMotion ? desiredScale : group.scale.x + (desiredScale - group.scale.x) * 0.12)
        const ring = group.userData.selectionRing as Mesh
        if (ring instanceof Mesh) {
          ring.visible = id === activeId
          if (simulateEdit && impactWaves?.tier1.includes(id)) ring.material = tier1RingMaterial
          else if (simulateEdit && impactWaves?.tier2.includes(id)) ring.material = tier2RingMaterial
          else ring.material = id === selectedRef.current ? selectedRingMaterial : nodesByIdRef.current.get(id)?.isCircular ? cycleRingMaterial : ringMaterial
          if (!reducedMotion && simulateEdit && (impactWaves?.tier1.includes(id) || (tier2Ready && impactWaves?.tier2.includes(id)))) {
            const pulse = 1 + Math.sin(time * (impactWaves.tier1.includes(id) ? 6 : 3.8)) * 0.08
            ring.scale.setScalar(pulse)
          } else {
            ring.scale.setScalar(1)
          }
          if (!reducedMotion && ring.visible) {
            ring.rotation.x += 0.003 * deltaScale
            ring.rotation.y += 0.005 * deltaScale
          }
        }
        const body = group.userData.nodeBody as Mesh
        const node = nodesByIdRef.current.get(id)
        if (body instanceof Mesh && node) {
          if (simulateEdit && impactWaves?.tier1.includes(id)) body.material = nodeMaterial('#E04836')
          else if (simulateEdit && impactWaves?.tier2.includes(id)) body.material = nodeMaterial('#E8943A')
          else if (id === selectedRef.current && simulateEdit) body.material = nodeMaterial('#F3BE6E')
          else if (dimmed) body.material = nodeMaterial(node.color, true)
          else if (group.userData.kind === 'module') body.material = frostedMaterial(node.color, false)
          else body.material = group.userData.baseMaterial
        }
        const gatewayRing = group.userData.gatewayRing as Mesh | undefined
        if (gatewayRing && !reducedMotion) gatewayRing.rotation.z += 0.0015 * deltaScale
        const cage = group.userData.lanternCage as Mesh | undefined
        if (cage && !reducedMotion && id === activeId) {
          cage.rotation.y += 0.0008 * deltaScale
          cage.rotation.x -= 0.0004 * deltaScale
        }
        const core = group.userData.lanternCore as Mesh | undefined
        if (core && !reducedMotion && id === activeId) core.scale.setScalar(1 + Math.sin(time * 2) * 0.025)
        if (group.userData.kind === 'cycle' && !reducedMotion) {
          const pulse = 1 + Math.sin(time * 3.5) * 0.035
          group.scale.setScalar(dimmed ? 0.62 : pulse)
        }
        if (body && id === activeId && !reducedMotion) {
          body.rotation.y += 0.0015 * deltaScale
          body.rotation.x += 0.00075 * deltaScale
        }
      }
      if (!reducedMotion) {
        stars.rotation.y += 0.000025 * deltaScale
        stars.rotation.x += 0.000009 * deltaScale
        const parallax = parallaxCurrentRef.current
        const target = pointerDownRef.current ? { x: 0, y: 0 } : parallaxTargetRef.current
        const previousX = parallax.x
        const previousY = parallax.y
        parallax.x += (target.x - parallax.x) * 0.14
        parallax.y += (target.y - parallax.y) * 0.14
        const camera = graphRef.current?.camera()
        if (camera) {
          camera.position.x += (parallax.x - previousX) * 5
          camera.position.y -= (parallax.y - previousY) * 3
        }
        dust.rotation.y += 0.00005 * deltaScale
        dust.position.y = Math.sin(time * 0.12) * 2
        rain.position.y -= 0.05 * deltaScale
        rain.position.x += 0.016 * deltaScale
        if (rain.position.y < -100) rain.position.y = 100
        for (const node of dataRef.current.nodes) {
          if (node.fx != null || node.fy != null || node.fz != null) continue
          const phase = driftPhases.get(node.id) ?? 0
          const previousTime = time - deltaScale / 60
          node.x = (node.x ?? 0) + (Math.sin(time * 0.22 + phase) - Math.sin(previousTime * 0.22 + phase)) * 0.18
          node.y = (node.y ?? 0) + (Math.sin(time * 0.19 + phase * 1.7) - Math.sin(previousTime * 0.19 + phase * 1.7)) * 0.12
          node.z = (node.z ?? 0) + (Math.cos(time * 0.2 + phase) - Math.cos(previousTime * 0.2 + phase)) * 0.16
        }
      }
    }
    animate(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [autoOrbit, driftPhases, dust, highlightedIds, impactWaves, rain, reducedMotion, simulateEdit, stars, tier2Ready])

  useEffect(() => () => {
    if (cameraTimerRef.current !== null) window.cancelAnimationFrame(cameraTimerRef.current)
  }, [])

  return (
    <div
      className="graph-canvas"
      role="region"
      aria-label="3D dependency graph. Search for files to inspect them, drag to orbit, and scroll to zoom."
      onPointerDown={() => { pointerDownRef.current = true; onInteraction() }}
    >
      <ForceGraph3D
        ref={graphRef}
        graphData={data}
        backgroundColor="#060A0D"
        showNavInfo={false}
        nodeId="id"
        nodeLabel={(node: GraphNode) => `${node.id}\n${node.inDegree} imports · ${node.outDegree} dependents`}
        nodeVal={(node: GraphNode) => 1 + Math.min(node.inDegree, 8) * 0.65}
        nodeThreeObject={nodeThreeObject}
        nodeThreeObjectExtend={false}
        nodeVisibility={visibleNodes}
        linkVisibility={visibleLinks}
        linkColor={linkColor}
        linkMaterial={linkLineMaterial}
        linkWidth={linkWidth}
        linkDirectionalArrowLength={1.6}
        linkDirectionalArrowRelPos={0.86}
        linkDirectionalArrowColor={linkColor}
        linkDirectionalParticles={(link: GraphLink) => {
          if (reducedMotion) return 0
          if (simulateEdit && impactWaves) {
            const source = endpointId(link.source)
            const target = endpointId(link.target)
            if (impactWaves.tier1.includes(source) || impactWaves.tier1.includes(target)) return 3
            if (tier2Ready && (impactWaves.tier2.includes(source) || impactWaves.tier2.includes(target))) return 2
            return 0
          }
          return highlightedIds && !isHighlightedLink(link) ? 0 : link.isCircular ? 3 : 1
        }}
        linkDirectionalParticleSpeed={(link: GraphLink) => link.isCircular ? 0.009 : 0.0035}
        linkDirectionalParticleWidth={(link: GraphLink) => link.isCircular ? 1.5 : 0.8}
        linkDirectionalParticleColor={(link: GraphLink) => {
          const source = endpointId(link.source)
          const target = endpointId(link.target)
          if (simulateEdit && (impactWaves?.tier1.includes(source) || impactWaves?.tier1.includes(target))) return '#E04836'
          if (simulateEdit && tier2Ready && (impactWaves?.tier2.includes(source) || impactWaves?.tier2.includes(target))) return '#E8943A'
          return link.isCircular ? '#EF4444' : '#9DB7D8'
        }}
        d3AlphaDecay={0.035}
        d3VelocityDecay={0.38}
        warmupTicks={48}
        cooldownTicks={180}
        onNodeClick={(node: GraphNode) => {
          onInteraction()
          onSelect(node)
          flyTo(node.id)
        }}
        onNodeHover={(node: GraphNode | null) => {
          hoveredRef.current = node?.id ?? null
        }}
        onBackgroundClick={() => {
          onInteraction()
          onSelect(null)
          flyTo('')
        }}
      />
    </div>
  )
}
