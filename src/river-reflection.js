import { BufferGeometry, BufferAttribute, Matrix4, Vector3, UnsignedByteType } from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const level = -1.05;

function mirrorGeometry(river) {
  // Reflector uses its local +Z as the mirror normal. Keep an XY footprint
  // for projection, then reapply the original waves for the depth test.
  river.updateWorldMatrix(true,false);
  const source = river.geometry.getAttribute('position');
  const position = new BufferAttribute(new Float32Array(source.count*3),3);
  const swell = new BufferAttribute(new Float32Array(source.count),1);
  const v = new Vector3();
  for (let i=0;i<source.count;i++) {
    v.fromBufferAttribute(source,i).applyMatrix4(river.matrixWorld);
    position.setXYZ(i,v.x,-v.z,0);
    swell.setX(i,v.y-level);
  }
  const result = new BufferGeometry();
  result.setAttribute('position',position);
  result.setAttribute('swell',swell);
  if (river.geometry.index) result.setIndex(river.geometry.index.clone());
  return result;
}

const vertexShader = /* glsl */ `
  uniform mat4 textureMatrix;
  attribute float swell;
  varying vec4 projection;
  varying vec2 flow;
  varying float fresnel;
  void main() {
    projection = textureMatrix * vec4(position, 1.);
    vec4 point = modelMatrix * vec4(position.xy, swell, 1.);
    flow = point.xz;
    float tilt = isOrthographic ? abs(viewMatrix[1].z) : abs(normalize(cameraPosition-point.xyz).y);
    fresnel = 1. - smoothstep(.06,.94,tilt);
    gl_Position = projectionMatrix * viewMatrix * point;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float night, rain, clock;
  varying vec4 projection;
  varying vec2 flow;
  varying float fresnel;
  void main() {
    vec2 uv = projection.xy / projection.w;
    vec2 p = flow + vec2(.09*clock, .026*clock);
    float a = sin(p.x*1.47 + p.y*5.1 + .53*sin(p.x*.66));
    float b = sin(p.y*10.8 + p.x*1.79 + 1.31*a + clock*.13);
    float c = sin(p.y*18.7 - p.x*3.8 + .74*b);
    float slope = a*.32 + b*.43 + c*.25;
    float fine = 1. - smoothstep(.12, .65, length(fwidth(flow)));
    vec2 offset = vec2(.0025*(a-b),.010*slope) * (.75+.55*rain)*(.61+.39*fine);
    vec3 reflected = texture2D(tDiffuse,clamp(uv+offset, .002,.998)).rgb;
    // Preserve bright lantern streaks but compress the broad reflection of the sky.
    vec3 tint = vec3(.68, .88, .86);
    vec3 mirror = reflected*tint / (1.+reflected*mix(1.45,.48,night));
    float shimmer = smoothstep(.73,.96,slope)*(.35+.65*fine);
    mirror += mix(vec3(.41,.46,.42),vec3(.052,.089,.127),night)*shimmer;
    gl_FragColor = vec4(mirror,.21+.47*fresnel+.08*rain);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function attachRiver(renderer, scene, river, spec) {
  const geometry = mirrorGeometry(river);
  const size = renderer.domElement.clientWidth < 700 ? 512 : 896;
  const mirror = new Reflector(geometry, {
    textureWidth:size, textureHeight:size, multisample:0,
    shader: {
      name:'River reflection', vertexShader, fragmentShader,
      uniforms: {
        ...Reflector.ReflectorShader.uniforms,
        night: {value:Number(spec.time==='night')}, rain:{value:Number(spec.weather==='rain')},
        clock: {value:0},
      },
    },
  });
  if (!renderer.extensions.has('EXT_color_buffer_float')) mirror.getRenderTarget().texture.type = UnsignedByteType;
  mirror.name = 'River reflection';
  mirror.rotation.x = -Math.PI/2;
  mirror.position.y = level;
  mirror.renderOrder = 1;
  Object.assign(mirror.material,{
    transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2,
  });
  let sky, skyVersion = -1;
  const omit = [river];
  scene.traverse(object => {
    if (object.isReflector || object.isLineSegments) omit.push(object);
    if (object.material?.uniforms?.landscape) sky = object.material.uniforms.landscape.value;
  });
  const world = new Matrix4();
  const projection = new Matrix4();
  const reflect = mirror.onBeforeRender;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  mirror.onBeforeRender = function (...args) {
    const camera = args[2];
    const uniforms = this.material.uniforms;
    uniforms.clock.value = uniforms.rain.value && !motion.matches ? performance.now()/1000 : 0;
    if (!this.forceUpdate && skyVersion===sky?.version && world.equals(camera.matrixWorld)
      && projection.equals(camera.projectionMatrix)) return;
    const hidden = omit.filter(mesh=>mesh.visible);
    for (const mesh of hidden) mesh.visible = false;
    try {
      reflect.apply(this,args);
      world.copy(camera.matrixWorld);
      projection.copy(camera.projectionMatrix);
      skyVersion = sky?.version;
    } finally {
      for (const mesh of hidden) mesh.visible = true;
    }
  };
  scene.add(mirror);
  return () => {
    scene.remove(mirror);
    mirror.dispose();
    geometry.dispose();
  };
}
