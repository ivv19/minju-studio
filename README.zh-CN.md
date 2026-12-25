# 一句话建民居

[English](README.md) · 简体中文

一句话建民居是一个本地运行的中国传统建筑三维编辑器，可将中文指令转换成参数化的三维几何。

## 本地运行

需要 **Node.js 22.12 或更新版本**、npm 和支持 WebGL 2 的浏览器。需要继续编辑导出的模型时，可另装 Blender。

```sh
npm ci
npm run dev
```

打开[本地工作台](http://127.0.0.1:5173/)。界面和可用指令使用简体中文。Windows 下如遇 PowerShell 脚本策略拦截，可把 `npm` 换成 `npm.cmd`。服务监听 `127.0.0.1`，可通过环境变量 `PORT` 修改端口。

正式构建时先运行 `npm run build`，再运行 `npm start`。编辑器通过本地接口解析指令和生成场景。完整功能需要 Node 后端和构建产物一起运行。

## 可选模型

常用的场景、尺寸、天气和摆件指令由本地规则处理。遇到本地规则无法解析的描述时，服务会按下表顺序选用已配置的模型。

| 服务 | 服务端设置 |
| --- | --- |
| DeepSeek | 设置 `DEEPSEEK_API_KEY`。可选 `DEEPSEEK_MODEL`，默认 `deepseek-flash`。 |
| OpenAI | 设置 `OPENAI_API_KEY`。可选 `OPENAI_MODEL`，默认 `gpt-4.1-mini`。 |
| 本机 Ollama | 用 `MINJU_OLLAMA_MODEL` 选择已安装的模型，默认 `qwen2.5:7b`。设为 `off` 可关闭检测。 |

将设置写入仓库根目录的本地 `.env` 文件，重启服务。Git 会忽略该文件。若只想用本地规则，保持云端密钥未设置，并设 `MINJU_OLLAMA_MODEL=off`。启用云端规划后，服务会把当前指令和场景参数发给选中的服务商。网格与贴图在本机生成。云端调用失败后回退到本地解析，测试使用模拟响应。

模型负责从现有场景里选方案并提出参数修改。生成器负责校验参数和构建几何。[DeepSeek 配置和请求说明](docs/deepseek.md)

## 技术栈与验证

| 层 | 实现 |
| --- | --- |
| 编辑与预览 | React、Vite 和 Three.js。浏览器读取 GLB，并负责相机和实时预览效果。 |
| 本地接口与规划 | Node.js HTTP 服务器。`src/` 内包含本地解析、意图校验、可选模型接入和场景预设。 |
| 几何与导出 | 通过 `sculta-3d@0.4.6` 调用 Sculta 的 Rust/Wasm 引擎。项目提供建筑和地形生成规则、UV、材质及导出逻辑。 |

```sh
npm test
npm run build
```

测试覆盖本地指令、连续编辑、模型响应处理、场景生成、材质、导出结构和项目文件读写。运行 `node scripts/export-towns.mjs artifacts/towns` 可本地生成六套山水场景和一套山海经市集。产物包含 GLB、项目文件、市集白模、OBJ 和本机生成计时。计时不含渲染、传输和文件读写。

## 来源和许可

- **Sculta** 是上游建模引擎。npm 依赖 `sculta-3d@0.4.6` 声明 GPL-3.0-or-later。工作台作为独立应用通过依赖调用该引擎。[Sculta 源码](https://github.com/wrong-nebula/sculta)
- **Poly Haven** 的灰泥、木材、岩石和石板地面贴图采用 CC0。[资产许可](https://polyhaven.com/license)
- **Ma Shan Zheng** 提供黄鹤楼匾额的字形源。版权归 The Ma Shan Zheng Project Authors 所有（2018），采用 SIL Open Font License 1.1。[随附许可](src/plaque-OFL.txt)
- 构图、建筑和技术参考另有记录。[场景与素材来源](docs/town-references.md)
