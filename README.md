# Minju Studio

English · [简体中文](README.zh-CN.md)

Minju Studio is a local 3D editor for Chinese vernacular architecture. It translates Chinese instructions into parameterized geometry.

## Run locally

You need Node.js **22.12 or later**, npm, and a browser with WebGL 2. Blender is optional and is used to edit exported models.

```sh
npm ci
npm run dev
```

Open [the editor on localhost](http://127.0.0.1:5173/). The interface and supported instructions are in Simplified Chinese. On Windows, use `npm.cmd` in place of `npm` if PowerShell blocks the npm script shim. The Node server listens on `127.0.0.1`. You can change the port with the `PORT` environment variable.

For a built frontend served by the same Node backend, run `npm run build` followed by `npm start`. Scene generation and instruction parsing use local API endpoints, so serving `dist/` on its own does not provide the full editor.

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
