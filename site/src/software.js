// Interactive orthographic renderer for browsers without WebGL. It uses the same
// meshes, PCB textures, camera and mount transforms as the accelerated view.
import { Matrix4, Vector3, SRGBColorSpace, DoubleSide } from "three"
export class SoftwareView {
  constructor() {
    this.canvas = document.createElement("canvas")
    this.ctx = this.canvas.getContext("2d")
    this.layer = document.createElement("canvas")
    this.ink = this.layer.getContext("2d")
    this.textures = new WeakMap()
  }
  resize(w, h) {
    const scale = Math.min(1, 1024 / w, 880 / h)
    this.w = this.canvas.width = this.layer.width = Math.max(1, Math.round(w * scale))
    this.h = this.canvas.height = this.layer.height = Math.max(1, Math.round(h * scale))
    this.depth = new Float32Array(this.w * this.h)
    this.frame = this.ink.createImageData(this.w, this.h)
  }
  getTexture(map) {
    if (!map) return null
    if (this.textures.has(map)) return this.textures.get(map)
    const img = map.image,
      tmp = document.createElement("canvas")
    if (!img || !img.width) return null
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height))
    tmp.width = Math.max(1, Math.round(img.width * scale))
    tmp.height = Math.max(1, Math.round(img.height * scale))
    const c = tmp.getContext("2d", { willReadFrequently: true })
    c.drawImage(img, 0, 0, tmp.width, tmp.height)
    const data = c.getImageData(0, 0, tmp.width, tmp.height)
    this.textures.set(map, data)
    return data
  }
  render(model, camera) {
    if (!this.frame) return
    const w = this.w,
      h = this.h,
      ctx = this.ctx
    ctx.fillStyle = "#e9ede9"
    ctx.fillRect(0, 0, w, h)
    camera.updateMatrixWorld()
    model.updateMatrixWorld(true)
    const toScreen = (x, y, z) => {
      const p = new Vector3(x, y, z).project(camera)
      return [((p.x + 1) * w) / 2, ((1 - p.y) * h) / 2]
    }
    for (let i = -600; i <= 600; i += 20) {
      ctx.strokeStyle = i % 100 === 0 ? "#cdd5cf" : "#dee4de"
      ctx.lineWidth = i % 100 === 0 ? 0.85 : 0.6
      ctx.beginPath()
      ctx.moveTo(...toScreen(i, -680, 0))
      ctx.lineTo(...toScreen(i, 680, 0))
      ctx.moveTo(...toScreen(-680, i, 0))
      ctx.lineTo(...toScreen(680, i, 0))
      ctx.stroke()
    }
    if (camera.position.z > 0) {
      ctx.fillStyle = "#57675b19"
      ctx.beginPath()
      const feet = [
        [-66, -68],
        [-52, -71],
        [5, -29],
        [129, -72],
        [146, -65],
        [145, 65],
        [132, 76],
        [-65, 67],
      ]
      feet.forEach(([x, y], i) => {
        const p = toScreen(x + 4, y + 4, 0)
        if (i === 0) ctx.moveTo(...p)
        else ctx.lineTo(...p)
      })
      ctx.closePath()
      ctx.fill()
    }
    this.depth.fill(Infinity)
    this.frame.data.fill(0)
    const viewProjection = new Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    )
    model.traverseVisible((obj) => {
      if (obj.isMesh) this.drawMesh(obj, viewProjection)
    })
    this.ink.putImageData(this.frame, 0, 0)
    ctx.drawImage(this.layer, 0, 0)
  }
  drawMesh(obj, viewProjection) {
    const w = this.w,
      h = this.h,
      geo = obj.geometry,
      pos = geo.attributes.position,
      uv = geo.attributes.uv
    const mat = obj.material,
      tex = uv && this.getTexture(mat.map),
      ix = geo.index?.array
    const transform = new Matrix4().multiplyMatrices(viewProjection, obj.matrixWorld).elements
    const basis = obj.matrixWorld.elements,
      xy = new Float32Array(pos.count * 3)
    const c = mat.color.getHex(SRGBColorSpace),
      red = c >> 16,
      green = (c >> 8) & 255,
      blue = c & 255
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i),
        p = i * 3
      xy[p] = ((1 + transform[0] * x + transform[4] * y + transform[8] * z + transform[12]) * w) / 2
      xy[p + 1] = ((1 - transform[1] * x - transform[5] * y - transform[9] * z - transform[13]) * h) / 2
      xy[p + 2] = transform[2] * x + transform[6] * y + transform[10] * z + transform[14]
    }
    const depth = this.depth,
      out = this.frame.data,
      total = ix ? ix.length : pos.count
    for (let f = 0; f < total; f += 3) {
      const a = ix ? ix[f] : f,
        b = ix ? ix[f + 1] : f + 1,
        c = ix ? ix[f + 2] : f + 2
      const ap = a * 3,
        bp = b * 3,
        cp = c * 3
      const x0 = xy[ap],
        y0 = xy[ap + 1],
        x1 = xy[bp],
        y1 = xy[bp + 1],
        x2 = xy[cp],
        y2 = xy[cp + 1]
      const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
      if (Math.abs(area) < 0.012 || (area > 0 && mat.side !== DoubleSide)) continue
      const inv = 1 / area
      const l = Math.max(0, Math.floor(Math.min(x0, x1, x2))),
        r = Math.min(w - 1, Math.ceil(Math.max(x0, x1, x2)))
      const t = Math.max(0, Math.floor(Math.min(y0, y1, y2))),
        bt = Math.min(h - 1, Math.ceil(Math.max(y0, y1, y2)))
      const ax = pos.getX(b) - pos.getX(a),
        ay = pos.getY(b) - pos.getY(a),
        az = pos.getZ(b) - pos.getZ(a)
      const bx = pos.getX(c) - pos.getX(a),
        by = pos.getY(c) - pos.getY(a),
        bz = pos.getZ(c) - pos.getZ(a)
      const nx = ay * bz - az * by,
        ny = az * bx - ax * bz,
        nz = ax * by - ay * bx,
        len = Math.hypot(nx, ny, nz) || 1
      const sx = (basis[0] * nx + basis[4] * ny + basis[8] * nz) / len,
        sy = (basis[1] * nx + basis[5] * ny + basis[9] * nz) / len,
        sz = (basis[2] * nx + basis[6] * ny + basis[10] * nz) / len
      const shade = 0.67 + 0.22 * Math.max(0, sz) + 0.23 * Math.max(0, -0.45 * sx - 0.5 * sy + 0.73 * sz)
      const u0 = tex ? uv.getX(a) : 0,
        v0 = tex ? uv.getY(a) : 0,
        u1 = tex ? uv.getX(b) : 0,
        v1 = tex ? uv.getY(b) : 0,
        u2 = tex ? uv.getX(c) : 0,
        v2 = tex ? uv.getY(c) : 0
      for (let y = t; y <= bt; y++)
        for (let x = l; x <= r; x++) {
          const px = x + 0.5,
            py = y + 0.5
          const m = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) * inv
          const n = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) * inv,
            k = 1 - m - n
          if (m < -0.00002 || n < -0.00002 || k < -0.00002) continue
          const z = m * xy[ap + 2] + n * xy[bp + 2] + k * xy[cp + 2],
            p = y * w + x
          if (z >= depth[p]) continue
          depth[p] = z
          let rr = red,
            gg = green,
            bb = blue
          if (tex) {
            const tx = Math.max(
              0,
              Math.min(tex.width - 1, Math.floor((u0 * m + u1 * n + u2 * k) * tex.width)),
            )
            const ty = Math.max(
              0,
              Math.min(tex.height - 1, Math.floor((v0 * m + v1 * n + v2 * k) * tex.height)),
            )
            const i = (ty * tex.width + tx) * 4
            rr = tex.data[i]
            gg = tex.data[i + 1]
            bb = tex.data[i + 2]
          }
          const j = p * 4
          out[j] = rr * shade
          out[j + 1] = gg * shade
          out[j + 2] = bb * shade
          out[j + 3] = 255
        }
    }
  }
}
