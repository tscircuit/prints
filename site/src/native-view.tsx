// The iframe gives JsCadView a viewport that matches its actual canvas size.
// Geometry is compiled from the authored TSX inside the browser on each selection.
import { createRoot } from "react-dom/client"
import { JsCadView } from "jscad-fiber"
import { Custom, materials, renderToJscadPlan, type JscadPlanOperation } from "jscad-fiber/headless"
import modeling from "@jscad/modeling"
import type Module from "manifold-3d"
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Vector3,
} from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import AntennaStand, {
  partNames,
  PrintablePart,
  type PartName,
  type Pose,
} from "../../lab-equipment/za-048-antenna-stand/za-048-stand.jscad"
import { tessellate, type PartMesh } from "../../lib/tessellate"
// @ts-expect-error The Canvas 2D renderer is shared with the assembly viewer.
import { SoftwareView } from "./software.js"

type ColoredMesh = PartMesh & { color: [number, number, number] }
type G3 = ReturnType<typeof modeling.geometries.geom3.fromPoints>
const host = document.getElementById("scene")!
const status = document.getElementById("status")!
const root = createRoot(host)
const wasmUrl = new URL("./assets/manifold.wasm", document.baseURI).href
const moduleUrl = new URL("./assets/manifold.js", document.baseURI).href
const kernel = import(moduleUrl).then(async ({ default: load }: { default: typeof Module }) => {
  const engine = await load({ locateFile: () => wasmUrl })
  engine.setup()
  return engine
})
const testCanvas = document.createElement("canvas")
const webgl = testCanvas.getContext("webgl2")
webgl?.getExtension("WEBGL_lose_context")?.loseContext()
let cleanup = () => {}
let run = 0

function getColor(plan: JscadPlanOperation): [number, number, number] {
  if (plan.type === "colorize") return plan.color.slice(0, 3) as [number, number, number]
  if ("shape" in plan) return getColor(plan.shape)
  return [0.87, 0.41, 0.22]
}

function boundsOf(meshes: ColoredMesh[]) {
  const bounds = new Box3()
  const point = new Vector3()
  for (const mesh of meshes) {
    for (let i = 0; i < mesh.positions.length; i += 3)
      bounds.expandByPoint(point.fromArray(mesh.positions, i))
  }
  return bounds
}

// JsCadView starts at (20, 20, 20), uses 75° vertical FOV, and rotates the
// Z-up scene onto Three's Y-up frame. Fit the projected vertices to that camera.
function nativeFrame(meshes: ColoredMesh[], center: Vector3, angle: number) {
  const distance = Math.sqrt(1200)
  const tangent = Math.tan((75 * Math.PI) / 360) * 0.81
  const aspect = innerWidth / innerHeight
  const location = new Vector3()
  const vertical = new Vector3(0, 0, 1)
  const toView = (x: number, y: number, z: number) =>
    location.set(x, y, z).sub(center).applyAxisAngle(vertical, angle)
  let inverseScale = 0
  for (const { positions } of meshes) {
    for (let i = 0; i < positions.length; i += 3) {
      const { x, y, z } = toView(positions[i], positions[i + 1], positions[i + 2])
      const depth = (x - y + z) / Math.sqrt(3)
      const right = (x + y) / Math.sqrt(2)
      const up = (-x + y + 2 * z) / Math.sqrt(6)
      inverseScale = Math.max(
        inverseScale,
        (depth + Math.abs(right) / (tangent * aspect)) / distance,
        (depth + Math.abs(up) / tangent) / distance,
      )
    }
  }
  return (x: number, y: number, z: number): [number, number, number] =>
    toView(x, y, z).divideScalar(inverseScale).toArray()
}

function nativeGeometry(mesh: ColoredMesh, project: ReturnType<typeof nativeFrame>): G3 {
  const vertices: [number, number, number][] = []
  for (let i = 0; i < mesh.positions.length; i += 3) {
    vertices.push(project(mesh.positions[i], mesh.positions[i + 1], mesh.positions[i + 2]))
  }
  const faces: [number, number, number][][] = []
  for (let i = 0; i < mesh.triangles.length; i += 3) {
    faces.push([
      vertices[mesh.triangles[i]],
      vertices[mesh.triangles[i + 1]],
      vertices[mesh.triangles[i + 2]],
    ])
  }
  const glow = new Color().setRGB(...mesh.color, "srgb").multiplyScalar(0.36)
  return materials.applyMaterial(
    { color: mesh.color, emissive: [glow.r, glow.g, glow.b], roughness: 0.72 },
    modeling.geometries.geom3.fromPoints(faces),
  )
}

function softwareView(meshes: ColoredMesh[], bounds: Box3) {
  const sw = new SoftwareView()
  const group = new Group()
  for (const mesh of meshes) {
    const geom = new BufferGeometry()
    geom.setAttribute("position", new BufferAttribute(mesh.positions, 3))
    geom.setIndex(new BufferAttribute(mesh.triangles, 1))
    group.add(new Mesh(geom, new MeshStandardMaterial({ color: new Color(...mesh.color) })))
  }
  const center = bounds.getCenter(new Vector3()),
    span = bounds.getSize(new Vector3()).length()
  const aspect = innerWidth / innerHeight,
    half = (span * 0.54) / Math.min(1, aspect)
  const camera = new OrthographicCamera(-half * aspect, half * aspect, half, -half, 0.01, 5000)
  camera.up.set(0, 0, 1)
  camera.position
    .copy(center)
    .addScaledVector(new Vector3(-0.8, -1.5, 1).normalize(), Math.max(400, span * 2))
  host.replaceChildren(sw.canvas)
  sw.resize(innerWidth, innerHeight)
  const controls = new OrbitControls(camera, sw.canvas)
  controls.target.copy(center)
  controls.update()
  const draw = () => sw.render(group, camera)
  controls.addEventListener("change", draw)
  draw()
  return () => {
    controls.dispose()
    group.traverse((n) => {
      if (n instanceof Mesh) {
        n.geometry.dispose()
        n.material.dispose()
      }
    })
    sw.canvas.remove()
  }
}

async function render() {
  const id = ++run
  const q = new URLSearchParams(location.hash.slice(1))
  const chosen = q.get("part")
  const part = partNames.includes(chosen as PartName) ? (chosen as PartName) : "assembly"
  const pose: Pose =
    q.get("pose") === "horizontal" ? "horizontal" : q.get("pose") === "upright" ? "upright" : "vertical"
  document.body.dataset.ready = "false"
  status.hidden = false
  status.textContent = "Evaluating TSX…"
  try {
    const manifold = await kernel
    if (id !== run) return
    const plan = renderToJscadPlan(
      part === "assembly" ? <AntennaStand pose={pose} /> : <PrintablePart part={part} />,
    )
    // Headless records an assembly fragment as a union of its colored instances.
    // Evaluate the instances separately so mating parts keep their own surfaces.
    const nodes = part === "assembly" && plan.type === "union" ? plan.shapes : [plan]
    const meshes = nodes.map((node) => ({ ...tessellate(node, manifold), color: getColor(node) }))
    const bounds = boundsOf(meshes),
      span = bounds.getSize(new Vector3()),
      center = bounds.getCenter(new Vector3())
    cleanup()
    if (webgl) {
      const frame = nativeFrame(meshes, center, ((pose === "upright" ? 105 : 70) * Math.PI) / 180)
      const geometries = meshes.map((mesh) => nativeGeometry(mesh, frame))
      root.render(
        <JsCadView key={id} zAxisUp wireframe={q.get("wire") === "1"}>
          {geometries.map((geometry, i) => (
            <Custom key={i} geometry={geometry} />
          ))}
        </JsCadView>,
      )
    } else {
      cleanup = softwareView(meshes, bounds)
    }
    status.hidden = true
    document.body.dataset.ready = "true"
    parent.postMessage(
      { type: "tsx-rendered", part, pose, webgl: !!webgl, dimensions: span.toArray() },
      location.origin,
    )
  } catch (error) {
    status.textContent = "Could not render the TSX model. Reload this view to try again."
    console.error(error)
  }
}
let resizeTimer = 0
window.addEventListener("hashchange", render)
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(render, 120)
})
window.addEventListener("message", (event) => {
  if (event.origin === location.origin && event.source === parent && event.data?.type === "reset-camera")
    render()
})
render()
