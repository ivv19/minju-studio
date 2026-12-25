# Minju Studio

**English** · [简体中文](README.zh-CN.md)

Minju Studio is a local 3D editor for Chinese vernacular architecture. Describe a house, an alley or a street market in Chinese, then refine it one instruction at a time. For example, you can add a house to each side of an alley while keeping the same frontage, weather and time of day.

[Run locally](#run-locally) · [Dimensions](#scenes-and-dimensions) · [Instructions](#edit-an-alley-in-four-steps) · [Props](#place-and-edit-props) · [Export](#save-a-project-or-export-a-model) · [Technology stack](#technology-stack) · [API](#local-api)

![Minju Studio showing a southern Fujian market, a prop library and controls for weather and instructions](docs/images/editor.webp)

The editor includes Huizhou and southern Fujian houses, the Yellow Crane Tower and towns with surrounding terrain. Each scene has its own building rules, supported components and dimension limits. The editor asks for clarification when an edit falls outside those limits.

## Run locally

You need Node.js **22.12 or later**, npm, and a browser with WebGL 2. Blender is optional and is used to edit exported models.

```sh
npm ci
npm run dev
```

Open [the editor on localhost](http://127.0.0.1:5173/). The interface and supported instructions are in Simplified Chinese. On Windows, use `npm.cmd` in place of `npm` if PowerShell blocks the npm script shim. The Node server listens on `127.0.0.1`. You can change the port with the `PORT` environment variable.

For a built frontend served by the same Node backend, run `npm run build` followed by `npm start`. Scene generation and instruction parsing use local API endpoints, so serving `dist/` on its own does not provide the full editor.

## Scenes and dimensions

Choose **整套** (presets) to start with an assembled layout and its props. The six presets are a Huizhou market, a southern Fujian market, a northern Shaanxi cave courtyard, a Huizhou lane, a Jiangnan tea pavilion and a streetside teahouse. Choose **单体** (single building) to start with the structure alone, then open **小件** (props) to furnish it.

The [parameter rules](src/intent.js) use metres. Width is measured across the front and depth runs from front to back.

| Scene | Width | Depth | Editable features |
| --- | --- | --- | --- |
| Huizhou or southern Fujian house | 4 to 12 | 4 to 10 | Set zero to four front windows. Place the door on the left, in the center or on the right. |
| Alley or market | Per house | Per house | Set a clear passage of 1.5 to 6 m and an integer count of two to five houses per side. |
| Northern Shaanxi cave dwelling | 12 to 24 | 6 to 12 | Retains its opening layout. |
| Streetside teahouse | 4 to 12 | 4 to 10 | Retains its floor count, doors and windows. |
| Jiangnan tea pavilion | 4 to 8 | 4 to 8 | Retains its open, single-story structure. |
| Yellow Crane Tower | 24 to 36 | 24 to 36 | Retains the five-story exterior and facade openings. |

Submit one instruction of 1 to 500 characters. If the requested structure or dimensions fall outside the supported range, the editor explains the constraint and keeps the current model. For instance, replace `巷宽 7 米` with `巷宽 5 米` to request a valid 5 m passage. In rules mode, use explicit lengths in place of percentages.

## Edit an alley in four steps

Enter the Chinese instructions below one at a time in **创作指令**. Wait for each edit to finish before submitting the next. The local parser handles all four steps without a model provider.

| Instruction | Expected result |
| --- | --- |
| 下雨的夜晚，建一条闽南小巷，巷宽两米半，每侧四栋，每户面宽 6 米 | A southern Fujian alley on a rainy night. Four houses on each side, a 2.5 m passage and a 6 m frontage for each house. |
| 再加宽半米，两边各加一户 | The passage widens to 3 m. Each side now has five houses, still 6 m wide. |
| 换成徽州，翻新外墙 | Switch to Huizhou architecture with newly finished walls. Keep the alley width, house count and rainy night. |
| 回到单栋 | Return to a single Huizhou house with a 6 m frontage. |

The editor tracks two widths. In the scene description, `width` controls the frontage of each house and `alley.width` controls the clear distance between the rows. To change both, try `巷道净宽改成 3.2 米，每栋宽 8 米`. Use **撤销上次修改** to undo the last edit. The [instruction tests](tests/intent.test.js) include more examples of relative edits, doors, windows and scene changes.

## Place and edit props

1. **Add an object.** Choose a produce stall, tea table, courtyard wall with a decorative window, stone well, drying rack, handcart, grain rack or lantern. A scene accepts up to 24 props, including existing placements.
2. **Adjust placement.** Select the item by number in the list. Each directional button moves it 0.5 m. The rotation control turns it 15 degrees clockwise. Two steps right and three turns move a table 1 m and rotate it 45 degrees.
3. **Reuse an asset.** Choose 下载选中小件 GLB to download the selected prop separately. Save a project file as well to retain its placement in the street.
4. **Undo a change.** Remove the selected prop or click 撤销上次修改 to restore the previous scene and appearance. The session keeps up to 20 edits. Save the project before refreshing the page.

The [placement rules](src/layout.js) store the type, ground coordinates and rotation for each item. Each coordinate must be within 60 m of zero and the rotation must stay between −360 and 360 degrees.

## Compare lighting and weather

| Clear day | Rainy night |
| --- | --- |
| ![Daylight on a Huizhou market street with a circular gate at the far end](docs/images/day.webp) | ![The same gate and stalls at night with lantern light reflected in wet paving](docs/images/rain.webp) |

In the Huizhou market, try `切换到夜景` and then `下雨`. Keep the circular gate in view and compare the light under the eaves and on the paving. The instruction `改为晴天` clears the rain while keeping the night setting. Switch to the white model to inspect roof shapes, openings and street proportions.

## Save a project or export a model

| Next step | Option | File contents |
| --- | --- | --- |
| Resume editing | 保存项目 · `.minju.json` | Scene parameters and the selected material or white appearance. Use 打开项目 to rebuild the scene. |
| Continue in Blender | 材质模型 · GLB | Separate components with textures. |
| Review massing or assign new materials | 白模 · GLB | Separate components with one white material. |
| Transfer geometry | 通用网格 · OBJ | Meshes grouped by component, without textures. |
| Share the current view | 渲染图 · PNG | A still image with a 2,560 px long edge. Requires a working WebGL preview. |

Keep a project file alongside the exported mesh to reproduce the editable parameters. To reuse a single prop, select it and download its GLB separately. See the [project file reader](src/project.js) and [export controls](src/main.jsx).

### Reopen a project

打开项目 reads a `.minju.json` file, checks its format, version, scene parameters and appearance, then regenerates the model. The current format is version 1 with a 32 KiB file limit. The file excludes undo history, the current camera and any changes made to exported geometry in Blender.

If the viewport reports that WebGL is unavailable, you can still download the generated GLB. To export a PNG from the current viewpoint, restore the preview in a browser with WebGL 2.

## Optional model providers

Common scene, dimension, weather, and prop commands work with local rules. For requests outside the local parser's coverage, the service can use one of the following providers in order of precedence.

| Provider | Server-side settings |
| --- | --- |
| DeepSeek | `DEEPSEEK_API_KEY` and optional `DEEPSEEK_MODEL` (default `deepseek-flash`) |
| OpenAI | `OPENAI_API_KEY` and optional `OPENAI_MODEL` (default `gpt-4.1-mini`) |
| Ollama | `MINJU_OLLAMA_MODEL` selects an installed local model. The default is `qwen2.5:7b`. Set it to `off` to disable detection. |

Put settings in a local `.env` file at the repository root and restart the server. The file is ignored by Git. To use only the deterministic parser, leave the cloud keys unset and set `MINJU_OLLAMA_MODEL=off`. When cloud planning runs, it sends the current instruction and scene parameters to the selected provider. Meshes and textures are generated locally. Cloud failures return to local parsing, and tests use mocked responses.

The model selects from supported scenes and edits validated parameters. The local generator builds the geometry. [DeepSeek setup and request details](docs/deepseek.md)

## Technology stack

Versions below come from [package-lock.json](package-lock.json). The minimum Node.js version is declared in [package.json](package.json).

| Component | Responsibility | Source |
| --- | --- | --- |
| React and React DOM 19.3.1, Lucide React 0.468.0 | Present the asset library, parameter panel, instructions, undo and export dialog. The editor blocks overlapping submissions and records history after a successful update. | [Editor](src/main.jsx) |
| Three.js 0.187.0 and WebGL 2 | GLTFLoader reads GLB files. OrbitControls handles camera rotation and zoom. The viewport manages lighting, weather and water reflections. | [Viewport](src/viewport.js) · [Reflections](src/river-reflection.js) |
| Node.js 22.12+ and Vite 8.4.2 | A local HTTP server exposes the API. It runs Vite middleware in development and serves the built frontend in production. | [Server](server.js) |
| JavaScript rules and optional model providers | Translate Chinese instructions into parameter changes and check scene and dimension limits. Cloud models can plan edits. Geometry is always built locally. | [Planner](src/planner.js) · [Parser](src/intent.js) · [Model responses](src/model-intent.js) |
| Sculta 3D 0.4.6, Rust and WebAssembly | Build geometry from scripts. Houses in the same street share a roof script. Matching door positions and window counts reuse the same body script. The scene applies a position, scale and orientation to each building. | [Scene](src/scene.js) · [Assembly](src/assemble.js) · [Surfaces](src/surfaces.js) |
| node:test and Playwright 1.66.0 | Node tests cover parsing, generation and file handling. Browser automation drives the workbench and records the output. | [Tests](tests/) · [Browser script](scripts/record-demo.mjs) |

## Local API

The editor and local clients can call the following endpoints. Both POST requests accept JSON. For consecutive edits, use the full `spec` from a successful result as the next request's `current` value.

| Endpoint | Request | Response and handling |
| --- | --- | --- |
| `GET /api/config` | No request body | Returns the active planner in `mode`. |
| `POST /api/intent` | `prompt` and the current scene in `current` | When `kind` is `update`, use the returned `spec`. For `clarify`, display `message` and retain the current scene. |
| `POST /api/build` | `spec`, optional `format` and `pieceKind` | Returns the model file as GLB by default. Pass `obj` for OBJ, or set `pieceKind` to build a single type of prop. Save the response as a file in the corresponding format. |

Pass the scene parameters returned by the planner to the build endpoint. To measure model generation separately from browser rendering, read the `build` duration in the `Server-Timing` response header.

## Verification

```sh
npm test
npm run build
```

Tests cover local intent parsing, follow-up edits, model-provider handling with mocks, scene generation, materials, export structure, and project serialization. To generate the six landscape presets and a fantasy market locally, run `node scripts/export-towns.mjs artifacts/towns`. It writes GLB and project files, a market clay GLB and OBJ, and generation-time metrics that exclude rendering, transport, and file I/O.

## Credits

- **Sculta** is the upstream geometry engine. The npm dependency `sculta-3d@0.4.6` declares GPL-3.0-or-later. Minju Studio is a separate application that uses it as a dependency. [Sculta source](https://github.com/wrong-nebula/sculta)
- **Poly Haven** supplied the plaster, wood, rock, and stone-floor textures under CC0. [Asset license](https://polyhaven.com/license)
- **Ma Shan Zheng** is the source of the Yellow Crane Tower plaque glyph outlines. Copyright 2018 The Ma Shan Zheng Project Authors, SIL Open Font License 1.1. [Included license](src/plaque-OFL.txt)
- Additional visual and implementation references are documented separately. [Scene and material references](docs/town-references.md)
