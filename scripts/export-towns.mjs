import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadSculta } from 'sculta-3d';
import { RECIPES } from '../src/layout.js';
import { recipeSpec } from '../src/recipes.js';
import { buildScene } from '../src/scene.js';
import { createWhiteModel, readGlb } from '../src/exports.js';
import { serializeProject } from '../src/project.js';

const out = process.argv[2];
if (!out) throw new Error('Specify the model directory');
await mkdir(out,{recursive:true});
const engine = await loadSculta();
const stats = [];
const save = (file,bytes) => writeFile(join(out,file),bytes);
for (const key of [...Object.keys(RECIPES),'market-legend']) {
  const legend = key.endsWith('-legend');
  const spec = { ...recipeSpec(legend?'market':key), town:legend?'legend':'river' };
  const start = performance.now();
  const model = buildScene(engine,spec);
  const ms = Math.round(performance.now()-start);
  const {document:d} = readGlb(model);
  const groups = d.scenes[0].nodes.map(i=>d.nodes[i].name);
  const row = {
    key, ms, bytes:model.length, meshes:d.meshes.length, objects:d.nodes.filter(n=>n.mesh!==undefined).length,
    houses:groups.filter(s=>s.startsWith('town_house_')).length,
    trees:groups.filter(s=>s.startsWith('town_tree_')).length,
    bridges:groups.filter(s=>s.startsWith('town_bridge_')).length,
  };
  stats.push(row);
  await save(key+'.glb',model);
  await save(key+'.minju.json',serializeProject(spec,'material'));
  if (key==='market') await save('market-white.glb',createWhiteModel(model));
}
console.table(stats);
await save('metrics.json',JSON.stringify({scope:'Sequential local mesh + material generation only, excluding engine initialization, file I/O, transport and rendering', stats},null,2));
await save('market.obj',buildScene(engine,{...recipeSpec('market'),town:'river'},'obj'));
