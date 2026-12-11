import * as THREE from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { STLLoader } from "three/addons/loaders/STLLoader.js"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { SoftwareView } from "./software.js"

const el = (id) => document.getElementById(id)
const stage = el("stage")
const modes = {
  vertical: { value: 27, note: "Lowest PCB edge above bench", direction: [-0.84, -1.52, 0.7] },
  horizontal: { value: 175, note: "PCB underside above bench", direction: [-0.92, -1.35, 1.27] },
  upright: { value: 286, note: "Antenna nose above bench", direction: [-1.64, -0.86, 0.67] },
}
const state = { mode: "vertical", board: true, cable: true, exploded: false, ready: false, guide: false }
const scene = new THREE.Scene()
const model = new THREE.Group()
scene.add(model)
const camera = new THREE.OrthographicCamera(-200, 200, 200, -200, 1, 4000)
camera.up.set(0, 0, 1)
camera.position.set(-400, -560, 450)
const loader = new GLTFLoader()
const benchColor = 0xe9ede9
let renderer, software
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "default" })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.03
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  scene.background = new THREE.Color(benchColor)
  const environment = new RoomEnvironment()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(environment, 0.04).texture
  scene.environmentIntensity = 0.53
  environment.dispose()
  pmrem.dispose()
  const sky = new THREE.HemisphereLight(0xfff9ed, 0xbccbc3, 1.32)
  const key = new THREE.DirectionalLight(0xfff4df, 2.45)
  key.position.set(-280, -320, 660)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, {
    left: -380,
    right: 380,
    top: 420,
    bottom: -380,
    near: 1,
    far: 1200,
  })
  key.shadow.normalBias = 0.29
  key.shadow.bias = -0.00011
  const fill = new THREE.DirectionalLight(0xf0f6ff, 0.74)
  fill.position.set(290, 170, 335)
  scene.add(sky, key, fill)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshBasicMaterial({ color: benchColor }),
  )
  floor.position.z = -0.38
  scene.add(floor)
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2350, 2350),
    new THREE.ShadowMaterial({ color: 0x526456, opacity: 0.21 }),
  )
  shadow.receiveShadow = true
  shadow.position.z = -0.27
  scene.add(shadow)
  // A physical-scale grid fades into the bench beyond the assembly.
  const grid = new THREE.Mesh(
    new THREE.PlaneGeometry(1550, 1550),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 pos; void main(){pos=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `varying vec2 pos; float lineGrid(vec2 p,float s){vec2 t=p/s;vec2 d=abs(fract(t-.5)-.5)/max(fwidth(t),vec2(.0001));return 1.-min(1.,min(d.x,d.y));}void main(){float fine=lineGrid(pos,20.);float major=lineGrid(pos,100.);float f=1.-smoothstep(130.,560.,length(pos-vec2(40.,0.)));gl_FragColor=vec4(.44,.51,.47,(.115*fine+.14*major)*f);}`,
    }),
  )
  grid.position.z = -0.16
  grid.renderOrder = 2
  scene.add(grid)
} catch (error) {
  renderer?.dispose()
  renderer = null
  software = new SoftwareView()
}
const canvas = renderer ? renderer.domElement : software.canvas
canvas.setAttribute("aria-hidden", "true")
stage.prepend(canvas)
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = false
controls.enablePan = true
controls.zoomToCursor = false
controls.minZoom = 0.43
controls.maxZoom = 5.2
controls.minPolarAngle = 0.045
controls.maxPolarAngle = Math.PI * 0.91
controls.rotateSpeed = 0.8
controls.zoomSpeed = 1.03
controls.addEventListener("change", queueRender)
let queued = false
function queueRender() {
  if (queued || state.guide) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    if (state.guide) return
    if (renderer) renderer.render(scene, camera)
    else software.render(model, camera)
    drawAxes()
  })
}
const size = { w: 0, h: 0 }
function resize() {
  let width = Math.round(stage.clientWidth),
    height = Math.round(stage.clientHeight)
  if (!width || !height || (width === size.w && height === size.h)) return
  size.w = width
  size.h = height
  if (renderer) renderer.setSize(width, height, false)
  else software.resize(width, height)
  if (state.ready) homeCamera()
}
new ResizeObserver(resize).observe(stage)
const assemblies = {}
const group = (parent) => {
  const item = new THREE.Group()
  parent.add(item)
  return item
}
function initMeshes(fixture, antenna) {
  const printColors = {
    orange: "#db6337",
    clamp: "#414d4d",
    pin: "#364544",
    pad: "#6b736b",
    nylon: "#d3cebb",
    gold: "#bc9341",
    nickel: "#a7b4af",
    rubber: "#293330",
    tie: "#56796a",
  }
  fixture.traverse((part) => {
    if (!part.isMesh) return
    const ink = printColors[part.material.name]
    if (ink) part.material.color.set(ink)
    part.castShadow = true
    part.receiveShadow = true
  })
  antenna.traverse((part) => {
    if (!part.isMesh) return
    part.castShadow = true
    part.receiveShadow = true
    if (part.material.map && renderer)
      part.material.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  })
  function copy(name, target) {
    const src = fixture.getObjectByName(name)
    if (!src) throw new Error("Missing assembly part " + name)
    const part = src.clone()
    target.add(part)
    return part
  }
  copy("base", model)
  assemblies.mast = copy("mast", model)
  assemblies.basePin = copy("pin", model)
  assemblies.headPin = copy("pin", model)
  assemblies.strap = copy("strap", model)
  const holder = (assemblies.holder = group(model))
  copy("carrier", holder)
  assemblies.jaws = []
  for (const side of [-1, 1]) {
    const lane = group(holder)
    lane.position.y = 36 * side
    const jaw = copy("clamp", lane)
    const screw = copy("screw", lane)
    const nut = copy("nut", lane)
    const lower = copy("pad_lower", lane)
    const upper = copy("pad_upper", lane)
    assemblies.jaws.push({ jaw, screw, nut, upper, lower })
  }
  assemblies.board = group(holder)
  assemblies.board.add(antenna)
  assemblies.plug = group(assemblies.board)
  ;["plug_boot", "plug_nut", "plug_barrel"].forEach((n) => copy(n, assemblies.plug))
  assemblies.cables = {}
  Object.keys(modes).forEach((key) => (assemblies.cables[key] = copy("coax_" + key, model)))
}
function positionModel() {
  if (!state.ready) return
  const p = assemblies,
    upright = state.mode === "upright",
    lift = state.exploded ? 1 : 0
  p.mast.visible = !upright
  p.headPin.visible = !upright
  p.mast.position.z = lift * 53
  p.basePin.rotation.set(0, 0, Math.PI / 2)
  p.basePin.position.set(0, -22.1 - lift * 55, 19)
  p.headPin.rotation.set(0, Math.PI / 2, 0)
  p.headPin.position.set(3, 0, 184.1 + lift * 106)
  p.holder.rotation.set(state.mode === "vertical" ? Math.PI / 2 : 0, upright ? -Math.PI / 2 : 0, 0)
  p.holder.position.set(upright ? 0 : 18, 0, upright ? 34 : 162 + lift * 53)
  p.holder.translateX(lift * 53)
  p.board.position.set(22 + lift * 8, 0, 13.4 + lift * 26)
  p.board.visible = state.board
  const connected = state.board && state.cable && !state.exploded
  p.plug.visible = connected
  p.strap.visible = connected
  for (const [mode, cable] of Object.entries(p.cables)) cable.visible = connected && mode === state.mode
  p.jaws.forEach(({ jaw, screw, nut, upper, lower }) => {
    jaw.position.z = lift * 48
    upper.position.z = lift * 44
    lower.position.z = lift * 8
    screw.position.z = lift * 74
    nut.position.z = -lift * 16
  })
  model.updateMatrixWorld(true)
}
function homeCamera() {
  if (!state.ready || !size.w || !size.h || state.guide) return
  const direction = new THREE.Vector3(...modes[state.mode].direction).normalize()
  const target = new THREE.Vector3(42, -8, 135)
  camera.zoom = 1
  camera.position.copy(target).addScaledVector(direction, 900)
  camera.lookAt(target)
  camera.updateMatrixWorld(true)
  model.updateMatrixWorld(true)
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity
  const matrix = new THREE.Matrix4()
  model.traverseVisible((o) => {
    if (!o.isMesh) return
    matrix.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld)
    const a = matrix.elements,
      verts = o.geometry.getAttribute("position")
    for (let i = 0; i < verts.count; i++) {
      const x = verts.getX(i),
        y = verts.getY(i),
        z = verts.getZ(i)
      const u = a[0] * x + a[4] * y + a[8] * z + a[12],
        v = a[1] * x + a[5] * y + a[9] * z + a[13]
      minX = Math.min(minX, u)
      maxX = Math.max(maxX, u)
      minY = Math.min(minY, v)
      maxY = Math.max(maxY, v)
    }
  })
  target.addScaledVector(
    new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0),
    (minX + maxX) / 2,
  )
  target.addScaledVector(
    new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1),
    (minY + maxY) / 2,
  )
  const aspect = size.w / size.h,
    full = Math.max((maxY - minY) / 0.815, (maxX - minX) / (0.84 * aspect), 65)
  camera.top = full / 2
  camera.bottom = -full / 2
  camera.left = (-full * aspect) / 2
  camera.right = (full * aspect) / 2
  camera.position.copy(target).addScaledVector(direction, 900)
  camera.updateProjectionMatrix()
  controls.target.copy(target)
  controls.update()
  queueRender()
}
function drawAxes() {
  const c = el("axes"),
    ctx = c.getContext("2d"),
    w = c.width,
    h = c.height
  ctx.clearRect(0, 0, w, h)
  camera.updateMatrixWorld()
  const axes = [
    ["X", new THREE.Vector3(1, 0, 0), "#b55a3b"],
    ["Y", new THREE.Vector3(0, 1, 0), "#49735b"],
    ["Z", new THREE.Vector3(0, 0, 1), "#526e82"],
  ]
  const q = camera.quaternion.clone().invert()
  axes.forEach((a) => a[1].applyQuaternion(q))
  axes.sort((a, b) => a[1].z - b[1].z)
  ctx.lineCap = "round"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = "bold 18px ui-monospace,monospace"
  for (const [s, v, color] of axes) {
    const x = 54 + v.x * 33,
      y = 59 - v.y * 33
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = 3.1
    ctx.beginPath()
    ctx.moveTo(54, 59)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.fillText(s, 54 + v.x * 47, 59 - v.y * 47)
  }
  ctx.beginPath()
  ctx.arc(54, 59, 3.4, 0, 2 * Math.PI)
  ctx.fillStyle = "#45554a"
  ctx.fill()
}
function zoom(scale) {
  camera.zoom = THREE.MathUtils.clamp(camera.zoom * scale, controls.minZoom, controls.maxZoom)
  camera.updateProjectionMatrix()
  queueRender()
}
el("zoom-in").onclick = () => zoom(1.22)
el("zoom-out").onclick = () => zoom(1 / 1.22)
el("reset-view").onclick = homeCamera
stage.addEventListener("keydown", (e) => {
  const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "Home"]
  if (!keys.includes(e.key)) return
  e.preventDefault()
  if (e.key === "Home") return homeCamera()
  if (e.key === "+" || e.key === "=") return zoom(1.18)
  if (e.key === "-") return zoom(1 / 1.18)
  const delta = camera.position.clone().sub(controls.target),
    r = delta.length()
  let a = Math.atan2(delta.y, delta.x),
    p = Math.acos(delta.z / r)
  if (e.key === "ArrowLeft") a -= 0.12
  if (e.key === "ArrowRight") a += 0.12
  if (e.key === "ArrowUp") p -= 0.12
  if (e.key === "ArrowDown") p += 0.12
  p = THREE.MathUtils.clamp(p, controls.minPolarAngle, controls.maxPolarAngle)
  camera.position
    .set(r * Math.sin(p) * Math.cos(a), r * Math.sin(p) * Math.sin(a), r * Math.cos(p))
    .add(controls.target)
  controls.update()
  queueRender()
})
const bench = el("workbench")
function fullLabel() {
  const on = !!document.fullscreenElement || bench.classList.contains("expanded")
  el("expand-btn").setAttribute("aria-label", on ? "Exit expanded viewer" : "Expand viewer")
  el("expand-btn").title = on ? "Exit expanded viewer" : "Expand viewer"
}
el("expand-btn").onclick = async () => {
  if (document.fullscreenElement) {
    await document.exitFullscreen()
    return
  }
  if (bench.classList.contains("expanded")) {
    bench.classList.remove("expanded")
    fullLabel()
    return
  }
  try {
    await bench.requestFullscreen()
  } catch {
    bench.classList.add("expanded")
  }
  fullLabel()
}
document.addEventListener("fullscreenchange", fullLabel)
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && bench.classList.contains("expanded")) {
    bench.classList.remove("expanded")
    fullLabel()
  }
})
function refresh(fit = true) {
  const m = modes[state.mode]
  document.querySelectorAll("[data-mode]").forEach((b) => {
    const selected = b.dataset.mode === state.mode
    b.classList.toggle("selected", selected)
    b.setAttribute("aria-pressed", String(selected))
  })
  el("pose-value").innerHTML = m.value + " <em>mm</em>"
  el("pose-note").textContent = state.exploded ? "Assembled · " + m.note.toLowerCase() : m.note
  el("board-switch").setAttribute("aria-checked", String(state.board))
  const cableAvailable = state.board && !state.exploded
  el("cable-switch").disabled = !cableAvailable
  el("cable-switch").title = cableAvailable
    ? ""
    : "Show the assembled antenna to view the connected cable"
  el("cable-switch").setAttribute("aria-checked", String(cableAvailable && state.cable))
  el("explode-switch").setAttribute("aria-checked", String(state.exploded))
  el("view-label").textContent = state.exploded ? "Exploded view" : "Assembled view"
  positionModel()
  if (fit) homeCamera()
  else queueRender()
}
document.querySelectorAll("[data-mode]").forEach(
  (b) =>
    (b.onclick = () => {
      location.hash = b.dataset.mode
    }),
)
el("board-switch").onclick = () => {
  state.board = !state.board
  refresh()
}
el("cable-switch").onclick = () => {
  state.cable = !state.cable
  refresh(false)
}
el("explode-switch").onclick = () => {
  state.exploded = !state.exploded
  refresh()
}
function route() {
  const key = location.hash.slice(1)
  const beforeGuide = state.guide
  state.guide = key === "guide"
  if (Object.hasOwn(modes, key)) state.mode = key
  el("guide-page").hidden = !state.guide
  el("viewer-page").hidden = state.guide
  el("nav-view").href = "#" + state.mode
  el("nav-tsx").href = "./tsx.html?pose=" + state.mode
  el("nav-view").toggleAttribute("aria-current", !state.guide)
  el("nav-guide").toggleAttribute("aria-current", state.guide)
  ;(state.guide ? el("nav-guide") : el("nav-view")).setAttribute("aria-current", "page")
  el("page-title").textContent = state.guide ? "Print & assembly guide" : "Antenna bench stand"
  el("page-intro").textContent = state.guide
    ? "Print, assemble and change the mounting position of the ZA-048 bench stand."
    : "Explore three mounting positions for the log-periodic PCB antenna with its SMA cable connected."
  if (beforeGuide !== state.guide) window.scrollTo(0, 0)
  resize()
  refresh()
}
window.addEventListener("hashchange", route)
route()
// Print geometry comes from this deployment's TSX build. The GLBs contain only
// the antenna, hardware and three example cable routes.
async function loadPrintedParts(fixture) {
  const stl = new STLLoader()
  const inversePrintPose = {
    base: [0, 0, 0, 0],
    mast: [0, Math.PI / 2, 0, 12],
    carrier: [Math.PI, 0, 0, 12],
    clamp: [Math.PI, 0, 0, 21.8],
    pin: [0, 0, 0, 2.5],
  }
  await Promise.all(
    Object.entries(inversePrintPose).map(async ([name, [x, y, z, lift]]) => {
      const geometry = await stl.loadAsync("./files/" + name + ".stl")
      geometry.translate(0, 0, -lift)
      geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z)))
      const material = new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.03 })
      material.name = name === "clamp" || name === "pin" ? name : "orange"
      const mesh = new THREE.Mesh(geometry, material)
      mesh.name = name
      fixture.add(mesh)
    }),
  )
}
Promise.all([
  loader.loadAsync("./assets/hardware-and-coax.glb"),
  loader.loadAsync("./assets/antenna.glb"),
])
  .then(async ([jig, antenna]) => {
    await loadPrintedParts(jig.scene)
    initMeshes(jig.scene, antenna.scene)
    state.ready = true
    el("loading").hidden = true
    stage.dataset.ready = "true"
    resize()
    refresh()
  })
  .catch(() => {
    el("loading").innerHTML = 'The 3D files could not load.<br><a href="./">Reload the viewer</a>'
  })
