import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createCourtyard } from './courtyard.js';
import { furnishings } from './layout.js';
import { townPlan } from './town-layout.js';
import { attachRiver } from './river-reflection.js';

const viewDirections = {
  town: new THREE.Vector3(0,.47,1).normalize(),
  iso: new THREE.Vector3(-0.46, 0.29, 1).normalize(),
  front: new THREE.Vector3(0, 0, 1),
  top: new THREE.Vector3(0, 1, 0.00001).normalize(),
  detail: new THREE.Vector3(-.25, .115, 1).normalize(),
  lens: new THREE.Vector3(-.46, -.09, 1).normalize(),
};

const studioColor = 0xf0eee5;

function createGrid(geometry) {
  const material = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(0x8d8067) }, spacing: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 worldXZ;
      varying vec2 gridUV;
      void main() {
        gridUV = uv;
        worldXZ = (modelMatrix * vec4(position, 1.0)).xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float spacing;
      varying vec2 worldXZ;
      varying vec2 gridUV;
      void main() {
        vec2 gridPosition = worldXZ / spacing;
        vec2 lineDistance = abs(fract(gridPosition - 0.5) - 0.5);
        vec2 pixels = lineDistance / max(fwidth(gridPosition), vec2(0.00001));
        float lineAlpha = 1.0 - min(min(pixels.x, pixels.y), 1.0);
        float fade = 1.0 - smoothstep(0.06, 0.48, length(gridUV - 0.5));
        gl_FragColor = vec4(color, lineAlpha * fade * 0.17);
        #include <colorspace_fragment>
      }
    `,
  });

  return new THREE.Mesh(geometry, material);
}

function disposeGltf(gltf) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  for (const scene of gltf.scenes) {
    scene.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      const assignedMaterials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of assignedMaterials) {
        if (!material) continue;
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value?.isTexture) textures.add(value);
        }
      }
    });
  }

  const images = new Set();
  for (const texture of textures) {
    const bitmap = texture.source.data;
    if (typeof bitmap?.close === 'function') images.add(bitmap);
    texture.dispose();
  }
  for (const bitmap of images) bitmap.close();
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
}

export function createViewport(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;cursor:grab';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '\u5efa\u7b51\u4e09\u7ef4\u9884\u89c8');
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(studioColor);
  const orthographic = new THREE.OrthographicCamera(-6, 6, 6, -6, 0.02, 150);
  const lens = new THREE.PerspectiveCamera(43, 1, .04, 300);
  let camera = orthographic;
  camera.position.set(8, 5, 10);

  const controls = new OrbitControls(camera, canvas);
  controls.minZoom = 0.45;
  controls.maxZoom = 5;
  controls.maxPolarAngle = Math.PI * 0.5;
  controls.addEventListener('start', () => { canvas.style.cursor = 'grabbing'; });
  controls.addEventListener('end', () => { canvas.style.cursor = editor?.place ? 'crosshair' : 'grab'; });

  const loader = new GLTFLoader();
  const hemisphere = new THREE.HemisphereLight(0xfffdf8, 0xc7c4bd, 2.15);
  const key = new THREE.DirectionalLight(0xfffcf6, 2.55);
  const fill = new THREE.DirectionalLight(0xe5edff, 0.82);
  const rim = new THREE.DirectionalLight(0xffe7bf, 1.1);
  rim.position.set(2.6, 1.8, -4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.00018;
  key.shadow.radius = 2.7;
  key.shadow.autoUpdate = false;
  fill.position.set(5, 4, -5);
  scene.add(hemisphere, key, key.target, fill, rim);

  const groundGeometry = new THREE.PlaneGeometry(1, 1);
  groundGeometry.rotateX(-Math.PI / 2);
  const grid = createGrid(groundGeometry);
  const groundShadow = new THREE.Mesh(groundGeometry, new THREE.ShadowMaterial({
    color: 0x716456,
    opacity: 0.22,
    depthWrite: false,
  }));
  grid.visible = false;
  groundShadow.visible = false;
  groundShadow.receiveShadow = true;
  groundShadow.renderOrder = 1;
  scene.add(grid, groundShadow);

  const bounds = new THREE.Box3();
  const district = new THREE.Box3();
  let activeAsset;
  let currentSpec;
  let currentView = 'iso';
  let wireframe = false;
  let aspect = 1;
  let frameWidth = 5;
  let frameHeight = 4;
  let pendingModel = 0;
  let renderFrame = 0;
  let disposed = false;
  let editor;
  let press;
  const marker = new THREE.Box3Helper(new THREE.Box3(), 0xffb72e);
  marker.material.depthTest = false;
  marker.material.depthWrite = false;
  marker.material.transparent = true;
  marker.renderOrder = 5;
  marker.visible = false;
  scene.add(marker);
  function setPieceEditor(next) {
    editor = next;
    const prop = next && activeAsset?.scene.children.find(node => node.name.startsWith('prop_' + (next.index + 1) + '_'));
    marker.visible = !!prop;
    if (prop) marker.box.setFromObject(prop, true).expandByScalar(.045);
    canvas.style.cursor = editor?.place ? 'crosshair' : 'grab';
    scheduleRender();
  }
  function pointerStart(event) {
    press = editor && event.isPrimary && event.button === 0 ? new THREE.Vector2(event.clientX, event.clientY) : null;
  }
  function pointerEnd(event) {
    if (!editor || !press || !event.isPrimary || !activeAsset) return;
    const at = new THREE.Vector2(event.clientX, event.clientY);
    if (press.distanceTo(at) > 5) return;
    press = null;
    const rect = canvas.getBoundingClientRect();
    at.set(2 * (at.x - rect.left) / rect.width - 1, 1 - 2 * (at.y - rect.top) / rect.height);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(at, camera);
    const [hit] = ray.intersectObject(activeAsset.scene);
    if (editor.place && currentView === 'top') {
      if (hit && hit.point.y > .12) return editor.blocked();
      const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0)), new THREE.Vector3());
      if (p) editor.place(Math.round(p.x * 10) / 10, -Math.round(p.z * 10) / 10);
      return;
    }
    let root = hit?.object;
    while (root && root.parent !== activeAsset.scene) root = root.parent;
    const id = root?.name.match(/^prop_(\d+)_/);
    if (id) editor.select(+id[1] - 1);
  }
  canvas.addEventListener('pointerdown', pointerStart);
  canvas.addEventListener('pointerup', pointerEnd);
  const courtyard = createCourtyard(renderer, scene, scheduleRender);
  const lamps = new THREE.Group();
  scene.add(lamps);
  let night = false;
  let composer;
  let disposeRiver;
  const resolution = new THREE.Vector2();

  function draw() {
    if (!night || !renderer.extensions.has('EXT_color_buffer_float')) return renderer.render(scene, camera);
    renderer.getDrawingBufferSize(resolution);
    if (!composer) {
      const target = new THREE.WebGLRenderTarget(resolution.x, resolution.y, {
        type: THREE.HalfFloatType, samples: Math.min(renderer.capabilities.maxSamples, 2),
      });
      composer = new EffectComposer(renderer, target);
      composer.setPixelRatio(1);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new UnrealBloomPass(resolution, .245, .24, .64));
      composer.addPass(new OutputPass());
    }
    if (composer.readBuffer.width !== resolution.x || composer.readBuffer.height !== resolution.y) {
      composer.setSize(resolution.x, resolution.y);
    }
    composer.passes[0].camera = camera;
    composer.render();
  }

  function eveningLights(spec) {
    hemisphere.color.setHex(0x92abd4);
    hemisphere.groundColor.setHex(0x56698f);
    hemisphere.intensity = .88;
    key.color.setHex(0x90bbff);
    key.intensity = .60;
    fill.intensity = .18;
    rim.color.setHex(0x7eaaff);
    rim.intensity = .14;
    function lamp(x, y, z, intensity, range) {
      const light = new THREE.PointLight(0xffae59, intensity, range);
      light.position.set(x, y, z);
      lamps.add(light);
    }
    if (spec.alley) {
      for (let i = 0; i < spec.alley.count; i++) {
        const z = ((spec.alley.count - 1) / 2 - i) * (spec.width + 1.1);
        for (const side of [-1, 1]) lamp(side * (spec.alley.width / 2 + .38), 2.25, z, 4.8, 5.2);
      }
      for (const item of furnishings(spec).filter(p => p.kind === 'lantern').slice(0, 3)) {
        lamp(item.x, 1.66, -item.y, 4.5, 4.8);
      }
    } else if (spec.region === 'yellow-crane') {
      for (const [y, scale] of [[6, 1], [15, .86], [23.6, .755], [31.7, .665], [40.5, .58]]) {
        lamp(0, y, spec.depth * scale * .46, 62 * scale, 17 * scale);
        lamp(-spec.width * scale * .48, y, 0, 33 * scale, 14 * scale);
      }
    } else {
      const windows = [];
      activeAsset.scene.traverse(object => {
        if (object.isMesh && object.material.name === 'shadowed_recess') windows.push(object);
      });
      for (const window of windows) {
        const p = new THREE.Box3().setFromObject(window).getCenter(new THREE.Vector3());
        lamp(p.x, p.y, p.z + .66, 1.16, 2.63);
      }
    }
  }

  function scheduleRender() {
    if (renderFrame || disposed) return;

    renderFrame = requestAnimationFrame(() => {
      renderFrame = 0;
      draw();
    });
  }

  function updateProjection() {
    const height = Math.max(frameHeight, frameWidth / aspect);
    if (camera === lens) {
      camera.aspect = aspect;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height));
    } else {
      camera.left = -height * aspect;
      camera.right = height * aspect;
      camera.top = height;
      camera.bottom = -height;
    }
    camera.updateProjectionMatrix();
    scheduleRender();
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (disposed || width === 0 || height === 0) return;

    renderer.setSize(width, height, false);
    aspect = width / height;
    courtyard.resize(aspect);
    updateProjection();
  }

  function frameModel(direction) {
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    if (currentSpec?.town && currentView === 'town') {
      const plan = townPlan(currentSpec);
      const { angle, shore, width, legend } = plan;
      camera = lens;
      controls.object = camera;
      const reach = 85 + width*.6 + Math.max(0,shore-15);
      const aim = shore*.55 + width*.14;
      controls.target.set(0,legend ? 8.5 : 5,aim);
      camera.position.set(Math.sin(angle)*reach, reach*(legend ? .39 : .445), aim+Math.cos(angle)*reach);
      controls.minDistance=6;
      controls.maxDistance=370;
      controls.maxPolarAngle=Math.PI*.485;
      camera.far=700;
      camera.zoom=1;
      controls.update();
      frameWidth=.53;
      frameHeight=.347;
      updateProjection();
      return;
    }
    const tower = currentSpec?.region === 'yellow-crane';
    const laneDetail = currentSpec?.alley && currentView === 'detail';
    const perspective = currentView === 'lens' || laneDetail;
    camera = perspective ? lens : orthographic;
    controls.object = camera;
    if (perspective && currentSpec?.alley) {
      const { width, count } = currentSpec.alley;
      const entrance = count * (currentSpec.width + 1.1) / 2;
      if (laneDetail) {
        camera.position.set(.22, 1.46, -entrance + 4.55);
        controls.target.set(0, 1.65, -entrance - .55);
      } else {
        camera.position.set(-.19 * width, 2.35, entrance + 4.5 + Math.max(0, width - 3) * .55);
        controls.target.set(.05, 2.54, entrance - 6);
      }
      controls.minDistance = .65;
      controls.maxDistance = 2 * size.length();
      controls.maxPolarAngle = Math.PI / 2 + .17;
      camera.zoom = 1;
      camera.far = currentSpec.town ? 500 : size.length() * 5;
      controls.update();
      frameWidth = laneDetail ? .47 : .80;
      frameHeight = laneDetail ? .416 : .51;
      updateProjection();
      return;
    }
    if (currentSpec?.alley && currentView === 'iso') direction = new THREE.Vector3(-.31,.91,1).normalize();
    const distance = Math.max(size.length() * (perspective ? .99 : 1.65), 2);
    if (perspective) {
      center.y -= size.y * (tower ? .11 : .06);
      direction = new THREE.Vector3(-.44, tower ? -.214 : -.068, 1).normalize();
    }
    controls.maxPolarAngle = Math.PI / 2 + (perspective ? Math.atan((center.y - bounds.min.y) / distance) * .92 : 0);
    controls.minDistance = perspective ? distance * .84 : 0;
    controls.maxDistance = perspective ? distance * 2.2 : Infinity;
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(direction, distance);
    camera.far = currentSpec?.town ? 500 : distance * 4;
    camera.zoom = 1;
    controls.update();
    camera.updateMatrixWorld();

    const corner = new THREE.Vector3();
    frameWidth = 0;
    frameHeight = 0;
    if (perspective) {
      // Measure the silhouette in camera space. Empty corners around the
      // pagoda spire would leave far too much headroom in a box-based fit.
      const transform = new THREE.Matrix4();
      for (const root of activeAsset.scene.children) {
        if (root.name.startsWith('town_')) continue;
        root.traverse(object => {
        if (!object.isMesh) return;
        transform.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld);
        const positions = object.geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          corner.fromBufferAttribute(positions, i).applyMatrix4(transform);
          frameWidth = Math.max(frameWidth, Math.abs(corner.x / corner.z));
          frameHeight = Math.max(frameHeight, Math.abs(corner.y / corner.z));
        }
        });
      }
      frameWidth *= 1.17;
      frameHeight *= 1.23;
      updateProjection();
      return;
    }
    for (const x of [bounds.min.x, bounds.max.x]) {
      for (const y of [bounds.min.y, bounds.max.y]) {
        for (const z of [bounds.min.z, bounds.max.z]) {
          corner.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
          frameWidth = Math.max(frameWidth, Math.abs(corner.x));
          frameHeight = Math.max(frameHeight, Math.abs(corner.y));
        }
      }
    }
    frameWidth *= 1.24;
    frameHeight *= 1.27;
    if (currentView === 'detail' && currentSpec) {
      const offset = { left: -.23, right: .23, center: 0 }[currentSpec.door];
      const focus = tower
        ? new THREE.Vector3(0, 40.65, currentSpec.depth * .21)
        : new THREE.Vector3(currentSpec.width * offset, 1.98, currentSpec.depth / 2);
      camera.position.add(focus.clone().sub(controls.target));
      controls.target.copy(focus);
      controls.update();
      frameWidth = tower ? currentSpec.width * .31 : 2.28;
      frameHeight = tower ? 6.12 : 1.87;
    }
    updateProjection();
  }

  function setView(view) {
    if (!Object.hasOwn(viewDirections, view)) throw new RangeError(`Unknown view: ${view}`);
    currentView = view;
    if (activeAsset) frameModel(viewDirections[view]);
  }

  function setWireframe(enabled) {
    wireframe = Boolean(enabled);
    activeAsset?.scene.traverse((object) => {
      if (!object.isMesh) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material.wireframe = wireframe;
    });
    scheduleRender();
  }

  async function setModel(data, { spec, appearance = 'material', preserveCamera = false } = {}) {
    if (disposed) return false;

    const version = ++pendingModel;
    const buffer = ArrayBuffer.isView(data)
      ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
      : data;
    let asset;
    try {
      asset = await loader.parseAsync(buffer, '');
    } catch (error) {
      if (version !== pendingModel) return false;
      throw error;
    }
    if (version !== pendingModel) {
      disposeGltf(asset);
      return false;
    }

    const newBounds = new THREE.Box3().setFromObject(asset.scene);
    const size = newBounds.getSize(new THREE.Vector3());
    const diagonal = size.length();
    if (!Number.isFinite(diagonal) || diagonal === 0) {
      disposeGltf(asset);
      throw new Error('The GLB scene does not contain valid model bounds.');
    }

    const keepCamera = preserveCamera && Boolean(activeAsset) &&
      !(currentView === 'detail' && spec?.door !== currentSpec?.door);
    const layoutChanged = Boolean(spec?.alley) !== Boolean(currentSpec?.alley);
    if (layoutChanged || currentSpec?.town !== spec?.town) currentView = spec?.town ? 'town' : spec?.alley ? 'lens' : 'iso';
    const direction = activeAsset && !layoutChanged
      ? camera.position.clone().sub(controls.target).normalize()
      : viewDirections[currentView];
    if (activeAsset) {
      disposeRiver?.();
      disposeRiver = null;
      scene.remove(activeAsset.scene);
      disposeGltf(activeAsset);
    }

    activeAsset = asset;
    currentSpec = spec;
    district.copy(newBounds);
    if (spec?.town) {
      bounds.makeEmpty();
      for (const child of asset.scene.children) if (!child.name.startsWith('town_')) bounds.expandByObject(child);
    } else bounds.copy(newBounds);
    asset.scene.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    scene.add(asset.scene);
    setWireframe(wireframe);

    const center = bounds.getCenter(new THREE.Vector3());
    const span = spec?.town ? 76 : Math.max(size.x, size.y, size.z, 1);
    const floor = bounds.min.y - span * 0.002;
    grid.position.set(center.x, floor, center.z);
    grid.scale.set(5 * span, 1, 5 * span);
    grid.material.uniforms.spacing.value = span >= 20 ? 5 : 1;
    const clay = appearance === 'white' || !spec;
    const wet = !clay && spec.weather === 'rain';
    grid.visible = clay && !spec?.town;
    groundShadow.position.set(center.x, floor + span * 0.0001, center.z);
    groundShadow.scale.copy(grid.scale);
    groundShadow.visible = clay && !spec?.town;
    courtyard.update(spec, district, !clay);
    if (spec?.town && !clay) {
      const river = asset.scene.getObjectByName('river');
      if (river?.isMesh) disposeRiver = attachRiver(renderer, scene, river, spec);
    }
    hemisphere.color.setHex(wet ? 0xd2e7ff : 0xfff9ee);
    hemisphere.groundColor.setHex(wet ? 0x8798a8 : 0xcebd9d);
    hemisphere.intensity = clay ? 2.1 : wet ? 1.5 : 1.23;
    key.color.setHex(wet ? 0xe1f0ff : clay ? 0xfffcf6 : 0xffe2b9);
    key.intensity = clay ? 2.55 : wet ? 1.36 : 3.3;
    key.shadow.radius = wet ? 5 : 2.7;
    fill.intensity = wet ? .58 : .74;
    rim.intensity = clay ? .15 : wet ? 1.6 : 2.0;
    rim.color.setHex(wet ? 0xabcfff : 0xffedcb);
    lamps.clear();
    night = !clay && spec.time === 'night';
    scene.fog = spec.town && !clay ? new THREE.Fog(night ? 0x254365 : wet ? 0xa0b5bb :
      spec.region === 'yaodong' ? 0xf3dcb6 : 0xc8dbd6, 100, 235) : null;
    rim.position.set(2.6, night ? 4.3 : 1.8, -4);
    if (night) eveningLights(spec);

    key.target.position.copy(center);
    key.position.copy(center).addScaledVector(new THREE.Vector3(.81, 1.02, .93), span);
    key.shadow.camera.left = -span;
    key.shadow.camera.right = span;
    key.shadow.camera.top = span;
    key.shadow.camera.bottom = -span;
    key.shadow.camera.far = 5 * span;
    key.shadow.normalBias = span * (spec?.town ? .00048 : .001);
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.needsUpdate = true;

    if (!keepCamera) frameModel(direction);
    return true;
  }

  async function capturePng() {
    if (!activeAsset || disposed) throw new Error('Load a model before exporting a render.');

    const size = renderer.getSize(new THREE.Vector2());
    const pixelRatio = renderer.getPixelRatio();
    const scale = Math.min(2560, renderer.capabilities.maxTextureSize) / Math.max(size.x, size.y);
    const width = Math.max(1, Math.round(size.x * scale));
    const height = Math.max(1, Math.round(size.y * scale));
    const gridVisible = grid.visible;
    const markerVisible = marker.visible;

    try {
      grid.visible = false;
      marker.visible = false;
      renderer.setDrawingBufferSize(width, height, 1);
      draw();
      return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('The PNG could not be created.'));
        }, 'image/png');
      });
    } finally {
      grid.visible = gridVisible;
      marker.visible = markerVisible;
      renderer.setDrawingBufferSize(size.x, size.y, pixelRatio);
      draw();
    }
  }

  function dispose() {
    if (disposed) return;

    disposed = true;
    pendingModel++;
    cancelAnimationFrame(renderFrame);
    observer.disconnect();
    canvas.removeEventListener('pointerdown', pointerStart);
    canvas.removeEventListener('pointerup', pointerEnd);
    marker.dispose();
    disposeRiver?.();
    controls.dispose();
    courtyard.dispose();
    composer?.passes.forEach(pass => pass.dispose());
    composer?.dispose();
    if (activeAsset) disposeGltf(activeAsset);
    groundGeometry.dispose();
    grid.material.dispose();
    groundShadow.material.dispose();
    key.dispose();
    renderer.dispose();
    canvas.remove();
  }

  controls.addEventListener('change', scheduleRender);
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  return {
    capturePng,
    setPieceEditor,
    setModel,
    setView,
    setWireframe,
    reset: () => setView('iso'),
    dispose,
  };
}
