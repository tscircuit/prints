const byId = (id) => document.getElementById(id)
const part = byId("part"),
  pose = byId("pose"),
  frame = byId("native-frame"),
  wire = byId("wire")
const query = new URLSearchParams(location.search)
for (const field of [part, pose]) {
  const value = query.get(field.id)
  if ([...field.options].some((option) => option.value === value)) field.value = value
}
let wireframe = query.get("wire") === "1"
function update() {
  const assembly = part.value === "assembly"
  const params = new URLSearchParams({ part: part.value })
  byId("nav-view").href = byId("hardware-view").href = "./#" + pose.value
  if (assembly) params.set("pose", pose.value)
  if (wireframe) params.set("wire", "1")
  history.replaceState(null, "", "?" + params)
  frame.src = "./native.html#" + params
  byId("pose-controls").hidden = !assembly
  byId("dimensions").textContent = "Loading…"
  wire.setAttribute("aria-checked", String(wireframe))
  byId("part-file").href = assembly ? "./files/za-048-print-kit.zip" : "./files/" + part.value + ".stl"
  byId("part-file").textContent = assembly ? "Download print kit" : "Download part STL"
}
part.onchange = update
pose.onchange = update
wire.onclick = () => {
  wireframe = !wireframe
  update()
}
byId("camera-home").onclick = () =>
  frame.contentWindow.postMessage({ type: "reset-camera" }, location.origin)
window.addEventListener("message", (event) => {
  const data = event.data
  if (
    event.origin !== location.origin ||
    event.source !== frame.contentWindow ||
    data?.type !== "tsx-rendered" ||
    data.part !== part.value
  )
    return
  wire.disabled = !data.webgl
  if (!data.webgl && wireframe) {
    wireframe = false
    wire.setAttribute("aria-checked", "false")
    const params = new URLSearchParams(location.search)
    params.delete("wire")
    history.replaceState(null, "", "?" + params)
  }
  byId("dimensions").textContent = data.dimensions.map((n) => Number(n.toFixed(1))).join(" × ") + " mm"
})
update()
