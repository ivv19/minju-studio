import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSculta } from 'sculta-3d';
import { Box3, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { waterfront } from '../src/waterfront.js';

const engine = await loadSculta();
async function load(kind) {
  const s = engine.createSession();
  try {
    s.eval(waterfront(kind),{strict:true});
    const raw = s.exportSceneBytes('glb');
    const {scene} = await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,'');
    assert.equal(scene.children.length,1);
    const group = scene.children[0];
    assert.equal(group.name,'waterfront_'+kind);
    assert.equal(group.children.length,new Set(group.children.map(node=>node.name)).size);
    const bounds = new Box3().setFromObject(group);
    return {group,bounds};
  } finally {
    s.free();
  }
}

const close = (a,b) => assert.ok(Math.abs(a-b)<.001, a+' != '+b);
test('all three stone arch openings pass through and both approaches meet the banks',async()=>{
  const {group,bounds} = await load('bridge');
  // GLB converts the construction axes into X, Z, -Y.
  close(bounds.min.x,-2.1);
  close(bounds.max.x,2.1);
  close(bounds.min.z,-10);
  close(bounds.max.z,10);
  const down = z => new Raycaster(new Vector3(0,9,z),new Vector3(0,-1,0)).intersectObject(group)[0].point.y;
  for(const z of [-9.93,9.93]) close(down(z),0);
  assert.ok(down(.02)>3.4);
  const through = (z,y) => new Raycaster(new Vector3(-4,y,z),new Vector3(1,0,0)).intersectObject(group);
  for(const z of [-7.2,0,7.2]) assert.equal(through(z,-.5).length,0);
  assert.equal(through(0,2.4).length,0);
  for(const z of [-5.4,5.4]) assert.ok(through(z,-.5).length);
});

test('boats straddle their waterlines and the jetty stands above the river',async()=>{
  for(const [kind,length,height] of [['skiff',6,1.6],['junk',10,8.4]]) {
    const {bounds,group} = await load(kind);
    assert.ok(Math.abs(bounds.max.x-bounds.min.x-length)<.15);
    assert.ok(Math.abs(bounds.max.y-height)<.1);
    assert.ok(bounds.min.y < -.25 && bounds.min.y > -.7);
    assert.ok(group.children.some(mesh=>mesh.material.name==='lantern_silk'));
  }
  const {group,bounds} = await load('pier');
  close(bounds.max.x,1.5);
  close(bounds.min.z,-2.5);
  close(bounds.max.z,2.5);
  close(new Box3().setFromObject(group.getObjectByName('waterfront_pier_deck')).max.y,0);
  assert.ok(bounds.min.y < -1.05);
});

test('waterfront assets are limited to named models',()=>{
  for(const kind of ['toString','missing',null,['pier']]) assert.throws(()=>waterfront(kind),RangeError);
});
