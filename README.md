# Minju Studio

**English** · [简体中文](README.zh-CN.md)

Minju Studio is a local 3D editor for Chinese vernacular architecture. Describe a house, an alley or a street market in Chinese, then refine it one instruction at a time. For example, you can add a house to each side of an alley while keeping the same frontage, weather and time of day.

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

## Edit an alley in four steps

Enter the Chinese instructions below one at a time in **创作指令**. Wait for each edit to finish before submitting the next. The local parser handles all four steps without a model provider.

| Instruction | Expected result |
| --- | --- |
| 下雨的夜晚，建一条闽南小巷，巷宽两米半，每侧四栋，每户面宽 6 米 | A southern Fujian alley on a rainy night. Four houses on each side, a 2.5 m passage and a 6 m frontage for each house. |
| 再加宽半米，两边各加一户 | The passage widens to 3 m. Each side now has five houses, still 6 m wide. |
| 换成徽州，翻新外墙 | Switch to Huizhou architecture with newly finished walls. Keep the alley width, house count and rainy night. |
| 回到单栋 | Return to a single Huizhou house with a 6 m frontage. |

The editor tracks two widths. In the scene description, `width` controls the frontage of each house and `alley.width` controls the clear distance between the rows. To change both, try `巷道净宽改成 3.2 米，每栋宽 8 米`. Use **撤销上次修改** to undo the last edit. The [instruction tests](tests/intent.test.js) include more examples of relative edits, doors, windows and scene changes.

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

## Optional model providers

Common scene, dimension, weather, and prop commands work with local rules. For requests outside the local parser's coverage, the service can use one of the following providers in order of precedence.

| Provider | Server-side settings |
| --- | --- |
| DeepSeek | `DEEPSEEK_API_KEY` and optional `DEEPSEEK_MODEL` (default `deepseek-flash`) |
| OpenAI | `OPENAI_API_KEY` and optional `OPENAI_MODEL` (default `gpt-4.1-mini`) |
| Ollama | `MINJU_OLLAMA_MODEL` selects an installed local model. The default is `qwen2.5:7b`. Set it to `off` to disable detection. |

Put settings in a local `.env` file at the repository root and restart the server. The file is ignored by Git. To use only the deterministic parser, leave the cloud keys unset and set `MINJU_OLLAMA_MODEL=off`. When cloud planning runs, it sends the current instruction and scene parameters to the selected provider. Meshes and textures are generated locally. Cloud failures return to local parsing, and tests use mocked responses.

The model selects from supported scenes and edits validated parameters. The local generator builds the geometry. [DeepSeek setup and request details](docs/deepseek.md)

## Architecture and verification

Follow a request from the [editor](src/main.jsx) to the [local server](server.js), then through the [planner](src/planner.js) and [parameter validation](src/intent.js) before geometry is generated. For the arrangement of buildings along a street, start in [lane.js](src/lane.js). For camera behavior and the Three.js preview, see [viewport.js](src/viewport.js).

| Layer | Implementation |
| --- | --- |
| Editing and preview | React, Vite, and Three.js. The browser loads GLB files and handles camera controls and preview effects. |
| Local API and planning | Node.js HTTP server. The parser, intent validation, optional provider adapters, and preset definitions are in `src/`. |
| Geometry and export | Sculta's Rust/Wasm engine through `sculta-3d@0.4.6`, with project-specific rules for buildings, landscapes, UVs, materials, and export. |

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
