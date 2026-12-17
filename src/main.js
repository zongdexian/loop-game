import './game.js';
import { SKILLS } from './game.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { JourneyAudio } from './audio.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CinematicPipeline, fableMaterial } from './cinematic.js';
import { CombatEffects } from './combat-effects.js';

const game = document.querySelector('#game');
const canvas = document.querySelector('#world');
const assetStatus = document.querySelector('#asset-status');
const startButton = document.querySelector('#btn-start');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
window.journeyAudio = new JourneyAudio(document.querySelector('#sound-toggle'));

const heroes = {
  square: { model: 'wukong', name: '悟空', color: '#ffc847' },
  triangle: { model: 'bajie', name: '八戒', color: '#f56360' },
  circle: { model: 'wujing', name: '沙僧', color: '#40b8df' },
  hexagon: { model: 'dragon', name: '白龙', color: '#66d9bd' },
  black: { model: 'nezha', name: '哪吒', color: '#f56360' },
  purple: { model: 'tang', name: '唐僧', color: '#9e83d3' },
};
const soldiers = {
  square: { model: 'soldier_staff', name: '金色棍兵' },
  triangle: { model: 'soldier_rake', name: '红色耙兵' },
  circle: { model: 'soldier_wand', name: '蓝色杖兵' },
};
const heroSkills = { square: 'wukong', triangle: 'bajie', circle: 'wujing', hexagon: 'dragon', black: 'nezha', purple: 'tang' };
const demons = { square: 'bull', triangle: 'boar', circle: 'fish' };
const chapters = ['云起花果山', '踏浪鹰愁涧', '夜探高老庄', '流沙初试锋', '云上五庄观',
  '破雾白骨岭', '莲火平顶山', '风起火云洞', '斗法车迟国', '焰渡火焰山', '灵山见真章'];
const stages = ['灵童', '神将', '法相'];
document.querySelectorAll('.level-card').forEach((card, i) => {
  card.querySelector('.level-name').textContent = chapters[i];
  const stage = i >= 7 ? 3 : i >= 3 ? 2 : 1;
  card.querySelector('.level-desc').textContent = `${stages[stage - 1]}篇 · ${i === 0 ? '踏上西行路，初识云海' : i === 3 || i === 7 ? '全新形态，踏入下一重天' : '妖阵渐密，考验出场时机'}`;
  card.setAttribute('role', 'button');
  card.tabIndex = 0;
  card.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); card.click(); }
  });
});
document.querySelectorAll('.bottom-shape,.slot').forEach(el => {
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  el.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); el.click(); }
  });
});

let previewStage = Math.min(3, window.loopState().stage);
let showcaseRotation = -.15;
let previewHero = 'square';
let drag = null;
const showcase = document.querySelector('#showcase');
showcase.addEventListener('pointerdown', event => {
  drag = { x: event.clientX, angle: showcaseRotation };
  showcase.setPointerCapture(event.pointerId);
});
showcase.addEventListener('pointermove', event => {
  if (drag) showcaseRotation = drag.angle + (event.clientX - drag.x) * .012;
});
showcase.addEventListener('pointerup', () => { drag = null; });
showcase.addEventListener('pointercancel', () => { drag = null; });
function setPreview(stage) {
  previewStage = stage;
  document.querySelectorAll('[data-stage]').forEach(button => {
    const selected = Number(button.dataset.stage) === stage;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  updateHeroCard();
}
function updateHeroCard() {
  const fullNames = { square: '孙悟空', triangle: '猪八戒', circle: '沙悟净', hexagon: '白龙马', black: '哪吒', purple: '唐三藏' };
  const special = ['hexagon', 'black', 'purple'].includes(previewHero);
  document.querySelector('#hero-name').textContent = fullNames[previewHero];
  const skill = SKILLS[heroSkills[previewHero]];
  document.querySelector('#hero-description').textContent = `${skill.title} · ${skill.description} · ${skill.cost} 灵力`;
  document.querySelectorAll('[data-stage]').forEach(button => {
    const stage = Number(button.dataset.stage);
    button.disabled = special && stage !== 1;
    button.title = special && stage !== 1 ? '特殊伙伴使用独立造型' : '';
    button.classList.toggle('selected', stage === (special ? 1 : previewStage));
    button.setAttribute('aria-pressed', String(stage === (special ? 1 : previewStage)));
  });
  document.querySelector('.hero-element').textContent = { square: '金', triangle: '土', circle: '水', hexagon: '风', black: '火', purple: '莲' }[previewHero];
  document.querySelectorAll('[data-preview-hero]').forEach(button => {
    const selected = button.dataset.previewHero === previewHero;
    button.setAttribute('aria-pressed', String(selected));
    button.classList.toggle('selected', selected);
  });
}
document.querySelectorAll('[data-preview-hero]').forEach(button => button.addEventListener('click', () => {
  previewHero = button.dataset.previewHero;
  showcaseRotation = -.15;
  updateHeroCard();
}));
document.querySelectorAll('[data-stage]').forEach(button => button.addEventListener('click', () => {
  setPreview(Number(button.dataset.stage));
  window.journeyAudio.tone({ freq: 587.33, endFreq: 880, gain: .06, duration: .12 });
}));
setPreview(previewStage);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  assetStatus.textContent = '3D 场景暂时无法启动，请使用支持 WebGL 的 Safari 或 Chrome。';
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .72;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0, 0);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-240, 240, 420, -420, .1, 4000);
camera.position.set(0, 0, 1500);
scene.add(new THREE.HemisphereLight(0xffe9ce, 0x9982aa, 1.05));
const key = new THREE.DirectionalLight(0xffd2a1, 2.5);
key.position.set(-300, 450, 600);
scene.add(key);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 1;
key.shadow.camera.far = 1800;
key.shadow.bias = -.0003;
key.shadow.normalBias = .35;
const fill = new THREE.DirectionalLight(0xa9f4ec, .85);
fill.position.set(300, 120, -200);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xffead4, 1.25);
rim.position.set(70, 300, -500);
scene.add(rim);
const environment = new RoomEnvironment();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(environment, .04).texture;
environment.dispose();
pmrem.dispose();
const cinematic = new CinematicPipeline(renderer);
const effects = new CombatEffects(scene, game, reducedMotion);

let width = 0, height = 0, gameRect;
function layoutBattle() {
  const bounds = game.getBoundingClientRect();
  const safeTop = parseFloat(getComputedStyle(game).paddingTop) || 0;
  const picker = document.querySelector('#bottom-section').getBoundingClientRect();
  const slotsHeight = document.querySelector('#slots-row').getBoundingClientRect().height;
  const slotsTop = picker.top - bounds.top - slotsHeight - 22;
  const beltTop = slotsTop - 76;
  const arenaTop = safeTop + (bounds.height < 760 ? 105 : 122);
  const arenaScale = Math.max(.26, Math.min(1.3, (beltTop - arenaTop - 12) / 340));
  Object.assign(document.querySelector('#fortress').style, {
    top: `${arenaTop}px`, transform: `translateX(-50%) scaleY(${arenaScale})`, transformOrigin: 'top center',
  });
  document.querySelector('#conveyor-section').style.top = `${beltTop}px`;
  document.querySelector('#slots-row').style.top = `${slotsTop}px`;
}
function resize() {
  gameRect = game.getBoundingClientRect();
  width = gameRect.width;
  height = gameRect.height;
  renderer.setSize(width, height, false);
  cinematic.resize(width, height);
  key.shadow.camera.left = -width;
  key.shadow.camera.right = width;
  key.shadow.camera.top = height * .8;
  key.shadow.camera.bottom = -height * .8;
  key.shadow.camera.updateProjectionMatrix();
  camera.left = -width / 2;
  camera.right = width / 2;
  camera.top = height / 2;
  camera.bottom = -height / 2;
  camera.updateProjectionMatrix();
  layoutBattle();
}
new ResizeObserver(resize).observe(game);
new ResizeObserver(layoutBattle).observe(document.querySelector('#bottom-section'));
window.addEventListener('resize', resize);
resize();

const loader = new GLTFLoader();
const draco = new DRACOLoader();
draco.setDecoderPath(`${import.meta.env.BASE_URL}assets/draco/`);
draco.setDecoderConfig({ type: 'wasm' });
draco.setWorkerLimit(2);
loader.setDRACOLoader(draco);
const pools = new Map();
const transform = new THREE.Object3D();
const capacity = 320;
const modelNames = ['wukong', 'bajie', 'wujing'].flatMap(name => [1, 2, 3].map(stage => `${name}_${stage}`));
modelNames.push('dragon_1', 'tang_1', 'nezha_1', 'bull', 'boar', 'fish', 'bullking',
  'village_terrain', 'village_inn', 'village_cottage', 'village_tree', 'village_boat', 'village_mountain', 'village_bridge',
  'soldier_staff', 'soldier_rake', 'soldier_wand');
async function loadModel(name) {
  const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}assets/models/${name}.glb?v=village-1`);
  gltf.scene.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(gltf.scene);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const parts = [];
  gltf.scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    geometry.translate(-center.x, -center.y, -center.z);
    geometry.scale(1 / size.y, 1 / size.y, 1 / size.y);
    const instances = new THREE.InstancedMesh(geometry, fableMaterial(mesh.material), capacity);
    instances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    instances.frustumCulled = false;
    instances.castShadow = true;
    instances.receiveShadow = true;
    instances.count = 0;
    scene.add(instances);
    parts.push(instances);
  });
  if (!parts.length) throw new Error(`Missing model: ${name}`);
  pools.set(name, { parts, used: 0, ratio: size.x / size.y, depthRatio: size.z / size.y });
}

// Soft contact shadows are screen-facing ellipses, shared by every model.
const shadowTextureCanvas = document.createElement('canvas');
shadowTextureCanvas.width = shadowTextureCanvas.height = 64;
const shadowContext = shadowTextureCanvas.getContext('2d');
const gradient = shadowContext.createRadialGradient(32, 32, 2, 32, 32, 32);
gradient.addColorStop(0, '#304d5360');
gradient.addColorStop(1, '#304d5300');
shadowContext.fillStyle = gradient;
shadowContext.fillRect(0, 0, 64, 64);
const shadowTexture = new THREE.CanvasTexture(shadowTextureCanvas);
const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1),
  new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }), capacity);
shadows.frustumCulled = false;
shadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(shadows);
let shadowCount = 0;

function stamp(name, x, y, size, rotation = 0, shadow = true, z = 10, tilt = .12, depthScale = 1) {
  const pool = pools.get(name);
  if (!pool || pool.used >= capacity) return;
  transform.position.set(x - width / 2, height / 2 - y, z);
  transform.rotation.set(tilt, rotation, 0);
  transform.scale.set(size, size, size * depthScale);
  transform.updateMatrix();
  pool.parts.forEach(mesh => mesh.setMatrixAt(pool.used, transform.matrix));
  pool.used++;
  if (shadow && shadowCount < capacity) {
    transform.position.set(x - width / 2, height / 2 - y - size * .47, z - size);
    transform.rotation.set(0, 0, 0);
    transform.scale.set(size * .85, size * .22, 1);
    transform.updateMatrix();
    shadows.setMatrixAt(shadowCount++, transform.matrix);
  }
}

const popLayer = document.querySelector('#pop-layer');
let hits = 0, lastHit = 0;
function burst(element, large = false) {
  if (reducedMotion || popLayer.childElementCount > 70) return;
  const rect = element.getBoundingClientRect();
  const clip = document.querySelector('#fortress-blocks-1').getBoundingClientRect();
  if (element.classList.contains('enemy-cell') && rect.bottom < clip.top) return;
  const x = rect.left - gameRect.left + rect.width / 2;
  const y = rect.top - gameRect.top + rect.height / 2;
  if (x < 0 || y < 0 || y > height) return;
  const node = document.createElement('span');
  node.className = 'pop-burst';
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  node.style.background = heroes[element.dataset.type]?.color || '#ffc847';
  node.textContent = large ? '破！' : '✦';
  popLayer.append(node);
  setTimeout(() => node.remove(), 500);
  for (let i = 0; i < 4; i++) {
    const dot = document.createElement('i');
    dot.className = 'pop-dot';
    dot.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(i * 1.57 + .4) * 32}px;--dy:${Math.sin(i * 1.57 + .4) * 32}px;background:${i % 2 ? '#f56360' : '#ffc847'}`;
    popLayer.append(dot);
    setTimeout(() => dot.remove(), 550);
  }
  const now = performance.now();
  hits = now - lastHit < 1400 ? hits + 1 : 1;
  lastHit = now;
  if (hits % 5 === 0 || large) {
    const word = document.createElement('span');
    word.className = 'pop-word';
    word.textContent = large ? '破阵！' : `妙！ ×${hits}`;
    word.style.cssText = `left:${Math.max(55, Math.min(width - 55, x))}px;top:${y - 12}px`;
    popLayer.append(word);
    setTimeout(() => word.remove(), 750);
  }
}
new MutationObserver(records => {
  for (const record of records) {
    const el = record.target;
    const dyingClass = el.id === 'boss' ? 'boss-dying' : 'enemy-dying';
    if (el.classList.contains(dyingClass) && !(record.oldValue || '').includes(dyingClass)) burst(el, el.id === 'boss');
  }
}).observe(document.querySelector('#fortress'), { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['class'] });

function refreshLabels() {
  const state = window.loopState();
  document.querySelector('#chapter-label').textContent = `第 ${String(state.level).padStart(2, '0')} 回 · ${chapters[state.level - 1]}`;
  document.querySelector('#evolution-label').textContent = `${stages[state.stage - 1]} · ${['I', 'II', 'III'][state.stage - 1]}`;
  document.querySelector('#enemy-counter').textContent = `妖阵 ${state.remaining} / ${state.enemyCount}`;
  document.querySelector('#boss-counter').textContent = `牛魔王 · ${state.bossHp} 灵核`;
  document.querySelectorAll('.bottom-shape').forEach(el => {
    const info = soldiers[el.dataset.type];
    if (info && el.getAttribute('aria-label') !== info.name) el.setAttribute('aria-label', info.name);
    el.setAttribute('aria-disabled', String(el.classList.contains('locked')));
  });
  document.querySelectorAll('.slot').forEach((el, i) => {
    const info = soldiers[el.querySelector('[data-soldier]')?.dataset.soldier];
    el.setAttribute('aria-label', info ? `${info.name}，再次出战` : `待命席 ${i + 1}，空`);
  });
}
window.addEventListener('journey-level', () => {
  hits = 0;
  popLayer.replaceChildren();
  refreshLabels();
});

let labelTick = 0;
let previousFrame = performance.now();
let invocation = null;
window.addEventListener('journey-skill', event => {
  invocation = { ...event.detail, age: 0 };
  const banner = document.querySelector('#skill-banner');
  banner.textContent = `${SKILLS[event.detail.id].name} · ${event.detail.title}`;
  banner.classList.add('visible');
});
window.addEventListener('journey-level', () => {
  invocation = null;
  document.querySelector('#skill-banner').classList.remove('visible');
});
let ready = false;
let lost = false;
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  lost = true;
  if (game.dataset.screen === 'battle') window.togglePause();
  assetStatus.hidden = false;
  assetStatus.textContent = '3D 画面正在恢复…';
});
canvas.addEventListener('webglcontextrestored', () => { lost = false; assetStatus.hidden = true; });

function draw(time) {
  requestAnimationFrame(draw);
  if (!ready || document.hidden || lost) return;
  const screen = game.dataset.screen || 'start-screen';
  const state = window.loopState();
  const motion = reducedMotion || state.paused ? 0 : time / 1000;
  const delta = (time - previousFrame) / 1000;
  previousFrame = time;
  effects.update(delta, screen === 'battle', state.paused);
  if (invocation && screen === 'battle' && !state.paused) {
    invocation.age += Math.min(.05, delta);
    if (invocation.age > 1) { invocation = null; document.querySelector('#skill-banner').classList.remove('visible'); }
  }
  pools.forEach(pool => { pool.used = 0; });
  shadowCount = 0;
  gameRect = game.getBoundingClientRect();
  if (screen === 'start-screen') {
    const rect = showcase.getBoundingClientRect();
    const cx = rect.left - gameRect.left + rect.width / 2;
    const cy = rect.top - gameRect.top + rect.height * .49;
    const size = Math.min(270, rect.height * .92);
    const selected = heroes[previewHero];
    const special = ['dragon', 'tang', 'nezha'].includes(selected.model);
    stamp('village_inn', cx + size * .40, cy + size * .27, size * .52, -.45, true, -150, .25);
    stamp('village_tree', cx - size * .47, cy + size * .06, size * .65, -.2, true, -180, .2);
    stamp(`${selected.model}_${special ? 1 : previewStage}`, cx, cy + Math.sin(motion * 2) * 2, size,
      showcaseRotation + Math.sin(motion * .7) * .06, true, 100);
  } else if (screen === 'battle' || screen === 'tutorial-screen' || screen === 'pause-screen') {
    // Modal screens intentionally cover the battle, keeping text unobstructed.
    if (screen === 'battle') drawBattle(motion, state);
  }
  pools.forEach(pool => {
    pool.parts.forEach(mesh => {
      mesh.count = pool.used;
      if (pool.used) mesh.instanceMatrix.needsUpdate = true;
    });
  });
  shadows.count = shadowCount;
  shadows.instanceMatrix.needsUpdate = true;
  cinematic.render(scene, camera, screen === 'start-screen');
  if (time - labelTick > 150) { refreshLabels(); labelTick = time; }
}

function drawBattle(time, state) {
  const fortress = document.querySelector('#fortress-grid').getBoundingClientRect();
  const center = fortress.left - gameRect.left + fortress.width / 2;
  const scaleY = fortress.height / 340;
  const clip = document.querySelector('#fortress-blocks-1').getBoundingClientRect();
  const fieldY = clip.top - gameRect.top + clip.height / 2;
  const terrain = pools.get('village_terrain');
  const terrainSize = Math.min(width + 20, 430) / terrain.ratio;
  const terrainDepth = (clip.height + 65) / (terrainSize * terrain.depthRatio * Math.sin(.95));
  stamp('village_terrain', center, fieldY + 5, terrainSize, 0, false, -155, .95, terrainDepth);
  stamp('village_mountain', width - 35, fortress.top - gameRect.top + 28, 120 * Math.max(.6, scaleY), -.3, false, -320, .25);
  const road = document.querySelector('#conveyor-wrapper').getBoundingClientRect();
  stamp('village_bridge', road.left - gameRect.left + road.width / 2,
    road.top - gameRect.top + road.height * .68, road.width / pools.get('village_bridge').ratio,
    0, false, -35, .95);
  stamp('village_tree', 19, clip.top - gameRect.top + 20, 90 * Math.max(.65, scaleY), .35, true, -140, .28);
  stamp('village_tree', width - 15, fieldY + 30, 80 * Math.max(.65, scaleY), -.35, true, -60, .28);
  stamp('village_boat', width - 30, road.top - gameRect.top - 22 + Math.sin(time) * 1.2, 40 / pools.get('village_boat').ratio, -.45, false, -80, .95);
  stamp('village_inn', center - 35, fortress.top - gameRect.top + 43 * scaleY, 112 * Math.max(.58, scaleY), -.40, true, -140, .3);
  stamp('village_cottage', width - 45, clip.top - gameRect.top - 20, 56 * Math.max(.60, scaleY), .25, true, -150, .3);
  const boss = document.querySelector('#boss');
  if (boss && !boss.classList.contains('boss-dying')) {
    stamp('bullking', center + 53, fortress.top - gameRect.top + 72 * scaleY,
      54 * Math.max(.6, scaleY) + Math.sin(time * 2) * .5, -.20, true, -30, .25);
  }
  document.querySelectorAll('.enemy-cell').forEach((el, i) => {
    if (el.classList.contains('enemy-dying')) return;
    const rect = el.getBoundingClientRect();
    if (rect.bottom < clip.top + 5 || rect.top >= clip.bottom) return;
    // Crop arriving rows by scaling their appearance at the top of the cloud bank.
    const visibility = Math.min(1, Math.max(0, (rect.bottom - clip.top) / rect.height));
    const x = rect.left - gameRect.left + rect.width / 2;
    const y = rect.top - gameRect.top + rect.height / 2;
    stamp(demons[el.dataset.type], x, y + Math.sin(time * 2 + i) * .6,
      34 * Math.min(1, scaleY + .13) * visibility, -.18 + Math.sin(time + i) * .025, true, -100 + (y - fieldY) * .6, .25);
  });
  // Actual Blender meshes also render in the launch animation, standby slots and picker.
  document.querySelectorAll('.shape').forEach(el => {
    const type = el.dataset.soldier;
    const info = soldiers[type];
    if (!info) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom < gameRect.top || rect.top > gameRect.bottom) return;
    const moving = el.closest('#conveyor-items');
    const size = Math.min(rect.width, rect.height) * (moving ? 1.08 : 1.03);
    stamp(info.model, rect.left - gameRect.left + rect.width / 2,
      rect.top - gameRect.top + rect.height / 2 - (moving ? 5 + Math.sin(time * 10) * 1.1 : 0),
      size, moving ? -.22 : -.10, false, 45, .18);
  });
  document.querySelectorAll('.skill-portrait').forEach(el => {
    const info = heroes[el.dataset.hero];
    const rect = el.getBoundingClientRect();
    const special = ['dragon', 'tang', 'nezha'].includes(info.model);
    stamp(`${info.model}_${special ? 1 : state.stage}`, rect.left - gameRect.left + rect.width / 2,
      rect.top - gameRect.top + rect.height / 2, Math.min(rect.width, rect.height) * 1.07, -.1, false, 45);
  });
  if (invocation) {
    const special = ['dragon', 'tang', 'nezha'].includes(invocation.id);
    const pulse = Math.min(1, invocation.age * 8, (1 - invocation.age) * 5);
    stamp(`${invocation.id}_${special ? 1 : state.stage}`, width * .22,
      fortress.top - gameRect.top + 52 * scaleY, 80 * pulse, -.15, false, 200);
  }
}

async function boot() {
  try {
    await Promise.all(modelNames.map(loadModel));
    ready = true;
    game.classList.add('models-ready');
    game.dataset.modelsReady = 'true';
    assetStatus.hidden = true;
    startButton.disabled = false;
  } catch (error) {
    console.error('Model loading failed', error);
    assetStatus.replaceChildren(document.createTextNode('模型加载失败，请检查连接后重试。 '));
    const retry = document.createElement('button');
    retry.textContent = '重新加载';
    retry.onclick = () => location.reload();
    assetStatus.append(retry);
  }
}
boot();
requestAnimationFrame(draw);
