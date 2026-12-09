import { useCallback, useEffect, useMemo, useRef } from 'react'
import ForceGraph3D, { type ForceGraphMethods, type LinkObject, type NodeObject } from 'react-force-graph-3d'
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Color,
  FogExp2,
  IcosahedronGeometry,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  Vector2,
} from 'three'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { getBlastRadius, getImports, getTieredImpact } from '../engine/graphAnalyzer'
import type { CodebaseGraphData, GraphLink, GraphNode } from '../engine/types'

interface CodebaseGraphProps {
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
}

const sphereGeometry = new SphereGeometry(2.2, 12, 10)
const hubGeometry = new IcosahedronGeometry(3.1, 0)
const entryGeometry = new OctahedronGeometry(2.8, 0)
const ringGeometry = new TorusGeometry(4.5, 0.075, 6, 48)
const ringMaterial = new MeshBasicMaterial({ color: '#E7EDF7', transparent: true, opacity: 0.48 })
const selectedRingMaterial = new MeshBasicMaterial({ color: '#ECEAE4', transparent: true, opacity: 0.74 })
const tier1RingMaterial = new MeshBasicMaterial({ color: '#E04836', transparent: true, opacity: 0.86 })
const tier2RingMaterial = new MeshBasicMaterial({ color: '#E8943A', transparent: true, opacity: 0.78 })
const materialCache = new Map<string, MeshStandardMaterial>()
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

function endpointId(endpoint: string | GraphNode): string {
  return typeof endpoint === 'string' ? endpoint : endpoint.id
}

export default function CodebaseGraph({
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
}: CodebaseGraphProps) {
  const graphRef = useRef<ForceGraphMethods<NodeObject<GraphNode>, LinkObject<NodeObject<GraphNode>, GraphLink>> | undefined>(undefined)
  const objectsRef = useRef(new Map<string, Group>())
  const selectedRef = useRef<string | null>(selectedId)
  const hoveredRef = useRef<string | null>(null)
  const dataRef = useRef(data)
  const cameraBusyUntilRef = useRef(0)
  const cameraTimerRef = useRef<number | null>(null)
  const orbitAngleRef = useRef(0)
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

  useEffect(() => {
    selectedRef.current = selectedId
    dataRef.current = data
  }, [data, selectedId])

  const nodeThreeObject = useCallback((node: GraphNode) => {
    const group = new Group()
    group.userData.nodeId = node.id
    const geometry = node.inDegree === 0 && node.outDegree > 0
      ? entryGeometry
      : node.inDegree >= 4 ? hubGeometry : sphereGeometry
    const mesh = new Mesh(geometry, nodeMaterial(node.color))
    mesh.userData.nodeBody = true
    group.add(mesh)
    const ring = new Mesh(ringGeometry, ringMaterial)
    ring.visible = false
    ring.userData.selectionRing = true
    group.add(ring)
    objectsRef.current.set(node.id, group)
    return group
  }, [])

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
      if (impactWaves.tier2.includes(source) || impactWaves.tier2.includes(target)) return '#E8943A'
      return '#1D2227'
    }
    if (link.isCircular) return '#EF4444'
    if (highlightedIds && !isHighlightedLink(link)) return '#343a45'
    return '#667487'
  }, [highlightedIds, impactWaves, isHighlightedLink, simulateEdit])
  const linkLineMaterial = useCallback((link: GraphLink) => {
    const source = endpointId(link.source)
    const target = endpointId(link.target)
    if (simulateEdit && impactWaves) {
      if (impactWaves.tier1.includes(source) || impactWaves.tier1.includes(target)) return linkMaterial('#E04836', 0.92)
      if (impactWaves.tier2.includes(source) || impactWaves.tier2.includes(target)) return linkMaterial('#E8943A', 0.82)
      return linkMaterial('#1D2227', 0.12)
    }
    if (link.isCircular) return linkMaterial('#EF4444', 0.92)
    if (highlightedIds && !isHighlightedLink(link)) return linkMaterial('#343a45', 0.08)
    return linkMaterial('#667487', highlightedIds ? 0.68 : 0.48)
  }, [highlightedIds, impactWaves, isHighlightedLink, simulateEdit])
  const linkWidth = useCallback((link: GraphLink) => link.isCircular ? 1.15 : 0.45, [])

  const flyTo = useCallback((id: string) => {
    const graph = graphRef.current
    if (!graph) return
    let position = { x: 0, y: 0, z: 185 }
    let lookAt = { x: 0, y: 0, z: 0 }
    if (id) {
      const node = dataRef.current.nodes.find((candidate) => candidate.id === id)
      if (!node) return
      const x = node.x ?? 0
      const y = node.y ?? 0
      const z = node.z ?? 0
      const length = Math.hypot(x, y, z) || 1
      const distance = Math.max(38, length * 0.32)
      position = { x: x + (x / length) * distance, y: y + (y / length) * distance + 8, z: z + (z / length) * distance }
      lookAt = { x: x - 14, y, z }
    }
    const camera = graph.camera()
    const start = camera.position.clone()
    const end = new Vector3(position.x, position.y, position.z)
    const lookStart = new Vector3()
    camera.getWorldDirection(lookStart)
    const target = new Vector3(lookAt.x, lookAt.y, lookAt.z)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = reducedMotion ? 1 : 1250
    const started = performance.now()
    const animateCamera = (now: number) => {
      const raw = Math.min(1, (now - started) / duration)
      const eased = 1 - Math.pow(1 - raw, 3)
      camera.position.lerpVectors(start, end, eased)
      camera.lookAt(
        target.x,
        target.y,
        target.z,
      )
      if (raw < 1) {
        cameraTimerRef.current = window.requestAnimationFrame(animateCamera)
      } else {
        cameraTimerRef.current = null
        cameraBusyUntilRef.current = Date.now() + 100
      }
    }
    if (cameraTimerRef.current !== null) cancelAnimationFrame(cameraTimerRef.current)
    cameraTimerRef.current = window.requestAnimationFrame(animateCamera)
  }, [])

  useEffect(() => {
    onFlyToReady(flyTo)
  }, [flyTo, onFlyToReady])

  useEffect(() => {
    const graph = graphRef.current
    if (!graph) return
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
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) scene.add(dust)
    const bloom = new UnrealBloomPass(
      new Vector2(window.innerWidth, window.innerHeight),
      0.45,
      0.6,
      0.65,
    )
    graph.postProcessingComposer().addPass(bloom)
    const bloomComposer = graph.postProcessingComposer()
    bloomComposer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    return () => {
      scene.remove(stars)
      scene.remove(dust)
      bloom.dispose()
      dustGeometry.dispose()
      starGeometry.dispose()
    }
  }, [dust, dustGeometry, stars])

  useEffect(() => {
    let frame = 0
    const animate = () => {
      frame = requestAnimationFrame(animate)
      const renderer = graphRef.current?.renderer()
      const pixelRatio = Math.min(window.devicePixelRatio, 2)
      if (renderer && renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio)
      if (autoOrbit) {
        const camera = graphRef.current?.camera()
        if (camera) {
          orbitAngleRef.current += 0.00032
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
        group.scale.setScalar(group.scale.x + (desiredScale - group.scale.x) * 0.12)
        const ring = group.children.find((child) => child.userData.selectionRing)
        if (ring instanceof Mesh) {
          ring.visible = id === activeId
          if (simulateEdit && impactWaves?.tier1.includes(id)) ring.material = tier1RingMaterial
          else if (simulateEdit && impactWaves?.tier2.includes(id)) ring.material = tier2RingMaterial
          else ring.material = id === selectedRef.current ? selectedRingMaterial : ringMaterial
          if (simulateEdit && (impactWaves?.tier1.includes(id) || impactWaves?.tier2.includes(id))) {
            const pulse = 1 + Math.sin(performance.now() * (impactWaves.tier1.includes(id) ? 0.006 : 0.0038)) * 0.12
            ring.scale.setScalar(pulse)
          } else {
            ring.scale.setScalar(1)
          }
          ring.rotation.x += 0.006
          ring.rotation.y += 0.01
        }
        const body = group.children.find((child) => child.userData.nodeBody)
        const node = dataRef.current.nodes.find((candidate) => candidate.id === id)
        if (body instanceof Mesh && node) {
          body.material = nodeMaterial(node.color, dimmed)
        }
        if (body && (id === activeId || (node?.inDegree ?? 0) >= 4)) {
          body.rotation.y += 0.003
          body.rotation.x += 0.0015
        }
      }
      stars.rotation.y += 0.00004
      stars.rotation.x += 0.000015
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        dust.rotation.y += 0.00008
        dust.position.y = Math.sin(performance.now() * 0.00012) * 4
      }
    }
    animate()
    return () => cancelAnimationFrame(frame)
  }, [autoOrbit, dust, highlightedIds, impactWaves, simulateEdit, stars])

  useEffect(() => () => {
    if (cameraTimerRef.current !== null) window.cancelAnimationFrame(cameraTimerRef.current)
  }, [])

  return (
    <div className="graph-canvas" onPointerDown={onInteraction}>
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
          if (simulateEdit && impactWaves) {
            const source = endpointId(link.source)
            const target = endpointId(link.target)
            if (impactWaves.tier1.includes(source) || impactWaves.tier1.includes(target)) return 3
            if (impactWaves.tier2.includes(source) || impactWaves.tier2.includes(target)) return 2
            return 0
          }
          return highlightedIds && !isHighlightedLink(link) ? 0 : link.isCircular ? 3 : 1
        }}
        linkDirectionalParticleSpeed={(link: GraphLink) => link.isCircular ? 0.009 : 0.0035}
        linkDirectionalParticleWidth={(link: GraphLink) => link.isCircular ? 1.5 : 0.8}
        linkDirectionalParticleColor={(link: GraphLink) => {
          const source = endpointId(link.source)
          const target = endpointId(link.target)
          if (simulateEdit && impactWaves?.tier1.includes(source) || simulateEdit && impactWaves?.tier1.includes(target)) return '#E04836'
          if (simulateEdit && impactWaves?.tier2.includes(source) || simulateEdit && impactWaves?.tier2.includes(target)) return '#E8943A'
          return link.isCircular ? '#EF4444' : '#9DB7D8'
        }}
        d3AlphaDecay={0.03}
        d3VelocityDecay={0.3}
        warmupTicks={40}
        cooldownTicks={120}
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
