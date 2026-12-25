import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, ArrowUpFromLine, Camera, CloudRain, Download, ExternalLink, FolderOpen, House, LoaderCircle, Moon, Save, Scan, Sun, Sunrise, Undo2, X } from 'lucide-react';
import { AGE_LABELS, DEFAULT_ALLEY, DEFAULT_SPEC, REGIONS, SPEC_LIMITS, TIME_LABELS, WEATHER_LABELS, describeChange, supportsTown } from './intent.js';
import { createViewport } from './viewport.js';
import { createWhiteModel } from './exports.js';
import { MAX_PROJECT_BYTES, parseProject, serializeProject } from './project.js';
import { addPiece, furnishings, PIECES, RECIPES } from './layout.js';
import { recipeSpec } from './recipes.js';
import { townKey, townNames } from './town-layout.js';
import { ArrowDown, ArrowUp, ArrowLeft, RotateCw, Trash2, Plus, MapPin } from 'lucide-react';
import './styles.css';

const viewLabels = { iso: '立体', front: '正视', top: '俯视', detail: '细节' };
const townViews = { town: '全景', ...viewLabels };
const townModes = { local: '局部', river: '山水', legend: '山海经' };
const defaultView = spec => spec.town ? 'town' : spec.alley ? 'lens' : 'iso';
const regionTitles = { huizhou: '徽州临巷民居', minnan: '闽南红砖民居', 'yellow-crane': '武汉黄鹤楼' };
const doorLabels = { center: '居中', left: '靠左', right: '靠右' };
const appearanceLabels = { material: '材质', white: '白模' };
const engineLabels = { ollama: '本机 AI', ai: '云端 AI', local: '本地解析', deepseek: 'DeepSeek' };
const params = new URLSearchParams(window.location.search);
const sceneId = params.get('scene');
const initialTown = params.get('town');
const showcase = sceneId === 'yellow-crane-night' || sceneId === 'alley';
const initialSpec = sceneId === 'alley' ? { ...DEFAULT_SPEC, alley: DEFAULT_ALLEY } : showcase
  ? { ...REGIONS['yellow-crane'].defaults, weather: 'rain', time: 'night' }
  : sceneId === 'single' ? DEFAULT_SPEC : recipeSpec(Object.hasOwn(RECIPES, sceneId) ? sceneId : 'market', {
    ...DEFAULT_SPEC, town: initialTown === 'local' ? undefined : initialTown === 'legend' ? 'legend' : 'river',
  });

function downloadFile(bytes, name, type) {
  const url = URL.createObjectURL(bytes instanceof Blob ? bytes : new Blob([bytes], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function api(path, body, signal) {
  const response = await fetch(`/api/${path}`, {
    signal,
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error || '连接中断，请重试。');
  }
  return response;
}

function useStudio(viewport) {
  const [spec, setSpec] = useState(initialSpec);
  const [history, setHistory] = useState([]);
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState(null);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState('正在生成示例');
  const [model, setModel] = useState(null);
  const [appearance, setAppearance] = useState('material');
  const [view, setView] = useState(showcase ? 'lens' : defaultView(initialSpec));
  function selectView(value) {
    viewport.current?.setView(value);
    setView(value);
  }
  const working = useRef(true);
  const prefix = spec.town ? 'town-' + spec.town + '-' : '';
  const filename = prefix + spec.region + (spec.alley ? `-${spec.alley.market ? 'market' : 'alley'}-${spec.alley.width}m-${spec.alley.count}pairs` : '') + `-${spec.width}x${spec.depth}`;

  async function load(next, { signal, nextAppearance = appearance } = {}) {
    const result = await api('build', { spec: next }, signal);
    const bytes = await result.arrayBuffer();
    if (signal?.aborted) return;
    const changeView = spec.town !== next.town || Boolean(next.alley) !== Boolean(spec.alley)
      || (next.town && townKey(next) !== townKey(spec));
    const preserveCamera = Boolean(model) && !changeView && ['region', 'width', 'depth'].every(field => spec[field] === next[field])
      && spec.alley?.count === next.alley?.count && spec.alley?.width === next.alley?.width;
    await viewport.current?.setModel(nextAppearance === 'white' ? createWhiteModel(bytes) : bytes, {
      spec: next, appearance: nextAppearance, preserveCamera,
    });
    setModel(bytes);
    if (changeView) selectView(defaultView(next));
    setSpec(next);
    setAppearance(nextAppearance);
  }

  useEffect(() => {
    const controller = new AbortController();
    api('config', null, controller.signal).then(response => response.json()).then(result => setMode(result.mode)).catch(() => {});
    load(initialSpec, { signal: controller.signal }).catch(error => {
      if (!controller.signal.aborted) setStatus({ type: 'error', text: error.message });
    }).finally(() => {
      if (!controller.signal.aborted) {
        working.current = false;
        setBusy('');
      }
    });
    return () => controller.abort();
  }, []);

  async function run(label, action) {
    if (working.current) return;
    working.current = true;
    setBusy(label);
    setStatus(null);
    try {
      await action();
    } catch (error) {
      setStatus({ type: 'error', text: error.message });
    } finally {
      working.current = false;
      setBusy('');
    }
  }

  async function update(next, message) {
    if (!model || JSON.stringify(spec) !== JSON.stringify(next)) {
      const surfaceChanged = spec.weather !== next.weather || spec.age !== next.age || spec.time !== next.time;
      setBusy(surfaceChanged ? '正在更新材质' : next.town ? '正在生成' + townNames[townKey(next)]
        : next.alley ? `正在生成街巷 · ${next.alley.count * 2} 栋` : '正在重建模型');
      await load(next, { nextAppearance: surfaceChanged ? 'material' : appearance });
      if (model) setHistory(previous => [...previous.slice(-19), { spec, appearance }]);
    }
    setStatus({ type: 'success', text: message });
  }

  function submit(text) {
    if (!text.trim()) return;
    return run('正在理解指令', async () => {
      const result = await (await api('intent', { prompt: text.trim(), current: spec })).json();
      setMode(result.mode);
      if (result.kind === 'clarify') {
        setStatus({ type: 'notice', text: result.message });
        return;
      }
      await update(result.spec, result.message);
      setPrompt('');
    });
  }

  function choose(key, single = false) {
    const next = recipeSpec(key, spec);
    if (single) next.pieces = [];
    return run('正在切换场景', () => update(next, '已载入' + (RECIPES[key] || REGIONS[key].name) + '。'));
  }

  function changeTown(mode) {
    if (mode === (spec.town ?? 'local')) return;
    const next = supportsTown(spec) ? { ...spec } : recipeSpec(spec.region === 'minnan' ? 'coast' : 'market', spec);
    if (mode === 'local') delete next.town;
    else next.town = mode;
    return run('正在切换场景', () => update(next, describeChange(spec, next)));
  }

  function arrange(change, message) {
    return run('正在布置小件', () => update(change(spec), message));
  }

  function downloadPiece(kind) {
    return run('正在准备单件模型', async () => {
      const bytes = await (await api('build', { spec, pieceKind: kind })).arrayBuffer();
      downloadFile(appearance === 'white' ? createWhiteModel(bytes) : bytes, kind + '-' + appearance + '.glb', 'model/gltf-binary');
      setStatus({ type: 'success', text: '已下载单件 · ' + PIECES[kind] });
    });
  }

  function changeSurface(field, value) {
    const next = { ...spec, [field]: value };
    return run('正在更新材质', () => update(next, describeChange(spec, next)));
  }

  function undo() {
    if (!history.length) return;
    return run('正在恢复上一版', async () => {
      const previous = history.at(-1);
      await load(previous.spec, { nextAppearance: previous.appearance });
      setHistory(previous => previous.slice(0, -1));
      setStatus({ type: 'success', text: '已恢复上一版。' });
    });
  }

  function changeAppearance(next) {
    if (!model || next === appearance) return;
    return run('正在切换外观', async () => {
      const bytes = next === 'white' ? createWhiteModel(model) : model;
      await viewport.current?.setModel(bytes, { spec, appearance: next, preserveCamera: true });
      setAppearance(next);
    });
  }

  function openProject(file) {
    return run('正在打开项目', async () => {
      if (file.size > MAX_PROJECT_BYTES) throw new RangeError('项目文件过大，请选择 .minju.json 文件。');
      const project = parseProject(await file.text());
      await load(project.spec, { nextAppearance: project.appearance });
      setHistory([]);
      setPrompt('');
      setStatus({ type: 'success', text: '项目已打开。' });
    });
  }

  function saveProject() {
    if (!model) return;
    return run('正在保存项目', () => {
      downloadFile(serializeProject(spec, appearance), filename + '.minju.json', 'application/json');
      setStatus({ type: 'success', text: '已开始下载项目文件。' });
    });
  }

  function download(format) {
    if (!model) return;
    const name = `${filename}-${spec.weather}-${spec.time}-${spec.age}`;
    return run('正在准备下载', async () => {
      if (format === 'png') {
        const image = await viewport.current.capturePng();
        downloadFile(image, `${name}-${appearance}.png`, 'image/png');
      } else if (format === 'obj') {
        const response = await api('build', { spec, format: 'obj' });
        downloadFile(await response.blob(), `${name}.obj`, 'model/obj');
      } else {
        const bytes = format === 'white' ? createWhiteModel(model) : model;
        downloadFile(bytes, `${name}-${format}.glb`, 'model/gltf-binary');
      }
      setStatus({ type: 'success', text: '已开始下载文件。' });
    });
  }

  return { spec, history, prompt, setPrompt, mode, status, setStatus, busy, model, appearance, submit, choose, changeTown, arrange, downloadPiece, changeSurface, undo, download, changeAppearance, openProject, saveProject, view, selectView };
}

function Header({ studio, download }) {
  const projectInput = useRef(null);
  const { busy, model, mode, openProject, saveProject } = studio;
  const disabled = !!busy || !model;
  const engineLabel = engineLabels[mode];
  return <header className="header">
    <div className="brand"><House size={27} strokeWidth={1.65} aria-hidden="true"/><span>一句话建民居</span></div>
    <div className="header-actions">
      {engineLabel && <span className="engine" title={engineLabel}><i aria-hidden="true"/><span>{engineLabel}</span></span>}
      <div className="project-actions" role="group" aria-label="项目文件">
        <button className="icon-button" type="button" aria-label="打开项目" title="打开项目" disabled={!!busy} onClick={() => projectInput.current.click()}><FolderOpen size={18} aria-hidden="true"/></button>
        <button className="icon-button" type="button" aria-label="保存项目" title="保存项目" disabled={disabled} onClick={saveProject}><Save size={18} aria-hidden="true"/></button>
        <input ref={projectInput} type="file" hidden accept=".minju.json,application/json" onChange={event => {
          const [file] = event.currentTarget.files;
          event.currentTarget.value = '';
          if (file) openProject(file);
        }}/>
      </div>
      <button className="primary export" type="button" onClick={download} disabled={disabled}><Download size={17}/>导出</button>
    </div>
  </header>;
}

function Preview({ studio, canvasRef, previewError }) {
  const { view, selectView } = studio;
  const { spec: building, busy, model: available, appearance, changeAppearance } = studio;
  const info = REGIONS[building.region];
  const alley = Boolean(building.alley);

  return <section className="preview" aria-label="三维预览">
    <div className="viewport" ref={canvasRef}/>
    <div className="preview-toolbar" data-view={view} data-alley={alley} data-town={building.town} data-dark={building.time === 'night' && appearance === 'material'}>
      <div className="preview-title">
        <h1>{building.town ? townNames[townKey(building)] : alley ? info.shortLabel + (building.alley.market ? '市集' : '小巷') : regionTitles[building.region] || info.name}</h1>
        {building.town ? <small>{townModes[building.town]} · {RECIPES[townKey(building)]}</small>
          : info.sourceUrl ? <a href={info.sourceUrl} target="_blank" rel="noreferrer">{info.sourceTitle}<ExternalLink size={13}/></a> : <small>{info.sourceTitle}</small>}
      </div>
      <div className="view-tools">
        <div className="segmented" role="group" aria-label="模型视角">
          {Object.entries(building.town ? townViews : viewLabels).map(([value, label]) => <button key={value} type="button" aria-pressed={view === value} disabled={!!previewError} onClick={() => selectView(value)}>{label}</button>)}
        </div>
        <button className="icon-button fit" type="button" aria-label="复位视角" title="复位视角" disabled={!!previewError} onClick={() => selectView(defaultView(building))}><Scan size={18}/></button>
      </div>
    </div>
    {!available && <div className="preview-loading" role="status">{busy && <LoaderCircle size={18} className="spin"/>}{busy || (previewError ? '三维预览不可用' : '等待生成模型')}</div>}
    {available && (busy || ['notice','error'].includes(studio.status?.type)) &&
      <div className="preview-feedback" aria-hidden="true">{busy && <LoaderCircle size={16} className="spin"/>}{busy || studio.status.text}</div>}
    {previewError && available && <div className="preview-loading" role="status">预览需要 WebGL，GLB 仍可下载。</div>}
    <button className="preview-caption" type="button" aria-pressed={view === 'lens'} title="低机位透视取景" disabled={!!previewError} onClick={() => selectView(view === 'lens' ? 'iso' : 'lens')}><Camera size={17} aria-hidden="true"/>透视取景</button>
    <div className="appearance segmented" role="group" aria-label="模型外观">
      {Object.entries(appearanceLabels).map(([value, label]) => <button key={value} type="button" aria-pressed={appearance === value} disabled={!available || !!previewError || !!busy} onClick={() => changeAppearance(value)}>{label}</button>)}
    </div>
  </section>;
}

function ExportDialog({ open, close, studio, previewError }) {
  const dialog = useRef(null);
  const [format, setFormat] = useState('material');
  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal();
    if (!open && dialog.current.open) dialog.current.close();
  }, [open]);

  const options = [
    ['material', '材质模型', 'GLB', `分件含贴图 · ${WEATHER_LABELS[studio.spec.weather]} · ${TIME_LABELS[studio.spec.time]} · ${AGE_LABELS[studio.spec.age]}`],
    ['white', '白模', 'GLB', '独立构件、统一白色材质'],
    ['obj', '通用网格', 'OBJ', '独立构件、纯几何'],
    ['png', '渲染图', 'PNG', `当前视角 · ${studio.appearance === 'white' ? '白模' : '含庭院与环境'} · 长边 2560`],
  ];
  return <dialog className="export-dialog" ref={dialog} aria-labelledby="export-title" onClose={close}>
    <form onSubmit={event => { event.preventDefault(); close(); studio.download(format); }}>
      <div className="dialog-heading"><h2 id="export-title">{studio.spec.town ? '导出小镇' : '导出建筑'}</h2><button className="icon-button" type="button" aria-label="关闭导出" onClick={close}><X size={20}/></button></div>
      <div className="export-options">
        {options.map(([value, name, extension, description]) => <label key={value} className="export-option">
          <input type="radio" name="format" value={value} checked={format === value} disabled={value === 'png' && previewError} onChange={() => setFormat(value)}/>
          <span><strong>{name}</strong><small>{description}</small></span>
          <span className="extension">{extension}</span>
        </label>)}
      </div>
      <button className="primary dialog-download" type="submit" disabled={format === 'png' && previewError}><Download size={17}/>下载文件</button>
    </form>
  </dialog>;
}

function Library({ studio, viewport, canvasRef, previewError }) {
  const {spec, busy, choose, arrange, downloadPiece} = studio;
  const [tab, setTab] = useState(sceneId === 'single' ? 'single' : 'recipe');
  const [selected, setSelected] = useState(0);
  const [placing, setPlacing] = useState(false);
  const pieces = furnishings(spec);
  const index = Math.min(selected, pieces.length - 1);
  const item = pieces[index];
  useEffect(() => {
    if (tab !== 'piece' || studio.view !== 'top' || busy || !item) setPlacing(false);
    const active = tab === 'piece' && item && !busy;
    viewport.current?.setPieceEditor(active ? {
      index, select: setSelected,
      blocked: () => studio.setStatus({type:'notice', text:'这个位置已被占用，请点选空地。'}),
      place: placing && studio.view === 'top' ? (x,y) => {
        setPlacing(false);
        edit(x-item.x, y-item.y);
      } : null,
    } : null);
  }, [index, spec, busy, tab, placing, studio.view, studio.appearance]);

  function togglePlacement() {
    if (!placing) {
      studio.selectView('top');
      canvasRef.current.scrollIntoView({block:'center'});
    }
    setPlacing(!placing);
    studio.setStatus(null);
  }
  const catalog = tab === 'recipe' ? RECIPES : tab === 'single'
    ? Object.fromEntries(Object.entries(REGIONS).map(([key,value]) => [key,value.shortLabel])) : PIECES;
  const recipe = spec.alley ? spec.alley.market ? spec.region === 'minnan' ? 'coast' : 'market' : spec.region === 'huizhou' ? 'village' : ''
    : ({yaodong:'loess',pavilion:'garden',teahouse:'tea'})[spec.region];
  function pick(key) {
    if (tab === 'piece') {
      setSelected(pieces.length);
      arrange(current => addPiece(current,key), '已添加' + PIECES[key] + '。');
    } else {
      setSelected(0);
      choose(key,tab === 'single');
    }
  }
  function edit(dx, dy, angle = 0, remove = false) {
    const next = [...pieces];
    if (remove) next.splice(index,1);
    else next[index] = {...item, x:+(item.x+dx).toFixed(3), y:+(item.y+dy).toFixed(3), angle:(item.angle+angle)%360};
    arrange(s => ({ ...s, pieces:next }), remove ? '已移除' + PIECES[item.kind] : '已调整' + PIECES[item.kind]);
  }
  const tools = [
    [ArrowLeft, '左移半米', () => edit(-.5,0)], [ArrowRight,'右移半米',() => edit(.5,0)],
    [ArrowUp,'后移半米',() => edit(0,.5)], [ArrowDown,'前移半米',() => edit(0,-.5)],
    [RotateCw,'顺时针旋转 15 度', () => edit(0,0,-15)], [Trash2,'删除选中小件', () => edit(0,0,0,true)],
    [Download,'下载选中小件 GLB', () => downloadPiece(item.kind)],
  ];
  return <>
    <section className="panel-section regions" aria-labelledby="region-title">
      <div className="section-heading">
        <h2 id="region-title">创作库</h2>
        <div className="segmented layout-choice" role="group" aria-label="素材类别">
          {Object.entries({recipe:'整套',single:'单体',piece:'小件'}).map(([id,title]) =>
            <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{title}</button>)}
        </div>
      </div>
      {tab === 'recipe' && <div className="segmented town-choice" role="group" aria-label="场景范围">
        {Object.entries(townModes).map(([id,title]) =>
          <button type="button" key={id} disabled={!!busy} aria-pressed={(spec.town ?? 'local') === id} onClick={() => studio.changeTown(id)}>{title}</button>)}
      </div>}
      <div className={'region-options library-grid ' + tab}>
        {Object.entries(catalog).map(([id,title]) => {
          const loose = tab === 'piece';
          return <button key={id} type="button" className="region" aria-label={(loose?'添加':'')+title}
            aria-pressed={loose ? undefined : tab === 'single' ? !spec.town && !spec.alley && !pieces.length && id === spec.region
              : spec.town ? townKey(spec) === id : recipe === id && spec.pieces?.length !== 0}
            disabled={!!busy} onClick={() => pick(id)}>
            <img src={'/regions/' + (loose ? 'piece-' : tab === 'recipe' && spec.town ? 'town-' : '') + id + '.webp'} alt=""/>
            <span>{title}{loose && <Plus size={12}/>}</span>
          </button>;
        })}
      </div>
    </section>
    {tab !== 'piece' ? <Parameters spec={spec}/> :
    <section className="panel-section pieces" aria-label="场景摆设">
      <div className="section-heading"><h2>已放置 · {pieces.length}</h2>
        <select disabled={!item || !!busy} aria-label="选中小件" value={index} onChange={e => setSelected(+e.target.value)}>
          {pieces.map((p,i)=><option key={i} value={i}>{i+1} · {PIECES[p.kind]}</option>)}
        </select>
      </div>
      {item && <div className="placement"><span>X {item.x} m　Y {item.y} m　{item.angle}°</span>
        {spec.town && <button type="button" disabled={!!busy || previewError} onClick={() => {
          studio.selectView(spec.alley ? 'lens' : 'iso');
          canvasRef.current.scrollIntoView({block:'center'});
        }}><Camera size={14}/>近景</button>}
        <button type="button" disabled={!!busy || previewError} onClick={togglePlacement} aria-pressed={placing}
          title="从俯视图中点选新的位置"><MapPin size={14}/>{placing ? '取消摆放' : '俯视摆放'}</button>
      </div>}
      <div className="piece-tools">{tools.map(([Icon,label,action])=>
        <button type="button" className="icon-button" key={label} disabled={!!busy || !item} title={label} aria-label={label} onClick={action}><Icon size={17}/></button>)}</div>
    </section>}
  </>;
}

function Parameters({ spec }) {
  const landmark = SPEC_LIMITS[spec.region].fixedFacade;
  return <section className="panel-section parameters" aria-labelledby="parameters-title">
    <h2 id="parameters-title">{spec.alley ? '小巷参数' : '建筑参数'}</h2>
    <dl className="parameter-grid">
      <div><dt>{spec.alley ? '每户面宽' : '宽度'}</dt><dd>{spec.width} <small>米</small></dd></div>
      <div><dt>{spec.alley ? '每户进深' : '进深'}</dt><dd>{spec.depth} <small>米</small></dd></div>
      {spec.alley ? <>
        <div><dt>巷道净宽</dt><dd>{spec.alley.width} <small>米</small></dd></div>
        <div><dt>每侧建筑</dt><dd>{spec.alley.count} <small>栋</small></dd></div>
      </> : spec.region === 'yaodong' ? <>
        <div><dt>窑孔</dt><dd>{spec.width >= 20 ? 5 : 3} <small>孔</small></dd></div>
        <div><dt>结构</dt><dd>靠崖</dd></div>
      </> : spec.region === 'teahouse' || spec.region === 'pavilion' ? <>
        <div><dt>层数</dt><dd>{spec.region === 'teahouse' ? 2 : 1} <small>层</small></dd></div>
        <div><dt>结构</dt><dd>木构</dd></div>
      </> : landmark ? <>
        <div><dt>外观层数</dt><dd>5 <small>层</small></dd></div>
        <div><dt>屋面</dt><dd>攒尖顶</dd></div>
      </> : <>
        <div><dt>窗户</dt><dd>{spec.windows} <small>扇</small></dd></div>
        <div><dt>入户门</dt><dd>{doorLabels[spec.door]}</dd></div>
      </>}
    </dl>
  </section>;
}

function SurfaceControls({ studio }) {
  const { spec, busy, changeSurface } = studio;
  return <section className="panel-section surface-controls" aria-labelledby="surface-title">
    <h2 id="surface-title">环境与材质</h2>
    <div className="surface-row">
      <span>时间</span>
      <div className="segmented" role="group" aria-label="时间">
        {Object.entries(TIME_LABELS).map(([value, label]) => {
          const Icon = value === 'day' ? Sunrise : Moon;
          return <button key={value} type="button" disabled={!!busy} aria-pressed={spec.time === value} onClick={() => changeSurface('time', value)}><Icon size={15} aria-hidden="true"/>{label}</button>;
        })}
      </div>
    </div>
    <div className="surface-row">
      <span>天气</span>
      <div className="segmented" role="group" aria-label="天气">
        {Object.entries(WEATHER_LABELS).map(([value, label]) => {
          const Icon = value === 'clear' ? Sun : CloudRain;
          return <button key={value} type="button" disabled={!!busy} aria-pressed={spec.weather === value} onClick={() => changeSurface('weather', value)}><Icon size={15} aria-hidden="true"/>{label}</button>;
        })}
      </div>
    </div>
    <div className="surface-row">
      <span>风化程度</span>
      <div className="segmented" role="group" aria-label="风化程度">
        {Object.entries(AGE_LABELS).map(([value, label]) => <button key={value} type="button" disabled={!!busy} aria-pressed={spec.age === value} onClick={() => changeSurface('age', value)}>{label}</button>)}
      </div>
    </div>
  </section>;
}

function CommandPanel({ studio }) {
  const { spec, busy, status, prompt, setPrompt, submit, undo, history } = studio;
  const landmark = SPEC_LIMITS[spec.region].fixedFacade;
  const suggestions = spec.alley
    ? [spec.alley.count < 5 ? '每侧增加一栋' : '每侧减少一栋', spec.alley.width === 4 ? '巷宽改为 3 米' : '巷宽改为 4 米']
    : spec.region === 'yaodong' ? [spec.width < 20 ? '面宽改为 21 米' : '面宽改为 16 米', '加一口石井']
    : ['pavilion','teahouse'].includes(spec.region) ? ['加一张茶桌', '换成雨夜']
    : landmark
    ? [spec.width === 32 ? '面宽改为 30 米' : '面宽改为 32 米', '做一栋闽南红砖民居']
    : [spec.width === 7 ? '缩窄到 5 米' : '把宽度改为 7 米', '建一座武汉黄鹤楼'];
  function handleSubmit(event) {
    event.preventDefault();
    submit(prompt);
  }
  return <section className="panel-section commands" aria-labelledby="command-title">
    <div className="section-heading"><h2 id="command-title">创作指令</h2><button type="button" className="icon-button undo" title="撤销上次修改" aria-label="撤销上次修改" disabled={!!busy || history.length === 0} onClick={undo}><Undo2 size={19}/></button></div>
    <div className="suggestions">{suggestions.map(text => <button type="button" key={text} disabled={!!busy} onClick={() => { setPrompt(text); submit(text); }}><ArrowUpFromLine size={16}/>{text}</button>)}</div>
    <div className={`status ${status?.type || ''}`} role="status" aria-live="polite">{busy && <LoaderCircle size={15} className="spin"/>}{busy || status?.text}</div>
    <form onSubmit={handleSubmit} className="command-form">
      <textarea id="prompt" aria-label="描述你想建的建筑" placeholder={spec.town ? '比如，建一座山海经风格的闽南小镇' : spec.alley ? '比如，巷宽改为 2 米，每侧 4 户，雨夜' : '比如，建一条雨夜的徽州小巷'} value={prompt} maxLength={500} rows={2} onChange={event => setPrompt(event.target.value)} onKeyDown={event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) handleSubmit(event);
      }}/>
      <button className="primary submit" type="submit" disabled={!!busy || !prompt.trim()}>生成 / 修改 <ArrowRight size={18}/></button>
    </form>
  </section>;
}

function App() {
  const viewport = useRef(null);
  const canvasRef = useRef(null);
  const [previewError, setPreviewError] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  useEffect(() => {
    try {
      viewport.current = createViewport(canvasRef.current);
      viewport.current.setView(showcase ? 'lens' : defaultView(initialSpec));
    } catch {
      setPreviewError(true);
    }
    return () => viewport.current?.dispose();
  }, []);
  const studio = useStudio(viewport);

  return <>
    <Header studio={studio} download={() => setExportOpen(true)}/>
    <main className="workspace">
      <Preview studio={studio} canvasRef={canvasRef} previewError={previewError}/>
      <aside className="sidebar" aria-label="建筑编辑">
        <Library studio={studio} viewport={viewport} canvasRef={canvasRef} previewError={previewError}/>
        <SurfaceControls studio={studio}/>
        <CommandPanel studio={studio}/>
      </aside>
    </main>
    <ExportDialog open={exportOpen} close={() => setExportOpen(false)} studio={studio} previewError={previewError}/>
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
