import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSculta } from 'sculta-3d';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import { assemble } from '../src/assemble.js';
import { readGlb } from '../src/exports.js';
import { townBuilding } from '../src/town-buildings.js';

test('town building templates share meshes, start at grade and respect geometry budgets', async () => {
  const engine = await loadSculta();
  assert.throws(() => townBuilding('castle'), RangeError);
  for (const kind of ['hui','brick','inn','cliff','spire']) {
    const tower = kind === 'spire';
    const parts = ['first','second'].map((name,i)=>({name,script:townBuilding(kind),x:i*12}));
    const { document: doc } = readGlb(assemble(engine,parts));
    const ids = doc.nodes.filter(n=>n.mesh!==undefined).map(n=>n.mesh);
    assert.deepEqual(ids.slice(0,ids.length/2),ids.slice(ids.length/2));
    assert.ok(doc.nodes.length<=52);
    const meshes = doc.nodes.filter(n=>n.mesh!==undefined).slice(0,ids.length/2);
    const prims = meshes.flatMap(n=>doc.meshes[n.mesh].primitives);
    const bounds = meshes.map(n=>{
      const p = doc.accessors[doc.meshes[n.mesh].primitives[0].attributes.POSITION];
      const matrix = n.matrix ? new Matrix4().fromArray(n.matrix) : new Matrix4().compose(
        new Vector3(...n.translation??[]),new Quaternion(...n.rotation??[]),new Vector3(...n.scale??[1,1,1]));
      const box = new Box3(new Vector3(...p.min),new Vector3(...p.max)).applyMatrix4(matrix);
      return {min:box.min.toArray(),max:box.max.toArray()};
    });
    assert.ok(Math.abs(Math.min(...bounds.map(a=>a.min[1])))<.0001);
    const h = Math.max(...bounds.map(a=>a.max[1]));
    assert.ok(tower ? h>22 && h<24 : h>5 && h<9);
    assert.ok(bounds.every(a=>[0,2].every(i=>a.min[i]>=-4.7 && a.max[i]<=4.7)));
    const tris = prims.reduce((n,p)=>n+doc.accessors[p.indices].count/3,0);
    assert.ok(tris<(tower ? 17000 : 4500));
    if (tower) assert.equal(doc.nodes.filter(n=>n.name.startsWith('spire_roof_')).length,12);
    else assert.ok(doc.nodes.some(n=>n.name.startsWith(kind+'_door')));
  }
});
