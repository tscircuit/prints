// Reuse the checked-in Bambu project's plate layout, placement, printer presets and
// object IDs. Replace each object's triangles with the current TSX export.
import { DOMParser, XMLSerializer } from "@xmldom/xmldom"
import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate"
import type { PartMesh } from "../lib/tessellate"
import type { PartName } from "../lab-equipment/za-048-antenna-stand/za-048-stand.jscad"

export const archiveSettings = { mtime: new Date(2020, 0, 1), level: 6 as const }

export function makeBambuProject(template: Uint8Array, meshes: Map<PartName, PartMesh>) {
  const entries = unzipSync(template)
  const parse = (name: string) =>
    new DOMParser().parseFromString(strFromU8(entries[name]), "application/xml")
  const configName = "Metadata/model_settings.config"
  const config = parse(configName)
  const objects = Array.from(parse("3D/3dmodel.model").getElementsByTagName("object"))
  const settings = Array.from(config.getElementsByTagName("object"))
  const seen = new Map<string, number>()

  for (const object of settings) {
    const component = objects
      .find((o) => o.getAttribute("id") === object.getAttribute("id"))
      ?.getElementsByTagName("component")[0]
    const modelName = component
      ?.getAttributeNS("http://schemas.microsoft.com/3dmanufacturing/production/2015/06", "path")
      ?.replace(/^\//, "")
    const part = object.getElementsByTagName("part")[0]
    if (!modelName || !entries[modelName] || !part) throw new Error("Incomplete 3MF object mapping")
    const fields = new Map(
      Array.from(part.getElementsByTagName("metadata")).map((m) => [
        m.getAttribute("key"),
        m.getAttribute("value"),
      ]),
    )
    const name = fields.get("source_file")?.replace(/\.stl$/, "") as PartName
    const mesh = meshes.get(name)
    if (!mesh) throw new Error("Unknown part in Bambu layout: " + name)
    seen.set(name, (seen.get(name) ?? 0) + 1)
    const offset = ["x", "y", "z"].map((axis) => Number(fields.get("source_offset_" + axis)))
    const vertexTags: string[] = [],
      triangleTags: string[] = []
    for (let i = 0; i < mesh.positions.length; i += 3) {
      const [x, y, z] = offset.map((v, j) => Number((mesh.positions[i + j] - v).toPrecision(10)))
      vertexTags.push(`<vertex x="${x}" y="${y}" z="${z}"/>`)
    }
    for (let i = 0; i < mesh.triangles.length; i += 3) {
      triangleTags.push(
        `<triangle v1="${mesh.triangles[i]}" v2="${mesh.triangles[i + 1]}" v3="${mesh.triangles[i + 2]}"/>`,
      )
    }
    const model = strFromU8(entries[modelName])
    const body = /<mesh>[\s\S]*?<\/mesh>/g
    if (Array.from(model.matchAll(body)).length !== 1)
      throw new Error("Expected a single mesh in " + modelName)
    const replacement =
      "<mesh><vertices>" +
      vertexTags.join("\n") +
      "</vertices><triangles>" +
      triangleTags.join("\n") +
      "</triangles></mesh>"
    entries[modelName] = strToU8(model.replace(body, replacement))
    for (const node of Array.from(object.getElementsByTagName("*"))) {
      if (node.hasAttribute("face_count")) node.setAttribute("face_count", String(triangleTags.length))
    }
  }
  for (const [name, quantity] of Object.entries({ base: 1, mast: 1, carrier: 1, clamp: 2, pin: 2 })) {
    if (seen.get(name) !== quantity || seen.size !== 5)
      throw new Error("Wrong print quantity for " + name)
  }
  entries[configName] = strToU8(new XMLSerializer().serializeToString(config))
  return zipSync(entries, archiveSettings)
}
