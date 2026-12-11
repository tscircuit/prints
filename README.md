# tscircuit prints

Printable CAD models for lab equipment and other tscircuit hardware.

| Model | Source and print files | Viewer |
| --- | --- | --- |
| ZeenKo ZA-048 antenna bench stand | [Lab equipment](lab-equipment/za-048-antenna-stand) | [Interactive assembly](https://tscircuit-prints.vercel.app/) · [TSX model](https://tscircuit-prints.vercel.app/tsx.html) |

The ZA-048 carrier holds the antenna in vertical, horizontal and nose-up positions with a flexible SMA cable attached. The model folder includes the editable JSCAD TSX, print-oriented STLs, a two-plate Bambu Studio project and an illustrated build guide.

## Develop locally

Install Bun, then run the following commands at the repository root.

```sh
bun install --frozen-lockfile
bun run typecheck
bun run dev
```

The local preview uses Python 3's static HTTP server at <http://127.0.0.1:4173>. Run `bun run build` after editing to refresh it.

`bun run export:print` updates the checked-in print files. The build compiles the TSX components with jscad-fiber and Manifold, exports each part, refreshes the triangles in the Bambu project while preserving its plate layout, and packages the downloads. The TSX viewer evaluates the same design in the browser. The assembly viewer adds the textured PCB and cable routing illustrations.

Vercel builds the site from this repository. Pull requests receive preview deployments, and pushes to `main` deploy to production.
