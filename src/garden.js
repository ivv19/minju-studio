import * as THREE from 'three';

const tau = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const polar = (angle, radius, height) => new THREE.Vector3(Math.cos(angle) * radius, height, Math.sin(angle) * radius);

// Static scenery is batched by surface, including the individual leaf folds.
function batch() {
  const positions = [];
  const colors = [];
  const indices = [];

  function vertex(point, color, light = 1) {
    positions.push(point.x, point.y, point.z);
    colors.push(color.r * light, color.g * light, color.b * light);
    return positions.length / 3 - 1;
  }

  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d);
  }

  function mesh(name, options) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, ...options });
    const result = new THREE.Mesh(geometry, material);
    result.name = name;
    result.castShadow = true;
    result.receiveShadow = true;
    return result;
  }

  return { vertex, quad, indices, mesh };
}

function stem(batch, start, end, radius, taper, color, sides = 5) {
  const axis = end.clone().sub(start).normalize();
  const normal = new THREE.Vector3(1, 0, 0).cross(axis).normalize();
  const tangent = axis.clone().cross(normal);
  let base;
  for (let i = 0; i < sides; i++) {
    const angle = tau * i / sides;
    const offset = normal.clone().multiplyScalar(Math.cos(angle) * radius).addScaledVector(tangent, Math.sin(angle) * radius);
    const index = batch.vertex(start.clone().add(offset), color, 0.84);
    if (i === 0) base = index;
    batch.vertex(end.clone().addScaledVector(offset, taper), color);
    if (i) batch.quad(index - 2, index, index + 1, index - 1);
  }
  batch.quad(base + 2 * (sides - 1), base, base + 1, base + 2 * sides - 1);
}

function blade(batch, base, angle, length, lift, drop, width, tilt, color, simple = false) {
  const across = polar(angle + Math.PI / 2, width, tilt * width);
  const start = batch.vertex(base, color, 0.51);
  if (simple) {
    const center = base.clone().add(polar(angle, length * 0.48, lift * 0.48 - drop * 0.23));
    const left = batch.vertex(center.clone().sub(across), color, 0.82);
    const tip = batch.vertex(base.clone().add(polar(angle, length, lift - drop)), color, 1.15);
    const right = batch.vertex(center.add(across), color);
    batch.quad(start, left, tip, right);
    return;
  }
  for (const t of [0.31, 0.67]) {
    const center = base.clone().add(polar(angle, length * t, lift * t - drop * t * t));
    const spread = t < 0.5 ? 1 : 0.75;
    const left = batch.vertex(center.clone().addScaledVector(across, -spread), color, 0.62 + t * 0.5);
    batch.vertex(center.clone().addScaledVector(up, width * 0.33), color, 1.16);
    batch.vertex(center.clone().addScaledVector(across, spread), color, 0.78 + t * 0.54);
    if (t < 0.5) {
      batch.indices.push(start, left, left + 1, start, left + 1, left + 2);
    } else {
      batch.quad(left - 3, left, left + 1, left - 2);
      batch.quad(left - 2, left + 1, left + 2, left - 1);
    }
  }
  const tip = batch.vertex(base.clone().add(polar(angle, length, lift - drop)), color, 1.15);
  batch.indices.push(tip - 3, tip, tip - 2, tip - 2, tip, tip - 1);
}

function bamboo(poles, leaves, root, height, scale, random, green) {
  const direction = random() * tau;
  const sway = height * (0.035 + random() * 0.175);
  const radius = scale * (0.018 + random() * 0.018);
  const segments = Math.ceil(height / (scale * 0.38));
  const bark = new THREE.Color(0x485433).lerp(new THREE.Color(0x9d9d56), random() * 0.75);
  const node = bark.clone().multiplyScalar(1.6);
  let previous = root;
  for (let segment = 1; segment <= segments; segment++) {
    const t = segment / segments;
    const joint = root.clone().add(polar(direction, sway * t * t, height * t));
    const thickness = radius * (1.06 - t ** 3 * 0.94);
    stem(poles, previous, joint, thickness, 0.91, bark, 7);
    stem(poles, joint.clone().addScaledVector(up, -0.013 * scale), joint, thickness * 1.12, 1.08, node, 7);
    previous = joint;
    if (t < 0.35 || random() < 0.18) continue;

    const angle = direction + segment * 2.87 + random() * 0.66;
    const length = scale * (0.38 + random() * 0.69) * (1.32 - 0.64 * t);
    const elbow = joint.clone().add(polar(angle, length * 0.43, length * 0.36));
    stem(poles, joint, elbow, 0.009 * scale, 0.67, bark);
    for (let spray = -1; spray <= 1; spray++) {
      const branchAngle = angle + spray * (0.48 + random() * 0.51);
      const end = elbow.clone().add(polar(branchAngle, length * (0.49 + random() * 0.31), length * (0.32 - random() * 0.5)));
      stem(poles, elbow, end, 0.0045 * scale, 0.28, bark);
      const leafColor = green(0.16 + t * 0.32 + random() * 0.37);
      for (let i = 0; i < 9; i++) {
        const stemBase = elbow.clone().lerp(end, 0.11 + i * 0.11);
        const azimuth = branchAngle + (i % 2 ? -1 : 1) * (random() * 1.1 + 0.24);
        const size = scale * (0.15 + random() * 0.18);
        blade(leaves, stemBase, azimuth, size, size * (0.56 - random() * 0.82),
          size * (0.18 + random() * 0.66), size * (0.064 + random() * 0.038), random() * 2.1 - 1.05, leafColor);
      }
    }
  }
}

function gardenRock(stones, source, root, size, random, wet) {
  const scale = new THREE.Vector3(size, size * (0.33 + random() * 0.63), size * (0.52 + random() * 0.46));
  const phase = tau * random();
  const stone = new THREE.Color(0x545651).lerp(new THREE.Color(0x998c79), random() * 0.7);
  const moss = new THREE.Color(0x58642f);
  for (let i = 0; i < source.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(source, i);
    const streak = Math.sin(v.x * 5 + v.y * 9 + phase) * Math.cos(v.z * 8);
    const pits = Math.sin(v.x * 18 + v.z * 23 + v.y * 13 + phase);
    const color = stone.clone().lerp(moss, THREE.MathUtils.smoothstep(v.y + streak * 0.38 + pits * 0.19, 0.38, 1.05));
    const light = THREE.MathUtils.clamp(0.49 + v.y * 0.47 + streak * 0.19 + pits * 0.25, 0.13, 1.25);
    v.multiplyScalar(1 + streak * 0.14 + pits * 0.075);
    v.x += v.y * 0.19;
    v.multiply(scale).applyAxisAngle(up, phase).add(root);
    const index = stones.vertex(v, color, wet ? light * 0.63 : light);
    if (i % 3 === 2) stones.indices.push(index - 2, index - 1, index);
  }
}

function mossBank(stones, center, width, depth, height, phase, wet) {
  const base = new THREE.Color(wet ? 0x242f2c : 0x423e32);
  const moss = new THREE.Color(wet ? 0x405034 : 0x535e37);
  const peak = stones.vertex(center.clone().addScaledVector(up, height), moss);
  const segments = 26;
  for (let ring = 1; ring <= 6; ring++) {
    const t = ring / 6;
    const start = peak + 1 + (ring - 1) * segments;
    for (let i = 0; i < segments; i++) {
      const angle = tau * i / segments;
      const radius = t * (1 + 0.09 * Math.sin(3 * angle + phase) + 0.055 * Math.sin(7 * angle));
      const irregularity = Math.sin(9 * angle + phase) * Math.cos(19 * radius);
      const elevation = height * (1 - t * t + 0.17 * irregularity - 0.19 * t);
      const point = center.clone().add(new THREE.Vector3(width * radius * Math.cos(angle), elevation, depth * radius * Math.sin(angle)));
      const patch = THREE.MathUtils.clamp(1.14 - 0.85 * t + 0.39 * irregularity, 0, 1);
      const index = stones.vertex(point, base.clone().lerp(moss, patch), 0.8 + irregularity * 0.25);
      const next = start + (i + 1) % segments;
      if (ring === 1) stones.indices.push(peak, next, index);
      else stones.quad(index - segments, next - segments, next, index);
    }
  }
}

function shrub(leaves, root, size, color, random) {
  // Irregular clumps of leaf sprays, with smaller sunlit shoots at the tips.
  for (let shoot = 0; shoot < 26; shoot++) {
    const angle = shoot * 2.4 + random() * 0.3;
    const radius = Math.sqrt(random()) * 0.78;
    const top = root.clone().add(polar(angle, radius * size, size * (1.05 - radius * radius) * (0.68 + random() * 0.45)));
    const shootColor = color.clone().multiplyScalar(0.52 + random() * 0.56);
    for (let leaf = 0; leaf < 8; leaf++) {
      const dir = angle + 2.4 * leaf;
      const span = size * (0.11 + random() * 0.21);
      const origin = root.clone().lerp(top, 0.55 + 0.45 * leaf / 7);
      blade(leaves, origin, dir, span, span * (0.7 + random() * 0.7), span * 0.65, span * 0.15, random() - 0.5, shootColor, true);
    }
  }
}

export function createGarden(spec, bounds) {
  // Stable planting across weather, material and facade edits.
  let seed = 917941;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const wet = spec.weather === 'rain';
  const tower = spec.region === 'yellow-crane';
  const loess = spec.region === 'yaodong';
  const dimensions = bounds.getSize(new THREE.Vector3());
  const floor = bounds.min.y - 0.002 * Math.max(dimensions.x, dimensions.y, dimensions.z);
  const scale = tower ? 2.5 : THREE.MathUtils.clamp(dimensions.y / 5.5, 0.86, 1.25);
  const edge = spec.width * (tower ? 0.555 : 0.5) + (tower ? 0 : 0.19);
  const poles = batch();
  const leaves = batch();
  const stones = batch();
  const rock = new THREE.IcosahedronGeometry(1, 3);
  const pebble = new THREE.IcosahedronGeometry(1, 1);
  const shade = new THREE.Color(loess ? 0x594621 : wet ? 0x112e25 : 0x193c2a);
  const sun = new THREE.Color(loess ? 0xeab554 : wet ? 0x738751 : 0x9ca74d);
  const green = ratio => shade.clone().lerp(sun, ratio * ratio);

  for (const side of [-1, 1]) {
    const groveZ = (side < 0 ? -0.37 : 0.32) * spec.depth;
    const grove = new THREE.Vector3(side * (edge + 1.3 * scale), floor, groveZ);
    mossBank(stones, grove, 1.19 * scale, 1.62 * scale, scale * 0.265, side * 1.58, wet);
    const count = loess ? 0 : (side < 0 ? 8 : 5) - (tower ? 2 : 0);
    for (let i = 0; i < count; i++) {
      const base = new THREE.Vector3(side * (edge + (0.78 + random() * 0.94) * scale), floor, groveZ + (random() - 0.5) * 1.45 * scale);
      const height = scale * (side < 0 ? 3.4 + random() * 2.55 : 2.45 + random() * 1.75);
      bamboo(poles, leaves, base, height, scale, random, green);
    }

    // Two uneven pockets flank each wall. The tower's side stairs stay open.
    for (const fraction of [-0.385, 0.405]) {
      const root = new THREE.Vector3(side * (edge + 0.67 * scale), floor, spec.depth * fraction);
      const radius = scale * (side < 0 && fraction > 0 ? 0.56 : 0.42);
      mossBank(stones, root, radius * 1.24, radius * 2.32, radius * 0.31, fraction * 5.47, wet);
      gardenRock(stones, rock.attributes.position, root, radius, random, wet);
      for (let i = 0; i < 12; i++) {
        const point = root.clone().add(polar(random() * tau, radius * (0.5 + random() * 0.86), 0));
        gardenRock(stones, pebble.attributes.position, point, radius * (0.08 + random() * 0.38), random, wet);
      }
      for (let i = 0; i < 23; i++) {
        const tuft = root.clone().add(polar(random() * tau, radius * (0.82 + random() * 1.24), 0));
        if (Math.abs(tuft.x) < edge + 0.04) continue;
        const height = scale * (0.08 + random() * 0.42);
        const color = green(0.13 + random() * 0.73);
        for (let j = 0; j < 17; j++) {
          const angle = random() * tau;
          const base = tuft.clone().add(polar(angle, random() * 0.06 * scale, -0.004));
          const length = height * (0.29 + random() * 0.69);
          blade(leaves, base, angle, length, height * (1.01 + random() * 0.42), length * 0.89, 0.022 * scale, random() * 1.2 - 0.6, color);
        }
      }
      const ochre = new THREE.Color(wet ? 0x795026 : 0xb07735);
      for (let i = 0; i < 20; i++) {
        const base = root.clone().add(polar(random() * tau, radius * (1.25 + random() * 2.26), 0.004 * scale));
        if (Math.abs(base.x) < edge || (tower && Math.abs(base.z) < spec.depth * 0.23)) continue;
        blade(leaves, base, random() * tau, (0.09 + random() * 0.14) * scale, 0.04 * scale, 0.04 * scale, 0.014 * scale, 0.23, ochre);
      }
    }
  }
  // Broken planted banks sit beyond the side and rear approaches to the courtyard.
  const bankScale = tower ? 5.25 : scale;
  for (const side of [-1, 1]) {
    const rear = -spec.depth * (tower ? 0.71 : 0.61);
    const centers = [
      [edge + 1.23 * scale, rear - 0.28 * bankScale, 1.55],
      [edge + 2.6 * bankScale, rear * 0.68, 1.37],
      [edge + 3.92 * bankScale, rear * 0.36, 1.59],
      [edge + 2.28 * scale, spec.depth * 0.36, 0.62],
    ];
    for (const [idx, [x, z, size]] of centers.entries()) {
      const base = new THREE.Vector3(side * x, floor, z);
      const r = size * bankScale;
      mossBank(stones, base, r * 1.44, r * 1.39, r * 0.39, x + z, wet);
      for (let i = 0; i < 6; i++) {
        const tuft = base.clone().add(polar(i * 2.4, r * (0.32 + random() * 0.64), r * 0.20));
        const shade = idx === 2 && i === 4 ? new THREE.Color(wet ? 0x755235 : 0x986136) : green(0.19 + random() * 0.47);
        gardenRock(stones, rock.attributes.position, tuft, r * (0.27 + random() * 0.26), random, wet);
        shrub(leaves, tuft, r * (0.32 + random() * 0.31), shade, random);
      }
      for (let i = 0; i < 32; i++) {
        const clump = base.clone().add(polar(tau * i / 32, r * (0.98 + random() * 0.48), 0));
        const color = green(0.15 + random() * 0.59);
        for (let j = 0; j < 6; j++) {
          const span = r * (0.06 + random() * 0.16);
          blade(leaves, clump, random() * tau, span, span * 1.85, span * 0.85, span * 0.089, random() - 0.5, color, true);
        }
      }
    }
  }
  rock.dispose();
  pebble.dispose();
  const group = new THREE.Group();
  group.name = loess ? 'Dry banks' : 'Bamboo garden';
  if (!loess) group.add(poles.mesh('Culms and twigs', { roughness: wet ? 0.44 : 0.85 }));
  group.add(
    leaves.mesh('Foliage', { roughness: wet ? 0.39 : 0.73, side: THREE.DoubleSide }),
    stones.mesh('Rocks', { color: loess ? 0xffb465 : 0xffffff, roughness: wet ? 0.84 : 0.96, envMapIntensity: 0.38 }),
  );
  return group;
}
