import { normalizeSpec } from './intent.js';

export const MAX_PROJECT_BYTES = 32 * 1024;
const format = 'minju-project';
const version = 1;

function validateProject(spec, appearance) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    throw new TypeError('项目文件缺少建筑参数。');
  }
  if (appearance !== 'material' && appearance !== 'white') {
    throw new TypeError('项目文件的模型外观无效。');
  }
  return { spec: normalizeSpec(spec), appearance };
}

export function serializeProject(spec, appearance) {
  return `${JSON.stringify({ format, version, ...validateProject(spec, appearance) }, null, 2)}\n`;
}

export function parseProject(text) {
  let project;
  try {
    project = JSON.parse(text);
  } catch {
    throw new TypeError('项目文件无法读取，请选择 .minju.json 文件。');
  }
  if (project?.format !== format) {
    throw new TypeError('请选择「一句话建民居」的项目文件。');
  }
  if (project.version !== version) {
    throw new RangeError('当前工作台无法打开这个版本的项目文件。');
  }
  return validateProject(project.spec, project.appearance);
}
