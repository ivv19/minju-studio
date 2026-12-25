const glbMagic = 0x46546c67;
const jsonChunkType = 0x4e4f534a;
const headerLength = 12;
const chunkHeaderLength = 8;
const littleEndian = true;

function binaryView(bytes) {
  if (ArrayBuffer.isView(bytes)) {
    return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  if (bytes instanceof ArrayBuffer) return new Uint8Array(bytes);
  throw new TypeError('Expected GLB data in an ArrayBuffer or a typed array.');
}

export function readGlb(bytes) {
  const firstPayload = headerLength + chunkHeaderLength;
  if (bytes.length < firstPayload || bytes.length % 4 !== 0) throw new RangeError('Invalid GLB length.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, littleEndian) !== glbMagic || view.getUint32(4, littleEndian) !== 2) {
    throw new TypeError('Expected a version 2 GLB file.');
  }
  if (view.getUint32(8, littleEndian) !== bytes.length) throw new RangeError('Invalid GLB length.');
  if (view.getUint32(16, littleEndian) !== jsonChunkType) throw new TypeError('Missing GLB JSON chunk.');

  const jsonEnd = firstPayload + view.getUint32(12, littleEndian);
  for (let offset = headerLength; offset < bytes.length;) {
    if (offset + chunkHeaderLength > bytes.length) throw new RangeError('Truncated GLB chunk header.');
    const chunkLength = view.getUint32(offset, littleEndian);
    offset += chunkHeaderLength + chunkLength;
    if (chunkLength % 4 !== 0 || offset > bytes.length) throw new RangeError('Invalid GLB chunk length.');
  }

  const document = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(firstPayload, jsonEnd)));
  if (!document?.asset || typeof document.asset !== 'object') throw new TypeError('Invalid glTF asset.');
  return { document, trailingChunks: bytes.subarray(jsonEnd) };
}

function collectExtensions(value, names = new Set()) {
  if (!value || typeof value !== 'object') return names;
  if (value.extensions) {
    for (const extension of Object.keys(value.extensions)) names.add(extension);
  }
  for (const [key, child] of Object.entries(value)) {
    if (key !== 'extras') collectExtensions(child, names);
  }
  return names;
}

function neutralMaterial({ name, extras, doubleSided } = {}) {
  return {
    name,
    extras,
    doubleSided,
    pbrMetallicRoughness: { baseColorFactor: [0.82, 0.82, 0.82, 1], metallicFactor: 0, roughnessFactor: 0.9 },
  };
}

function removeVertexColors(attributes) {
  for (const name of Object.keys(attributes ?? {})) {
    if (/^COLOR_\d+$/.test(name)) delete attributes[name];
  }
}

export function createWhiteModel(glbBytes) {
  const { document, trailingChunks } = readGlb(binaryView(glbBytes));
  const originalMaterials = document.materials ?? [];
  const removedExtensions = collectExtensions(originalMaterials);
  const materials = originalMaterials.map(material => neutralMaterial(material));
  let defaultMaterial;

  for (const mesh of document.meshes ?? []) {
    for (const primitive of mesh.primitives) {
      if (primitive.material === undefined) {
        if (defaultMaterial === undefined) {
          defaultMaterial = materials.length;
          materials.push(neutralMaterial({ name: 'White clay' }));
        }
        primitive.material = defaultMaterial;
      }
      removeVertexColors(primitive.attributes);
      for (const target of primitive.targets ?? []) removeVertexColors(target);
      removeVertexColors(primitive.extensions?.KHR_draco_mesh_compression?.attributes);
    }
  }
  if (materials.length) document.materials = materials;

  if (removedExtensions.size) {
    const retainedExtensions = collectExtensions(document);
    for (const key of ['extensionsUsed', 'extensionsRequired']) {
      if (!document[key]) continue;
      document[key] = document[key].filter(name => !removedExtensions.has(name) || retainedExtensions.has(name));
      if (!document[key].length) delete document[key];
    }
  }

  // The studio's packed maps sit after geometry. Strip only this known suffix.
  const firstImage = document.images?.[0]?.bufferView;
  if (document.asset.generator?.endsWith(' + Minju PBR') && Number.isInteger(firstImage)) {
    const length = document.bufferViews[firstImage].byteOffset;
    document.bufferViews.length = firstImage;
    document.buffers[0].byteLength = length;
    delete document.images;
    delete document.textures;
    delete document.samplers;
    const geometry = trailingChunks.slice(0, 8 + length);
    new DataView(geometry.buffer).setUint32(0, length, true);
    return packGlb(document, geometry);
  }
  return packGlb(document, trailingChunks);
}

export function packGlb(document, trailingChunks) {
  // GLB JSON is space-padded to four bytes. Later chunks keep their headers and payloads.
  const json = new TextEncoder().encode(JSON.stringify(document));
  const paddedLength = Math.ceil(json.length / 4) * 4;
  const jsonStart = headerLength + chunkHeaderLength;
  const jsonEnd = jsonStart + paddedLength;
  const result = new Uint8Array(jsonEnd + trailingChunks.length);
  const view = new DataView(result.buffer);
  view.setUint32(0, glbMagic, littleEndian);
  view.setUint32(4, 2, littleEndian);
  view.setUint32(8, result.length, littleEndian);
  view.setUint32(12, paddedLength, littleEndian);
  view.setUint32(16, jsonChunkType, littleEndian);
  result.set(json, jsonStart);
  result.fill(0x20, jsonStart + json.length, jsonEnd);
  result.set(trailingChunks, jsonEnd);
  return result;
}

export function createPortableObj(objBytes) {
  const obj = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(objBytes);
  const spatialRecords = /^([ \t]*v(?:n)?[ \t]+)(\S+)([ \t]+)(\S+)([ \t]+)(\S+)/gm;

  // Match the Y-up basis used by GLB and Blender's default OBJ importer.
  const rotated = obj.replace(spatialRecords, (_, prefix, x, beforeY, y, beforeZ, z) => {
    const negativeY = y.startsWith('-') ? y.slice(1) : `-${y.replace(/^\+/, '')}`;
    return `${prefix}${x}${beforeY}${z}${beforeZ}${negativeY}`;
  });
  return new TextEncoder().encode(rotated);
}
