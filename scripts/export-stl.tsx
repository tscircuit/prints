import { mkdir, readFile } from "node:fs/promises"
import path from "node:path"
import { zipSync } from "fflate"
import { renderToJscadPlan } from "jscad-fiber/headless"
import Module from "manifold-3d"
import { BufferAttribute, BufferGeometry, Mesh } from "three"
import { STLExporter } from "three/addons/exporters/STLExporter.js"
import {
  partNames,
  PrintablePart,
  type PartName,
} from "../lab-equipment/za-048-antenna-stand/za-048-stand.jscad"
import { tessellate, type PartMesh } from "../lib/tessellate"
import { archiveSettings, makeBambuProject } from "./bambu-project"

export const modelDir = path.resolve(import.meta.dir, "../lab-equipment/za-048-antenna-stand")
export async function exportPrintKit(directory = path.join(modelDir, "print")) {
  await mkdir(directory, { recursive: true })
  const manifold = await Module()
  manifold.setup()
  const serializer = new STLExporter()
  const meshes = new Map<PartName, PartMesh>()
  const zipFiles: Record<string, Uint8Array> = {}

  for (const part of partNames) {
    const mesh = tessellate(renderToJscadPlan(<PrintablePart part={part} />), manifold)
    meshes.set(part, mesh)
    const geometry = new BufferGeometry()
    geometry.setAttribute("position", new BufferAttribute(mesh.positions, 3))
    geometry.setIndex(new BufferAttribute(mesh.triangles, 1))
    const bytes = new Uint8Array(serializer.parse(new Mesh(geometry), { binary: true }).buffer)
    await Bun.write(path.join(directory, part + ".stl"), bytes)
    zipFiles["print/" + part + ".stl"] = bytes
    geometry.dispose()
  }

  const project = "za-048-p2s-petg.3mf"
  const bambu = makeBambuProject(await readFile(path.join(modelDir, "print", project)), meshes)
  await Bun.write(path.join(directory, project), bambu)
  zipFiles["print/" + project] = bambu
  for (const name of [
    "README.md",
    "za-048-stand.jscad.tsx",
    "images/mount-positions.webp",
    "images/carrier-pads.png",
    "reference/ZA-048-stand.scad",
    "reference/za048-reference.json",
  ]) {
    zipFiles[name] = await readFile(path.join(modelDir, name))
  }
  const kit = Object.fromEntries(
    Object.entries(zipFiles).map(([name, bytes]) => ["ZA-048-print-kit/" + name, bytes]),
  )
  await Bun.write(path.join(directory, "za-048-print-kit.zip"), zipSync(kit, archiveSettings))
  console.log("Exported six TSX solids, two Bambu plates and the complete print kit.")
}
if (import.meta.main) await exportPrintKit(process.argv[2])
