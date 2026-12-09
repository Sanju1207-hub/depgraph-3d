import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ForceGraph3D, { type ForceGraphMethods, type LinkObject, type NodeObject } from 'react-force-graph-3d'
import {
  BufferGeometry,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  Color,
  FogExp2,
  HemisphereLight,
  IcosahedronGeometry,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  ShaderMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  PointLight,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  Vector2,
  CanvasTexture,
  RepeatWrapping,
} from 'three'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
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
  tourStep: number
}

const sphereGeometry = new SphereGeometry(2.2, 12, 10)
const hubGeometry = new IcosahedronGeometry(3.1, 0)
const lanternCoreGeometry = new SphereGeometry(1.7, 16, 12)
const lanternCageGeometry = new IcosahedronGeometry(4.5, 1)
const entryGeometry = new OctahedronGeometry(2.8, 0)
const entryRingGeometry = new TorusGeometry(5.1, 0.045, 6, 48)
const gatePillarGeometry = new CylinderGeometry(0.13, 0.18, 4.8, 6)
const groundGeometry = new PlaneGeometry(1800, 1800)
const ringGeometry = new TorusGeometry(4.5, 0.075, 6, 48)
const ringMaterial = new MeshBasicMaterial({ color: '#E7EDF7', transparent: true, opacity: 0.48 })
const selectedRingMaterial = new MeshBasicMaterial({ color: '#ECEAE4', transparent: true, opacity: 0.74 })
const tier1RingMaterial = new MeshBasicMaterial({ color: '#E04836', transparent: true, opacity: 0.86 })
const tier2RingMaterial = new MeshBasicMaterial({ color: '#E8943A', transparent: true, opacity: 0.78 })
const cycleRingMaterial = new MeshBasicMaterial({ color: '#E04836', transparent: true, opacity: 0.72 })
const lanternCoreMaterial = new MeshStandardMaterial({ color: '#F3BE6E', emissive: '#F3A44A', emissiveIntensity: 2.2, roughness: 0.24 })
const lanternCageMaterial = new MeshBasicMaterial({ color: '#E8943A', wireframe: true, transparent: true, opacity: 0.5 })
const gateMaterial = new MeshStandardMaterial({ color: '#243B42', emissive: '#54B9C1', emissiveIntensity: 0.23, metalness: 0.72, roughness: 0.28 })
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
    roughness: 0.3,
    metalness: 0.42,
    transmission: 0.16,
    transparent: true,
    opacity: dimmed ? 0.12 : 0.72,
    depthWrite: !dimmed,
    clearcoat: 0.62,
    clearcoatRoughness: 0.24,
  })
  frostedMaterialCache.set(key, material)
  return material
}

function createRippleTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Unable to create the ground ripple texture.')
  context.fillStyle = 'rgb(128,128,255)'
  context.fillRect(0, 0, canvas.width, canvas.height)
  for (let index = 0; index < 18; index += 1) {
    const radius = 7 + index * 6
    context.beginPath()
    context.ellipse(64, 64, radius, radius * 0.66, 0, 0, Math.PI * 2)
    context.strokeStyle = `rgba(128,128,${128 + (index % 2) * 28},0.25)`
    context.lineWidth = 1.2
    context.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(28, 28)
  return texture
}

const rippleReflectorShader = {
  uniforms: {
    color: { value: new Color('#111820') },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    time: { value: 0 },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec4 vUv;
    void main() {
      vec2 uv = vUv.xy / vUv.w;
      float ripple = sin(uv.x * 180.0 + uv.y * 140.0 + time * 0.7) * 0.0016
        + sin(uv.y * 260.0 - uv.x * 90.0 - time * 0.5) * 0.001;
      vec4 projected = vUv;
      projected.xy += vec2(ripple, -ripple * 0.7) * projected.w;
      vec3 reflection = texture2DProj(tDiffuse, projected).rgb;
      gl_FragColor = vec4(mix(reflection, color, 0.12), 1.0);
    }
  `,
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
  tourStep,
}: CodebaseGraphProps) {
  const graphRef = useRef<ForceGraphMethods<NodeObject<GraphNode>, LinkObject<NodeObject<GraphNode>, GraphLink>> | undefined>(undefined)
  const objectsRef = useRef(new Map<string, Group>())
  const selectedRef = useRef<string | null>(selectedId)
  const hoveredRef = useRef<string | null>(null)
  const dataRef = useRef(data)
  const cameraBusyUntilRef = useRef(0)
  const cameraTimerRef = useRef<number | null>(null)
  const orbitAngleRef = useRef(0)
  const parallaxTargetRef = useRef({ x: 0, y: 0 })
  const parallaxCurrentRef = useRef({ x: 0, y: 0 })
  const pointerDownRef = useRef(false)
  const rippleTextureRef = useRef<CanvasTexture | null>(null)
  const reflectorTimeRef = useRef<{ value: number } | null>(null)
  const [tier2ReadyForNode, setTier2ReadyForNode] = useState<string | null>(null)
  const tier2Ready = simulateEdit && impactNodeId !== null && tier2ReadyForNode === impactNodeId
  const hubIds = useMemo(() => new Set(
    [...data.nodes]
      .sort((a, b) => b.inDegree - a.inDegree)
      .slice(0, Math.max(1, Math.ceil(data.nodes.length * 0.12)))
      .filter((node) => node.inDegree > 0)
      .map((node) => node.id),
  ), [data.nodes])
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
      ? new MeshStandardMaterial({ color: '#451C20', emissive: '#E04836', emissiveIntensity: 0.82, roughness: 0.32 })
      : isHub
      ? new MeshStandardMaterial({ color: '#30251A', emissive: '#9B622C', emissiveIntensity: 0.34, metalness: 0.62, roughness: 0.3 })
      : isEntry
        ? gateMaterial
        : frostedMaterial(node.color, false)
    const mesh = new Mesh(geometry, material)
    mesh.userData.nodeBody = true
    group.userData.baseMaterial = material
    group.add(mesh)
    if (isHub) {
      const core = new Mesh(lanternCoreGeometry, lanternCoreMaterial)
      core.userData.lanternCore = true
      group.add(core)
      const cage = new Mesh(lanternCageGeometry, lanternCageMaterial)
      cage.userData.lanternCage = true
      group.add(cage)
      const light = new PointLight('#E8943A', 22, 68, 1.8)
      light.position.set(0, 0, 0)
      group.add(light)
    }
    if (isCircular) {
      const warningLight = new PointLight('#E04836', 8, 35, 2)
      group.add(warningLight)
    }
    if (isEntry) {
      const ring = new Mesh(entryRingGeometry, gateMaterial)
      ring.rotation.x = Math.PI / 2
      ring.userData.gatewayRing = true
      group.add(ring)
      for (const x of [-1.6, 1.6]) {
        const pillar = new Mesh(gatePillarGeometry, gateMaterial)
        pillar.position.set(x, 0, 0)
        group.add(pillar)
      }
    }
    const ring = new Mesh(ringGeometry, ringMaterial)
    ring.visible = false
    ring.userData.selectionRing = true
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
    const start = camera.position.clone()
    const startQuaternion = camera.quaternion.clone()
    camera.position.copy(position)
    camera.lookAt(target)
    const endQuaternion = camera.quaternion.clone()
    camera.position.copy(start)
    camera.quaternion.copy(startQuaternion)
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : durationOverride ?? 1250
    const started = performance.now()
    const animateCamera = (now: number) => {
      const raw = Math.min(1, (now - started) / duration)
      const eased = 1 - Math.pow(1 - raw, 3)
      camera.position.lerpVectors(start, position, eased)
      camera.quaternion.slerpQuaternions(startQuaternion, endQuaternion, eased)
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
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      scene.add(dust)
      scene.add(rain)
    }
    const hemisphere = new HemisphereLight('#9BAFC9', '#1A1724', 1.15)
    scene.add(hemisphere)
    const moonRim = new DirectionalLight('#BCD0E6', 1.8)
    moonRim.position.set(-120, 150, 100)
    scene.add(moonRim)
    const warmRim = new DirectionalLight('#E0A96C', 0.55)
    warmRim.position.set(100, 30, -120)
    scene.add(warmRim)
    const reflector = new Reflector(groundGeometry, {
      color: '#111820',
      textureWidth: Math.min(window.innerWidth, 768),
      textureHeight: Math.min(window.innerHeight, 768),
      clipBias: 0.003,
      shader: rippleReflectorShader,
    })
    if (reflector.material instanceof ShaderMaterial) {
      reflectorTimeRef.current = reflector.material.uniforms.time
    }
    reflector.rotation.x = -Math.PI / 2
    reflector.position.y = -150
    scene.add(reflector)
    const rippleTexture = createRippleTexture()
    rippleTextureRef.current = rippleTexture
    const groundOverlay = new Mesh(groundGeometry, new MeshPhysicalMaterial({
      color: '#121921',
      roughness: 0.24,
      metalness: 0.78,
      normalMap: rippleTexture,
      normalScale: new Vector2(0.13, 0.13),
      transparent: true,
      opacity: 0.22,
      side: 2,
      depthWrite: false,
    }))
    groundOverlay.rotation.x = -Math.PI / 2
    groundOverlay.position.y = -149.85
    scene.add(groundOverlay)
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
      scene.remove(rain)
      scene.remove(hemisphere, moonRim, warmRim, reflector, groundOverlay)
      bloomComposer.removePass(bloom)
      bloom.dispose()
      reflector.dispose()
      rippleTexture.dispose()
      rippleTextureRef.current = null
      reflectorTimeRef.current = null
      ;(groundOverlay.material as MeshPhysicalMaterial).dispose()
    }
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
    const animate = () => {
      frame = requestAnimationFrame(animate)
      const renderer = graphRef.current?.renderer()
      const pixelRatio = Math.min(window.devicePixelRatio, 2)
      if (renderer && renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio)
      if (reflectorTimeRef.current) reflectorTimeRef.current.value = performance.now() * 0.001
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
          else ring.material = id === selectedRef.current ? selectedRingMaterial : dataRef.current.nodes.find((node) => node.id === id)?.isCircular ? cycleRingMaterial : ringMaterial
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
          if (simulateEdit && impactWaves?.tier1.includes(id)) body.material = nodeMaterial('#E04836')
          else if (simulateEdit && impactWaves?.tier2.includes(id)) body.material = nodeMaterial('#E8943A')
          else if (id === selectedRef.current && simulateEdit) body.material = nodeMaterial('#F3BE6E')
          else if (dimmed) body.material = nodeMaterial(node.color, true)
          else if (group.userData.kind === 'module') body.material = frostedMaterial(node.color, false)
          else body.material = group.userData.baseMaterial
        }
        const gatewayRing = group.children.find((child) => child.userData.gatewayRing)
        if (gatewayRing) gatewayRing.rotation.z += 0.003
        const cage = group.children.find((child) => child.userData.lanternCage)
        if (cage) {
          cage.rotation.y += 0.0015
          cage.rotation.x -= 0.001
        }
        const core = group.children.find((child) => child.userData.lanternCore)
        if (core) core.scale.setScalar(1 + Math.sin(performance.now() * 0.002) * 0.035)
        if (group.userData.kind === 'cycle') {
          const pulse = 1 + Math.sin(performance.now() * 0.004) * 0.055
          group.scale.setScalar(dimmed ? 0.62 : pulse)
        }
        if (body && (id === activeId || (node?.inDegree ?? 0) >= 4)) {
          body.rotation.y += 0.003
          body.rotation.x += 0.0015
        }
      }
      stars.rotation.y += 0.00004
      stars.rotation.x += 0.000015
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
        dust.rotation.y += 0.00008
        dust.position.y = Math.sin(performance.now() * 0.00012) * 4
        rain.position.y -= 0.08
        rain.position.x += 0.025
        if (rain.position.y < -100) rain.position.y = 100
        if (rippleTextureRef.current) rippleTextureRef.current.offset.x += 0.00004
      }
    }
    animate()
    return () => cancelAnimationFrame(frame)
  }, [autoOrbit, dust, highlightedIds, impactWaves, rain, simulateEdit, stars])

  useEffect(() => () => {
    if (cameraTimerRef.current !== null) window.cancelAnimationFrame(cameraTimerRef.current)
  }, [])

  return (
    <div className="graph-canvas" onPointerDown={() => { pointerDownRef.current = true; onInteraction() }}>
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
