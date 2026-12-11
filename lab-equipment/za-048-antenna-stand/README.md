# ZeenKo ZA-048 antenna bench stand

Use the tall mast to point the antenna forward with the PCB horizontal or vertical. For a nose-up position, move the carrier directly into the base. The PCB stays in the padded carrier during all three changes. Connect the antenna to an instrument on the bench with a flexible SMA coax cable.

![Vertical, horizontal and nose-up assemblies](images/mount-positions.webp)

[Interactive assembly](https://tscircuit-prints.vercel.app/) · [TSX viewer](https://tscircuit-prints.vercel.app/tsx.html) · [Editable TSX](za-048-stand.jscad.tsx) · [Download print kit](https://tscircuit-prints.vercel.app/files/za-048-print-kit.zip)

## Print

Open the [two-plate project](print/za-048-p2s-petg.3mf) in Bambu Studio. For other printers use the millimetre STLs in the [print folder](print) in their saved print orientations.

| Plate | Part | Quantity | Print orientation |
| --- | --- | ---: | --- |
| 1 | Base | 1 | Feet on bed, square opening upward |
| 2 | Mast | 1 | Broad back on bed, cross socket vertical to the bed |
| 2 | Carrier | 1 | PCB-bearing face on bed |
| 2 | Clamp | 2 | Flat upper face on bed |
| 2 | Pin | 2 | Along the bed, paddle and shaft on their flats |

The project uses a Bambu Lab P2S, 0.6 mm nozzle, Generic PETG, Textured PEI plate, a 0.30 mm first layer and 0.24 mm subsequent layers, four walls, 20% gyroid infill and supports off. Both plates were reopened and sliced in Bambu Studio 2.9.1.70. It estimated 111 g and 2 h 56 min for the base, and 152 g and 3 h 51 min for the other six pieces. The base needs a 217 × 154 mm printable footprint plus your slicer's margin.

The optional 32 × 32 × 9 mm socket sample is available as a [separate STL](print/socket_sample.stl). A printed carrier stem should slide into it by hand in both quarter-turn positions. Its nominal stem width is 24.0 mm with 0.40 mm clearance on each face. Remove any first-layer lip on the stem. To tune the fit, adjust `socketClearance` in [the TSX source](za-048-stand.jscad.tsx) and regenerate the kit. The source also accepts `pinBore`. Both parameters are measured in mm.

## Edit the TSX

`za-048-stand.jscad.tsx` exports the complete stand by default. Pass `pose="vertical"`, `pose="horizontal"` or `pose="upright"` to change the assembly. Use the named `PrintablePart` component for individual pieces in their print orientation. From a checkout of [tscircuit/prints](https://github.com/tscircuit/prints), run `bun install --frozen-lockfile` followed by `bun run export:print` to regenerate the STLs, two-plate project, and ZIP.

The [original OpenSCAD model](reference/ZA-048-stand.scad) and [antenna measurements](reference/za048-reference.json) are included for comparison.

## Hardware

- Two M4 × 20 mm nylon pan-head screws and two standard M4 nylon hex nuts (about 7 mm across flats). There is access from the underside for installing the nuts.
- Self-adhesive, compressible 1 mm foam. Cut two lower clamp pads at 18 × 12 mm, two upper jaw pads at 17 × 12 mm, and two forward support pads at 16 × 11 mm.
- A flexible SMA male coax lead suited to the instrument and, optionally, a 6–10 mm soft cable strap.

## Fit the carrier to the PCB

![Carrier viewed from the PCB side with pad locations](images/carrier-pads.png)

1. Remove the factory clamp or tripod if fitted. Insert the nuts in the hex pockets underneath the carrier. Put the four lower foam pads on the two forks as shown. Put the other two pads under the tips of the upper clamp jaws.
2. Place the identical jaws over the screw holes. Point the short heel and the small locating step on each jaw toward the square stem. Point the padded tip down its fork. Start both screws from the top and leave them loose enough to admit the PCB.
3. Slide the antenna’s broad rear edge over the forks and between the pads. The SMA jack at the narrow nose faces the same side as the screw heads. Seat the rear edge against the two small steps. Keep the foam clear of those steps.
4. Bring the jaws down evenly by hand. The foam should lightly compress and the board should stay flat. Check that the board stays in the carrier when you tilt it on edge, while holding it over the bench.

## Change position with the coax attached

**Vertical or horizontal.** Set the base with the longer pair of feet pointing toward the antenna nose. Seat the mast in the base, with the beveled opening of the top socket toward those feet. Insert one pin through the side of the base. Push the carrier stem fully into the top socket. Insert the other pin down through the mast head. To roll the polarization 90°, support the board, withdraw the upper pin and carrier, turn the carrier a quarter-turn and reinsert both. The antenna boresight stays forward.

**Nose-up.** Support the carrier and withdraw it from the mast. Remove the base pin and lift the mast out. Drop the carrier stem directly into the base with the antenna nose up, then reinsert the base pin. The other pin and mast can be set aside.

**Cable routing.** At the narrow nose the female SMA jack opens back toward the broad edge. Mate the male coax plug by hand. Leave enough slack to lift and turn the carrier, and follow your cable’s minimum bend radius. For longer leads, pass a soft strap through the two slots in either rear foot. Loosen the strap when reorienting if it takes up the slack. Support the instrument and the rest of the lead on the bench. The illustrated route uses roughly 0.32–0.49 m of flexible cable, depending on position. A shorter lead can exit directly to a supported instrument.

## Dimensions and verification

| Dimension | Model value |
| --- | ---: |
| Base footprint | 217 × 154 mm |
| Horizontal socket center | 162 mm above bench |
| Vertical polarization, lowest PCB edge | 27 mm above bench |
| Horizontal polarization, PCB underside | 175 mm above bench |
| Nose-up, nose height | 286 mm above bench |

The antenna reference uses a 270 mm span, 230 mm rear-to-nose depth and reported 0.8 mm laminate. The local outline, housing and mating height come from photo estimates. The carrier grips the broad rear edge without requiring a specific pattern of board holes. Check pad compression, grip and connector clearance against your own unit.

The five required part shapes and optional socket sample each export as a single watertight solid. Their bounding boxes match the previous OpenSCAD design within 0.001 mm. The two pins seat in the modeled sockets, and the board, attached plug and illustrated coax route clear the printed geometry in each position. Each of the seven required printed pieces generated extrusion in Bambu Studio. Physical printing, fit, resistance to cable pull and RF performance remain untested.

[Antenna dimensions](https://www.satshop.fi/en/za-048-400-8000-mhz-directional-antenna-for-tinysa.html) · [ZA-048 product leaflet](https://www.rcscomponents.kiev.ua/datasheets/ZA-048-info.pdf) · [Reported laminate thickness](https://manuals.plus/asin/B0DSW2RP6M) · [Bare-board product photograph](https://ae01.alicdn.com/kf/S61afdeb7f9c44ebeb37bfe54f53d0282X.jpg)
