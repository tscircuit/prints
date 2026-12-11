import { jscadToManifold } from "@tscircuit/jscad-to-manifold"
import type { JscadPlanOperation } from "jscad-fiber/headless"
import type { ManifoldToplevel } from "manifold-3d"

export interface PartMesh {
  positions: Float32Array
  triangles: Uint32Array
}

export function tessellate(plan: JscadPlanOperation, manifold: ManifoldToplevel): PartMesh {
  const raw = jscadToManifold(plan, { manifold })
  const solid = raw.simplify(0.0005)
  try {
    if (solid.status() !== "NoError" || solid.volume() <= 0) {
      throw new Error("TSX operation tree did not produce a printable solid")
    }
    const mesh = solid.getMesh()
    return { positions: mesh.vertProperties.slice(), triangles: mesh.triVerts.slice() }
  } finally {
    solid.delete()
    raw.delete()
  }
}
