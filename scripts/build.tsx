import { copyFile, mkdir } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { exportPrintKit, modelDir } from "./export-stl"

const root = path.resolve(import.meta.dir, "..")
const dist = path.join(root, "dist")
const assets = path.join(dist, "assets")
await mkdir(assets, { recursive: true })

await exportPrintKit(path.join(dist, "files"))
const sourceName = "za-048-stand.jscad.tsx"
await copyFile(path.join(modelDir, sourceName), path.join(dist, "files", sourceName))
for (const name of ["index.html", "tsx.html", "native.html", "style.css", "mark.svg"]) {
  await copyFile(path.join(root, "site", name), path.join(dist, name))
}
for (const name of ["antenna.glb", "hardware-and-coax.glb"]) {
  await copyFile(path.join(modelDir, "reference", name), path.join(assets, name))
}
for (const name of ["mount-positions.webp", "carrier-pads.png"]) {
  await copyFile(path.join(modelDir, "images", name), path.join(assets, name))
}
await copyFile(path.join(root, "site/three-license.txt"), path.join(assets, "three-license.txt"))
const manifoldDir = path.dirname(fileURLToPath(import.meta.resolve("manifold-3d")))
for (const name of ["manifold.js", "manifold.wasm", "LICENSE"]) {
  await copyFile(
    path.join(manifoldDir, name),
    path.join(assets, name === "LICENSE" ? "manifold-license.txt" : name),
  )
}

for (const [source, output] of [
  ["viewer.js", "app.js"],
  ["native-view.tsx", "native.js"],
  ["tsx-controls.js", "tsx-controls.js"],
]) {
  const build = await Bun.build({
    entrypoints: [path.join(root, "site/src", source)],
    target: "browser",
    format: "esm",
    minify: true,
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
  })
  if (!build.success) throw new AggregateError(build.logs, "Could not build " + source)
  await Bun.write(path.join(dist, output), build.outputs[0])
}
