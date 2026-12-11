// Editable JSCAD TSX, in millimetres. +X points to the nose, +Y across the PCB,
// +Z up from the bench. PrintablePart returns one solid in its print orientation.
import type { ReactNode } from "react"
import {
  Colorize,
  Cuboid,
  ExtrudeLinear,
  Hull,
  Polygon,
  Rotate,
  Subtract,
  Translate,
  Union,
} from "jscad-fiber/headless"

type XY = [number, number]
type XYZ = [number, number, number]
type Children = { children: ReactNode }
export type Pose = "vertical" | "horizontal" | "upright"
export const partNames = ["base", "mast", "carrier", "clamp", "pin", "socket_sample"] as const
export type PartName = (typeof partNames)[number]
export type Fit = { socketClearance?: number; pinBore?: number }

const stemWidth = 24
const insertion = 29.6
const seat = 34
const axis = 162
const socketFace = 18
const jawOffset = 36
const overlap = 0.04
const sides = [-1, 1]
const facets = 40

function regularProfile(x: number, y: number, radius: number, count = facets) {
  const points: XY[] = Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)]
  })
  return <Polygon points={points} />
}

function roundedProfile(width: number, height: number, radius: number, x = 0, y = 0) {
  const points: XY[] = []
  for (let corner = 0; corner < 4; corner++) {
    const cx = x + (corner === 0 || corner === 3 ? 1 : -1) * (width / 2 - radius)
    const cy = y + (corner < 2 ? 1 : -1) * (height / 2 - radius)
    for (let i = 0; i <= facets / 4; i++) {
      const angle = (corner * Math.PI) / 2 + (i * 2 * Math.PI) / facets
      points.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)])
    }
  }
  return <Polygon points={points} />
}

function keyedProfile(width: number, corner: number, stretchX = 1) {
  const d = width / 2
  const pts: XY[] = [
    [-d + corner, -d],
    [d - corner, -d],
    [d, -d + corner],
    [d, d - corner],
    [d - corner, d],
    [-d + corner, d],
    [-d, d - corner],
    [-d, -d + corner],
  ]
  return <Polygon points={pts.map(([x, y]): XY => [x * stretchX, y])} />
}

function prism(z: number, height: number, profile: ReactNode) {
  return (
    <Translate z={z}>
      <ExtrudeLinear height={height}>{profile}</ExtrudeLinear>
    </Translate>
  )
}

function pad(x: number, y: number, r: number, z: number, h: number, count = facets) {
  return prism(z, h, regularProfile(x, y, r, count))
}

function box(origin: XYZ, size: XYZ) {
  const center: XYZ = [origin[0] + size[0] / 2, origin[1] + size[1] / 2, origin[2] + size[2] / 2]
  return (
    <Translate offset={center}>
      <Cuboid size={size} />
    </Translate>
  )
}

// Map profile XY onto world YZ. Local extrusion depth points along +X.
function AlongX({ children }: Children) {
  return <Rotate angles={["90deg", 0, "90deg"]}>{children}</Rotate>
}
function prismX(x: number, length: number, profile: ReactNode) {
  return (
    <Translate x={x}>
      <AlongX>
        <ExtrudeLinear height={length}>{profile}</ExtrudeLinear>
      </AlongX>
    </Translate>
  )
}
function taper(w0: number, w1: number, z0: number, z1: number, bevel: number) {
  return (
    <Hull>
      {prism(z0, overlap, keyedProfile(w0, bevel))}
      {prism(z1 - overlap, overlap, keyedProfile(w1, bevel))}
    </Hull>
  )
}
function channel(length: number, width: number) {
  return <ExtrudeLinear height={length}>{keyedProfile(width, 1.1)}</ExtrudeLinear>
}
function Stem({ pinBore = 5.8 }: Fit) {
  return (
    <Subtract>
      <Union>
        {taper(stemWidth - 2.4, stemWidth, -insertion, -insertion + 1.6, 1.6)}
        {prism(-insertion + 1.5, insertion - 1.5 + overlap, keyedProfile(stemWidth, 1.6))}
      </Union>
      <Translate x={-16} z={-15}>
        <AlongX>{channel(32, pinBore)}</AlongX>
      </Translate>
      <Translate y={-16} z={-15}>
        <Rotate angles={["-90deg", 0, 0]}>{channel(32, pinBore)}</Rotate>
      </Translate>
    </Subtract>
  )
}
function Socket({ socketClearance = 0.4 }: Fit) {
  const width = stemWidth + 2 * socketClearance
  return (
    <Union>
      {prism(-30, 30 + 2 * overlap, keyedProfile(width, 1.5))}
      {taper(width, width + 1.8, -1.15, overlap, 1.5)}
    </Union>
  )
}

export function Base({ pinBore = 5.8, socketClearance }: Fit) {
  return (
    <Subtract>
      <Union>
        {sides.map((s) => (
          <Union key={s}>
            <Hull>
              {pad(-59, s * 60, 14, 0, 8)}
              {pad(0, s * 13, 14, 0, 9)}
            </Hull>
            <Hull>
              {pad(0, s * 13, 15, 0, 9)}
              {pad(132, s * 65, 12, 0, 7)}
            </Hull>
            <Hull>
              {pad(-53, s * 55, 4, 5, 3)}
              {pad(-14, s * 12, 5, 5, 15)}
            </Hull>
            <Hull>
              {pad(110, s * 57, 4, 5, 3)}
              {pad(16, s * 12, 5, 5, 15)}
            </Hull>
          </Union>
        ))}
        {prism(
          0,
          6.5,
          <Hull>
            {regularProfile(-59, -60, 6.3)}
            {regularProfile(-59, 60, 6.3)}
          </Hull>,
        )}
        {prism(0, seat, roundedProfile(44, 44, 4))}
      </Union>
      <Translate z={seat}>
        <Socket socketClearance={socketClearance} />
      </Translate>
      <Translate y={-26} z={seat - 15}>
        <Rotate angles={["-90deg", 0, 0]}>{channel(52, pinBore)}</Rotate>
      </Translate>
      {sides.flatMap((s) => [
        ...[-4.8, 4.8].map((d) => prism(-1, 12, roundedProfile(12, 4.5, 1.7, -59, s * 60 + d))),
        prism(-1, 3.2, roundedProfile(15, 15, 2, -59, s * 60)),
      ])}
    </Subtract>
  )
}

export function Mast({ pinBore = 5.8, socketClearance }: Fit) {
  const lowerFrame = (
    <Hull>
      {sides.map((s) => regularProfile(s * 25, seat + 4, 4))}
      {sides.map((s) => regularProfile(s * 10, axis - 20, 6))}
    </Hull>
  )
  const socketHead = (
    <Hull>
      {sides.map((s) => regularProfile(s * 11, axis - 27, 5))}
      {roundedProfile(44, 44, 5, 0, axis)}
    </Hull>
  )
  const window = (
    <Hull>
      {sides.map((s) => regularProfile(s * 10, seat + 19, 4.8))}
      {regularProfile(0, axis - 39, 4)}
    </Hull>
  )
  return (
    <Subtract>
      <Union>
        {prismX(-12, 30, lowerFrame)}
        {prismX(-12, 30, socketHead)}
        <Translate z={seat}>
          <Stem pinBore={pinBore} />
        </Translate>
      </Union>
      {prismX(-13, 32, window)}
      <Translate x={socketFace} z={axis}>
        <Rotate angles={[0, "90deg", 0]}>
          <Socket socketClearance={socketClearance} />
        </Rotate>
      </Translate>
      <Translate x={socketFace - 15} z={axis - 30}>
        {channel(58, pinBore)}
      </Translate>
    </Subtract>
  )
}

export function Carrier({ pinBore }: Fit) {
  const forkOutline = (
    <Union>
      {roundedProfile(24, 94, 4, 12)}
      {sides.map((s) => (
        <Hull key={s}>
          {regularProfile(19, s * jawOffset, 11)}
          {regularProfile(82, s * jawOffset, 7.5)}
        </Hull>
      ))}
    </Union>
  )
  return (
    <Subtract>
      <Union>
        <Rotate angles={[0, "90deg", 0]}>
          <Stem pinBore={pinBore} />
        </Rotate>
        {prism(4, 8, forkOutline)}
        <Hull>
          {box([0, -11, -11.5], [3, 22, 23.5])}
          {box([13, -24, 3.7], [7, 48, 6])}
        </Hull>
        {sides.map((s) => (
          <Hull key={s}>
            {box([8, s * jawOffset - 3, 0.8], [11, 6, 7])}
            {box([75, s * jawOffset - 2, 7], [9, 4, 3])}
          </Hull>
        ))}
      </Union>
      {sides.flatMap((s) => [
        pad(12, s * jawOffset, 2.3, -2, 18),
        pad(12, s * jawOffset, 7.3 / Math.sqrt(3), -6, 13, 6), // M4 nut, 7.3 mm across flats
      ])}
    </Subtract>
  )
}

export function Clamp() {
  const outline = (
    <Hull>
      {regularProfile(7, 0, 7)}
      {roundedProfile(17, 16, 3.2, 36)}
    </Hull>
  )
  return (
    <Subtract>
      <Union>
        {prism(15, 6.8, outline)}
        {box([3, -6, 12], [4.2, 12, 3.1])}
        {box([18.2, -6.5, 12.35], [3.8, 13, 2.8])}
      </Union>
      {pad(12, 0, 2.55, 10, 16)}
    </Subtract>
  )
}

export function Pin() {
  return (
    <Union>
      {prismX(-7, 7.1, keyedProfile(5, 0.8, 2.5))}
      {prismX(-overlap, 44.55, keyedProfile(5, 0.8))}
      <Hull>
        {prismX(44.45, overlap, keyedProfile(5, 0.8))}
        {prismX(46 - overlap, overlap, keyedProfile(3.6, 0.65))}
      </Hull>
    </Union>
  )
}

export function SocketSample(fit: Fit) {
  return (
    <Subtract>
      {prism(0, 9, roundedProfile(32, 32, 2.5))}
      <Translate z={9}>
        <Socket {...fit} />
      </Translate>
    </Subtract>
  )
}

export function PrintablePart({ part, ...fit }: Fit & { part: PartName }) {
  switch (part) {
    case "base":
      return <Base {...fit} />
    case "mast":
      return (
        <Translate z={12}>
          <Rotate angles={[0, "-90deg", 0]}>
            <Mast {...fit} />
          </Rotate>
        </Translate>
      )
    case "carrier":
      return (
        <Translate z={12}>
          <Rotate angles={["180deg", 0, 0]}>
            <Carrier {...fit} />
          </Rotate>
        </Translate>
      )
    case "clamp":
      return (
        <Translate z={21.8}>
          <Rotate angles={["180deg", 0, 0]}>
            <Clamp />
          </Rotate>
        </Translate>
      )
    case "pin":
      return (
        <Translate z={2.5}>
          <Pin />
        </Translate>
      )
    case "socket_sample":
      return <SocketSample {...fit} />
  }
}

// This reference is a viewing aid. Only the six named PrintablePart options are exported for printing.
function BoardReference() {
  const outline: XY[] = [
    [0, -123.4],
    [11.7, -135],
    [54.9, -135],
    [230, -8.4],
    [230, 8.4],
    [54.9, 135],
    [11.7, 135],
    [0, 123.4],
  ]
  return (
    <Translate x={22} z={13.4}>
      <Colorize color="#333b40">
        <Subtract>
          {prism(-0.4, 0.8, <Polygon points={outline} />)}
          {pad(11.4, 0, 3.6, -1, 2)}
          {[
            [4.9, 119.7],
            [4.3, -88.1],
            [182.3, -37.1],
          ].map(([x, y]) => pad(x, y, 1.1, -1, 2))}
          {sides.map((s) =>
            prism(
              -1,
              2,
              <Hull>
                {regularProfile(6.7, s * 43.2 - 3.75, 1.6)}
                {regularProfile(6.7, s * 43.2 + 3.75, 1.6)}
              </Hull>,
            ),
          )}
        </Subtract>
      </Colorize>
      <Colorize color="#c59d50">
        <Union>
          {box([224, -3.15, 1.15], [6.1, 6.3, 7.15])}
          <Translate z={5.5}>{prismX(214, 10.2, regularProfile(0, 0, 3.1))}</Translate>
        </Union>
      </Colorize>
    </Translate>
  )
}

export default function AntennaStand({
  pose = "vertical",
  showBoard = true,
  ...fit
}: Fit & {
  pose?: Pose
  showBoard?: boolean
} = {}) {
  const upright = pose === "upright"
  const orange = "#df6a3e",
    charcoal = "#414f51"
  return (
    <>
      <Colorize color={orange}>
        <Base {...fit} />
      </Colorize>
      <Translate y={-22.1} z={seat - 15}>
        <Rotate angles={[0, 0, "90deg"]}>
          <Colorize color={charcoal}>
            <Pin />
          </Colorize>
        </Rotate>
      </Translate>
      {!upright && (
        <>
          <Colorize color={orange}>
            <Mast {...fit} />
          </Colorize>
          <Translate x={3} z={axis + 22.1}>
            <Rotate angles={[0, "90deg", 0]}>
              <Colorize color={charcoal}>
                <Pin />
              </Colorize>
            </Rotate>
          </Translate>
        </>
      )}
      <Translate x={upright ? 0 : socketFace} z={upright ? seat : axis}>
        <Rotate angles={[pose === "vertical" ? "90deg" : 0, upright ? "-90deg" : 0, 0]}>
          <Colorize color={orange}>
            <Carrier {...fit} />
          </Colorize>
          {sides.map((s) => (
            <Translate key={s} y={s * jawOffset}>
              <Colorize color={charcoal}>
                <Clamp />
              </Colorize>
            </Translate>
          ))}
          {showBoard && <BoardReference />}
        </Rotate>
      </Translate>
    </>
  )
}
