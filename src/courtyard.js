import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createGarden } from './garden.js';

function mountainBackdrop(image) {
  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      landscape: { value: image },
      aspect: { value: 1 },
      wet: { value: 0 },
      night: { value: 0 },
      loess: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 1., 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D landscape;
      uniform float wet;
      uniform float night;
      uniform float loess;
      uniform float aspect;
      varying vec2 vUv;
      void main() {
        vec2 sampleUv = (vUv - 0.5) * vec2(min(1., aspect / 1.78), min(1., 1.78 / aspect)) + 0.5;
        vec3 sky = texture2D(landscape, sampleUv).rgb;
        vec3 mist = vec3(.82, .85, .83);
        vec3 grey = vec3(dot(sky, vec3(.24, .66, .1)));
        sky = mix(sky, grey * vec3(1.18, .94, .70), loess * .75);
        sky = mix(sky, mix(grey, sky, .28) * vec3(.48, .62, .77), wet);
        sky = mix(sky, mist, .09 + .20 * smoothstep(.9, 1., vUv.y));
        vec3 twilight = mix(vec3(.164, .281, .423), vec3(.012, .038, .079), smoothstep(.28, 1., vUv.y));
        sky = mix(sky, pow(sky, vec3(1.35)) * twilight + vec3(.002, .009, .025), night);
        gl_FragColor = vec4(sky, 1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -10;
  return backdrop;
}

function createPaving(maps, footprint, night) {
  const material = new THREE.MeshStandardMaterial({
    map: maps.diff, normalMap: maps.nor_gl, roughnessMap: maps.arm,
    transparent: true, depthWrite: false,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.footprint = footprint;
    shader.uniforms.night = night;
    shader.vertexShader = 'varying vec2 pavingUv;\n' + shader.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n pavingUv = uv - 0.5;');
    shader.fragmentShader = 'varying vec2 pavingUv;\nuniform vec2 footprint;\nuniform float night;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', /* glsl */ `
        vec2 local = abs(vMapUv - 0.5) / (footprint * 2.0);
        float edge = length(max(local - 1., 0.));
        float contact = .34 + .66 * smoothstep(.0, .24, edge);
        float depth = dot(pavingUv, vec2(-viewMatrix[0].z, viewMatrix[2].z));
        float haze = smoothstep(.042, .21, depth);
        float luminance = dot(outgoingLight, vec3(.24, .65, .11));
        outgoingLight = mix(outgoingLight, vec3(luminance), .50) * contact;
        outgoingLight = mix(outgoingLight, mix(vec3(.49, .53, .56), vec3(.017, .044, .085), night), haze * .56);
        diffuseColor.a *= (1. - haze) * (1. - smoothstep(.3, .48, length(pavingUv)));
        #include <opaque_fragment>
      `);
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.renderOrder = 1;
  return ground;
}

// A second, mirrored camera renders the building. A scan of the joints
// breaks up the reflection and limits pooling to the lower parts of the stone.
function createPuddles(maps, ground, rain) {
  const reflection = new Reflector(ground.geometry, {
    textureWidth: 1024, textureHeight: 1024, multisample: 0,
    shader: {
      uniforms: { ...Reflector.ReflectorShader.uniforms, normalMap: { value: null }, pavement: { value: null }, tiling: { value: 1 }, time: { value: 0 } },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec4 reflected;
        varying vec2 surface;
        void main() {
          surface = uv - .5;
          reflected = textureMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D normalMap;
        uniform sampler2D pavement;
        uniform sampler2D tDiffuse;
        uniform float tiling;
        uniform float time;
        varying vec4 reflected;
        varying vec2 surface;
        void main() {
          vec2 uv = surface * tiling + .5;
          vec2 slope = texture2D(normalMap, uv).rg - .5;
          float moisture = smoothstep(.46, .83, texture2D(pavement, uv).g);
          vec2 cell = surface * 114.;
          vec2 seed = fract(sin(floor(cell) * mat2(41.3,37.1,13.1,63.7)) * 134.7);
          vec2 ripple = fract(cell) - (.23 + .54 * seed);
          float phase = fract(seed.x * 37. + time * .86);
          float ring = (1. - smoothstep(.002,.025, abs(length(ripple) - phase * .225))) * (1. - phase);
          vec2 mirrorUv = reflected.xy / reflected.w + slope * .029 + ring * ripple * .105;
          vec3 mirror = texture2D(tDiffuse, mirrorUv).rgb;
          float opacity = (1. - smoothstep(.09, .21, length(surface))) * (.11 + .36 * moisture);
          gl_FragColor = vec4(mirror * vec3(.80,.90,.98) + ring * .20, opacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    },
  });
  reflection.rotation.x = -Math.PI / 2;
  reflection.material.uniforms.normalMap.value = maps.nor_gl;
  reflection.material.uniforms.pavement.value = maps.arm;
  reflection.material.transparent = true;
  reflection.material.depthWrite = false;
  reflection.renderOrder = 2;
  const reflect = reflection.onBeforeRender;
  const world = new THREE.Matrix4();
  const projection = new THREE.Matrix4();
  reflection.onBeforeRender = function (...args) {
    // Only the ripples and rain move. Reuse the mirrored scene between camera changes.
    const camera = args[2];
    if (!this.forceUpdate && world.equals(camera.matrixWorld) && projection.equals(camera.projectionMatrix)) return;
    world.copy(camera.matrixWorld);
    projection.copy(camera.projectionMatrix);
    ground.visible = false;
    rain.visible = false;
    try {
      reflect.apply(this, args);
    } finally {
      ground.visible = true;
      rain.visible = true;
    }
  };
  return reflection;
}

function createRain(time, night) {
  const vertices = [];
  const phase = [];
  const ends = [];
  // Deterministic distribution lets a still shot retain the same rain density at any size.
  let seed = 513;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 3100; i++) {
    const x = (random() - .5) * 2.4;
    const z = (random() - .5) * 2.4;
    const y = random() * 1.75;
    const length = .007 + random() * .022;
    vertices.push(x, y, z, x, y, z);
    ends.push(0, length);
    const speed = .73 + .45 * random();
    phase.push(speed, speed);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('speed', new THREE.Float32BufferAttribute(phase, 1));
  geometry.setAttribute('tail', new THREE.Float32BufferAttribute(ends, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time, night },
    vertexShader: /* glsl */ `
      attribute float speed;
      attribute float tail;
      uniform float time;
      uniform float night;
      varying float opacity;
      void main() {
        float height = mod(position.y - speed * time, 1.75) + tail;
        vec3 p = vec3(position.x + (height - .85) * .18, height, position.z);
        opacity = (.15 + .13 * fract(speed * 37.)) * smoothstep(0., .07, height) * (tail > 0. ? .05 : 1.);
        opacity *= mix(1., .18, night);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float opacity;
      void main() {
        gl_FragColor = vec4(.89, .95, 1., opacity);
        #include <colorspace_fragment>
      }
    `,
  });
  const rain = new THREE.LineSegments(geometry, material);
  rain.renderOrder = 3;
  return rain;
}

export function createCourtyard(renderer, scene, redraw) {
  const textureLoader = new THREE.TextureLoader();
  const sky = textureLoader.load('/stage/mountain.png', () => {
    reflection.forceUpdate = true;
    redraw();
  });
  sky.colorSpace = THREE.SRGBColorSpace;
  const backdrop = mountainBackdrop(sky);
  const maps = {};
  for (const name of ['diff', 'arm', 'nor_gl']) {
    const texture = textureLoader.load('/stage/monastery_stone_floor_' + name + '.jpg', redraw);
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.center.set(.5, .5);
    if (name === 'diff') texture.colorSpace = THREE.SRGBColorSpace;
    maps[name] = texture;
  }
  const footprint = { value: new THREE.Vector2() };
  const ground = createPaving(maps, footprint, backdrop.material.uniforms.night);
  const time = { value: 0 };
  const rain = createRain(time, backdrop.material.uniforms.night);
  const reflection = createPuddles(maps, ground, rain);
  reflection.material.uniforms.time = time;
  const lighting = new THREE.PMREMGenerator(renderer);
  const studio = new RoomEnvironment();
  const reflections = lighting.fromScene(studio, 0.04);
  studio.dispose();
  lighting.dispose();
  const group = new THREE.Group();
  group.add(backdrop, ground, reflection, rain);
  group.visible = false;
  scene.add(group);
  let garden;
  let timer;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function animate() {
    if (!group.visible || !rain.visible || reducedMotion.matches || document.hidden) return;
    reflection.material.uniforms.time.value = performance.now() / 1000;
    redraw();
  }

  function removeGarden() {
    if (!garden) return;
    group.remove(garden);
    garden.traverse(child => {
      child.geometry?.dispose();
      child.material?.dispose();
    });
    garden = null;
  }

  function update(spec, bounds, visible) {
    group.visible = visible;
    ground.visible = !spec.town;
    scene.environment = visible ? reflections.texture : null;
    clearInterval(timer);
    removeGarden();
    if (!visible) return;
    const wet = spec.weather === 'rain';
    const night = spec.time === 'night';
    const size = bounds.getSize(new THREE.Vector3());
    const span = Math.max(size.x, size.y, size.z);
    const tiling = spec.alley ? span * 2.7 : spec.region === 'yellow-crane' ? 49 : 20;
    for (const texture of Object.values(maps)) texture.repeat.setScalar(tiling);
    const scale = span * 8;
    ground.position.set(0, spec.alley ? -.012 : bounds.min.y - span * .002, 0);
    ground.scale.setScalar(scale);
    const loess = spec.region === 'yaodong';
    ground.material.color.setHex(loess ? (wet ? 0x845832 : 0xdf9f56) : wet ? 0x46627f : 0x91a0ad);
    ground.material.roughness = wet ? (night ? .61 : .31) : .97;
    ground.material.normalScale.setScalar(loess ? .19 : wet ? 0.44 : 0.70);
    footprint.value.set(spec.width, spec.depth).multiplyScalar(tiling / (4 * scale));
    backdrop.material.uniforms.wet.value = Number(wet);
    backdrop.material.uniforms.night.value = Number(night);
    backdrop.material.uniforms.loess.value = Number(loess);
    reflection.visible = wet && !spec.town;
    reflection.forceUpdate = true;
    reflection.scale.copy(ground.scale);
    reflection.position.copy(ground.position);
    if (spec.alley) reflection.position.y = .002;
    reflection.material.uniforms.tiling.value = tiling;
    rain.visible = wet;
    rain.position.copy(ground.position);
    rain.scale.setScalar(spec.town ? 58 : span);
    if (wet) timer = setInterval(animate, 1000 / 24);
    scene.environmentIntensity = night ? .12 : wet ? 0.62 : 0.37;
    if (!spec.town) {
      garden = createGarden(spec.alley ? { ...spec, width: size.x, depth: size.z } : spec, bounds);
      group.add(garden);
    }
  }

  function dispose() {
    clearInterval(timer);
    rain.geometry.dispose();
    rain.material.dispose();
    removeGarden();
    for (const texture of Object.values(maps)) texture.dispose();
    reflection.dispose();
    reflections.dispose();
    ground.geometry.dispose();
    ground.material.dispose();
    sky.dispose();
    backdrop.material.dispose();
    backdrop.geometry.dispose();
    scene.remove(group);
  }

  return { update, dispose, resize(aspect) { backdrop.material.uniforms.aspect.value = aspect; } };
}
