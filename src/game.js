import { WestwardRoad } from './road.js';

// Combat retains the original three-color matching, ammunition and 11 chapters.
const TYPES = ['square', 'triangle', 'circle'];
const AMMO = [8, 12, 20];
const AMMO_CAP = 20;
const SPIRIT_MAX = 100;
const STARTING_SPIRIT = 30;
const LEVELS = [
  [2, 36, 35], [2, 46, 60], [2, 59, 90], [3, 65, 110], [3, 72, 130],
  [4, 78, 150], [4, 85, 170], [5, 88, 190], [5, 92, 210], [6, 96, 230], [7, 100, 250],
];
export const SKILLS = {
  wukong: { name: '悟空', title: '如意金箍', description: '横扫最前排', cost: 24, element: 'square', damage: 2 },
  bajie: { name: '八戒', title: '九齿撼地', description: '清除 3×3 妖阵', cost: 18, element: 'triangle', damage: 1 },
  wujing: { name: '沙僧', title: '流沙潮涌', description: '冲刷一列妖怪', cost: 24, element: 'circle', damage: 1 },
  dragon: { name: '白龙', title: '龙息护送', description: '路上全体弹量 +6', cost: 16, element: 'hexagon', refill: 6 },
  nezha: { name: '哪吒', title: '三昧真火', description: '焚尽 5×3 妖阵', cost: 40, element: 'black', damage: 3 },
  tang: { name: '唐僧', title: '莲华归元', description: '待命全体弹量 +8', cost: 14, element: 'purple', refill: 8 },
};
const game = document.querySelector('#game');
const $ = selector => document.querySelector(selector);
let unlocked = Math.max(1, Math.min(11, parseInt(localStorage.getItem('loop_unlocked') || '1') || 1));
let level = 1, bossHp = 2, enemyCount = 35;
let gameOver = true, paused = false, finishing = false, spirit = STARTING_SPIRIT, casting = false;
let road = new WestwardRoad();
let standby = Array(5).fill(null);
let columns = Array.from({ length: 7 }, () => []);
let raf = null, lastFrame = null, elapsed = 0, lastTimer = 0, lastPick = -Infinity;
const tasks = new Set();

function arm(task) {
  task.started = performance.now();
  task.id = setTimeout(() => { tasks.delete(task); task.callback(); }, task.remaining);
}
function delay(callback, duration) {
  const task = { callback, remaining: duration, started: performance.now(), id: null };
  tasks.add(task);
  if (!paused) arm(task);
}
function freezeTasks() {
  tasks.forEach(task => {
    clearTimeout(task.id);
    task.remaining = Math.max(0, task.remaining - (performance.now() - task.started));
  });
}
function clearTasks() { tasks.forEach(task => clearTimeout(task.id)); tasks.clear(); }
function emit(name, detail) { window.dispatchEvent(new CustomEvent(name, { detail })); }
function center(el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
function sound(type, freq = 587.33) { window.journeyAudio?.tone({ type: 'sine', freq, gain: .07, duration: type === 'hit' ? .12 : .07 }); }
function timeText(ms) { const sec = Math.floor(ms / 1000); return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; }
function inBattle() { return !gameOver && !paused && !finishing && game.dataset.screen === 'battle'; }
function randomAmmo() { return AMMO[Math.floor(Math.random() * AMMO.length)]; }
function say(text) { $('#battle-message').textContent = text; }

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(el => el.classList.toggle('show', el.id === id));
  game.dataset.screen = id || 'battle';
  emit('journey-screen', id);
}

function shape(type, size, bullets) {
  const wrap = document.createElement('div');
  wrap.className = 'soldier-wrap';
  const model = document.createElement('div');
  model.className = 'shape soldier-shape';
  model.dataset.soldier = type;
  model.style.cssText = `width:${size}px;height:${size}px`;
  const badge = document.createElement('span');
  badge.className = 'bullet-badge'; badge.textContent = bullets;
  wrap.append(model, badge);
  return wrap;
}

function renderSupply(button, type) {
  button.dataset.type = type;
  button.dataset.bullets = randomAmmo();
  button.replaceChildren(shape(type, 52, button.dataset.bullets));
}

function alive() { return columns.flat().filter(el => !el.dataset.dead); }
function visibleTargets() { return alive().filter(el => Number(el.dataset.depth) < 6 && !el.dataset.reserved); }
function hasMatch(type) {
  const enemies = alive();
  return enemies.length ? enemies.some(el => Number(el.dataset.depth) === 0 && el.dataset.type === type) : !!$('#boss:not([data-dead])');
}
function targetFor(unit) {
  if (!alive().length) return $('#boss:not([data-dead]):not([data-reserved])');
  const lane = $('#conveyor-wrapper').getBoundingClientRect();
  const x = lane.left + unit.x + 16;
  return visibleTargets().find(el => el.dataset.type === unit.type && Number(el.dataset.depth) === 0 && Math.abs(center(el).x - x) < 25);
}

function reposition(col) {
  columns[col] = columns[col].filter(el => !el.dataset.dead);
  columns[col].forEach((el, index, stack) => {
    const depth = stack.length - 1 - index;
    el.dataset.depth = depth;
    el.style.top = `${(5 - depth) * 40}px`;
  });
}

function createEnemies(count) {
  const container = $('#fortress-blocks-1');
  container.replaceChildren();
  columns = Array.from({ length: 7 }, () => []);
  for (let i = 0; i < count; i++) {
    const col = i % 7;
    const el = document.createElement('div');
    el.className = 'enemy enemy-cell';
    el.dataset.type = TYPES[Math.floor(Math.random() * 3)];
    el.dataset.col = col; el.dataset.id = `enemy-${i}`;
    el.style.left = `${col * 40}px`;
    container.append(el); columns[col].push(el);
  }
  // Keep the opening front row diverse while retaining random formations.
  for (let col = 0; col < 3; col++) columns[col].at(-1).dataset.type = TYPES[col];
  columns.forEach((_, col) => reposition(col));
  const boss = document.createElement('div');
  boss.id = 'boss'; boss.className = 'enemy fortress-circle'; boss.dataset.type = 'boss';
  $('#fortress-interior').replaceChildren(boss);
}

function gainSpirit(amount) { spirit = Math.min(SPIRIT_MAX, spirit + amount); updateSkills(); }
function impact(el, type, skill = false) {
  if (el.classList.contains('enemy-cell') && Number(el.dataset.depth) >= 6) return;
  emit('journey-impact', { type, at: center(el), boss: el.id === 'boss', soldier: !skill });
}

function hitEnemy(el, attack = { type: 'square' }) {
  if (gameOver || !el?.isConnected || el.dataset.dead) return false;
  delete el.dataset.reserved;
  impact(el, attack.type, attack.skill);
  if (el.id === 'boss') {
    bossHp = Math.max(0, bossHp - (attack.damage || 1));
    if (bossHp) {
      el.classList.add('boss-hit');
      delay(() => el.classList.remove('boss-hit'), 180);
      return true;
    }
    el.dataset.dead = '1'; el.classList.add('boss-dying');
    // The final hit wins immediately; returning soldiers cannot fill standby and
    // steal the victory while the short boss disappearance is still playing.
    finishing = true; stopLoop(); updateControls(); updateSkills();
    sound('hit', 1174.66);
    delay(() => { el.remove(); triggerVictory(); }, 450);
    return true;
  }
  el.dataset.dead = '1';
  el.classList.add('enemy-dying');
  gainSpirit(attack.skill ? 1 : 3);
  sound('hit', [587.33, 698.46, 880][TYPES.indexOf(el.dataset.type)]);
  delay(() => {
    el.remove(); reposition(Number(el.dataset.col));
    if (!alive().length) say('妖阵已破 · 小兵将自动攻击牛魔王');
    updateSkills();
  }, 260);
  return true;
}

function fire(unit, target) {
  unit.shooting = true; unit.bullets--;
  target.dataset.reserved = '1';
  const from = center(unit.el.querySelector('.shape'));
  const to = center(target);
  const duration = Math.max(100, Math.hypot(from.x - to.x, from.y - to.y) / 500 * 1000);
  emit('journey-attack', { type: unit.type, from, to, duration, soldier: true });
  window.journeyAudio?.tone({ type: 'triangle', freq: 880, endFreq: 440, gain: .035, duration: .07 });
  delay(() => {
    hitEnemy(target, { type: unit.type });
    unit.shooting = false;
  }, duration);
}

function requestDeployment(type, bullets) {
  if (!inBattle() || !road.available || !TYPES.includes(type)) {
    if (inBattle()) say('西行路已满 · 等待空位后再出兵');
    return false;
  }
  const unit = road.enqueue(type, bullets);
  if (!unit) return false;
  sound('click');
  say(road.queue.length ? `已候路 ${road.queue.length} 队 · 按间距依次入场` : '小兵出发 · 同色自动攻击');
  updateControls();
  return true;
}

function onBottomClick(button) {
  if (performance.now() - lastPick < 180 || !inBattle()) return;
  const type = button.dataset.type, ammo = Number(button.dataset.bullets);
  if (!requestDeployment(type, ammo)) return;
  lastPick = performance.now();
  const options = TYPES.filter(value => value !== type);
  renderSupply(button, options[Math.floor(Math.random() * options.length)]);
}

function onUiSlotClick(slot) {
  const index = Number(slot.dataset.index);
  const unit = standby[index];
  if (!unit || !requestDeployment(unit.type, unit.bullets)) return;
  standby[index] = null;
  renderStandby();
}

function renderStandby() {
  document.querySelectorAll('.slot').forEach((slot, index) => {
    const unit = standby[index];
    slot.replaceChildren(); slot.classList.toggle('has-item', !!unit);
    if (unit) slot.append(shape(unit.type, 32, unit.bullets));
  });
  updateSkills();
}

function dropToUiSlot(type, bullets) {
  if (gameOver || !TYPES.includes(type)) return;
  const index = standby.indexOf(null);
  if (index < 0) { triggerDefeat(); return; }
  standby[index] = { type, bullets };
  renderStandby();
  if (standby.every(Boolean)) delay(() => { if (standby.every(Boolean)) triggerDefeat(); }, 400);
}

function removeUnit(unit, returnToStandby = false) {
  road.remove(unit.id); unit.el?.remove();
  if (returnToStandby) dropToUiSlot(unit.type, unit.bullets);
}

function drawUnits() {
  road.units.forEach(unit => {
    if (!unit.el) {
      unit.el = shape(unit.type, 32, unit.bullets);
      unit.el.classList.add('conveyor-item-wrap');
      unit.el.dataset.unitId = unit.id;
      unit.el.dataset.type = unit.type;
      $('#conveyor-items').append(unit.el);
    }
    unit.el.style.left = `${unit.x}px`;
    unit.el.querySelector('.bullet-badge').textContent = unit.bullets;
  });
}

function frame(timestamp) {
  raf = null;
  if (!inBattle()) return;
  const dt = lastFrame === null ? 0 : Math.min(.05, (timestamp - lastFrame) / 1000);
  lastFrame = timestamp; elapsed += dt * 1000;
  road.advance(dt);
  drawUnits();
  road.units.forEach(unit => {
    if (unit.shooting) return;
    if (!unit.bullets) { removeUnit(unit); return; }
    if (!hasMatch(unit.type)) { removeUnit(unit, true); return; }
    const target = targetFor(unit);
    if (target) fire(unit, target);
  });
  if (timestamp - lastTimer > 100) {
    $('#game-timer').textContent = timeText(elapsed);
    updateControls(); updateSkills(); lastTimer = timestamp;
  }
  if (!gameOver) raf = requestAnimationFrame(frame);
}
function startLoop() { lastFrame = null; if (raf === null) raf = requestAnimationFrame(frame); }
function stopLoop() { if (raf !== null) cancelAnimationFrame(raf); raf = null; }

function skillTargets(id) {
  if (id === 'dragon') return road.units.filter(unit => unit.bullets < AMMO_CAP);
  if (id === 'tang') return standby.filter(unit => unit && unit.bullets < AMMO_CAP);
  const visible = visibleTargets();
  if (!alive().length) {
    const boss = $('#boss:not([data-dead]):not([data-reserved])');
    return boss ? [boss] : [];
  }
  if (!visible.length) return [];
  if (id === 'wukong') return visible.filter(el => Number(el.dataset.depth) === 0);
  if (id === 'wujing') {
    const candidates = columns.map((_, col) => visible.filter(el => Number(el.dataset.col) === col));
    return candidates.sort((a, b) => b.length - a.length)[0];
  }
  const radius = id === 'nezha' ? 2 : 1;
  const candidates = Array.from({ length: 7 }, (_, col) => visible.filter(el => Number(el.dataset.depth) <= 2 && Math.abs(Number(el.dataset.col) - col) <= radius));
  return candidates.sort((a, b) => b.length - a.length)[0];
}

function castSkill(id) {
  const skill = SKILLS[id];
  if (!skill || !inBattle() || casting || spirit < skill.cost) return false;
  const targets = skillTargets(id);
  if (!targets.length) { say('暂时没有适合的目标 · 灵力未消耗'); return false; }
  // Atomic spend and reservation prevent double-clicks and duplicate kill rewards.
  spirit -= skill.cost; casting = true;
  const button = $(`[data-skill="${id}"]`);
  const from = center(button);
  emit('journey-skill', { id, type: skill.element, title: skill.title, support: !!skill.refill });
  window.journeyAudio?.attack(skill.element);
  say(`${skill.name} · ${skill.title}${skill.refill ? `：弹量 +${skill.refill}` : `：锁定 ${targets.length} 个目标`}`);
  if (skill.refill) {
    targets.forEach(unit => { unit.bullets = Math.min(AMMO_CAP, unit.bullets + skill.refill); });
    if (id === 'tang') renderStandby();
    const elements = id === 'dragon' ? targets.map(unit => unit.el) : [...document.querySelectorAll('.slot.has-item')];
    elements.filter(Boolean).forEach(el => {
      emit('journey-attack', { type: skill.element, from, to: center(el), duration: 350 });
      delay(() => emit('journey-impact', { type: skill.element, at: center(el), support: true }), 350);
    });
    drawUnits();
  } else {
    targets.forEach(el => {
      el.dataset.reserved = '1';
      emit('journey-attack', { type: skill.element, from, to: center(el), duration: 420 });
    });
    delay(() => targets.forEach(el => hitEnemy(el, { type: skill.element, skill: true, damage: skill.damage })), 420);
  }
  delay(() => { casting = false; updateSkills(); }, 700);
  updateSkills();
  return true;
}

function updateControls() {
  const blocked = !inBattle() || !road.available;
  document.querySelectorAll('#bottom-shapes .bottom-shape').forEach(button => {
    button.classList.toggle('locked', blocked);
    button.setAttribute('aria-disabled', String(blocked));
  });
  document.querySelectorAll('.slot').forEach(slot => slot.setAttribute('aria-disabled', String(blocked || !standby[Number(slot.dataset.index)])));
  $('#road-status').textContent = `${road.units.length}/${road.capacity} 在途${road.queue.length ? ` · ${road.queue.length} 候路` : ''}${road.available ? '' : ' · 等待空位'}`;
  if (!road.queue.length && $('#battle-message').textContent.startsWith('已候路')) say('小兵正在西行 · 点击六圣释放神通');
  if (road.available && $('#battle-message').textContent.startsWith('西行路已满')) say('西行路已有空位 · 可以继续出兵');
}
function updateSkills() {
  $('#spirit-value').textContent = spirit;
  $('#spirit-fill').style.width = `${spirit}%`;
  $('#spirit-meter').setAttribute('aria-valuenow', String(spirit));
  Object.entries(SKILLS).forEach(([id, skill]) => {
    const button = $(`[data-skill="${id}"]`);
    const targets = skillTargets(id).length;
    button.disabled = !inBattle() || casting || spirit < skill.cost || !targets;
    button.title = `${skill.title} · ${skill.description} · 消耗 ${skill.cost} 灵力${spirit < skill.cost ? '（灵力不足）' : !targets ? '（暂无目标）' : ''}`;
    button.setAttribute('aria-label', button.title);
  });
}

function startLevel(nextLevel) {
  if (!LEVELS[nextLevel - 1] || nextLevel > unlocked) return;
  stopLoop(); clearTasks(); paused = false; gameOver = false; casting = false; finishing = false;
  level = nextLevel; elapsed = 0; lastPick = -Infinity;
  const [hp, speed, count] = LEVELS[level - 1];
  bossHp = hp; enemyCount = count; spirit = STARTING_SPIRIT;
  road = new WestwardRoad({ width: $('#conveyor-wrapper').clientWidth || 304, speed });
  standby = Array(5).fill(null);
  $('#conveyor-items').replaceChildren();
  renderStandby(); createEnemies(count);
  document.querySelectorAll('#bottom-shapes .bottom-shape').forEach((button, i) => renderSupply(button, ['triangle', 'square', 'circle', 'circle'][i]));
  $('#game-timer').classList.add('visible'); $('#pause-btn').classList.add('visible');
  $('#game-timer').textContent = '00:00';
  say('派出三色小兵 · 击败妖怪积累灵力');
  showScreen(level === 1 ? 'tutorial-screen' : null);
  emit('journey-level', level);
  updateControls(); updateSkills();
  if (level !== 1) startLoop();
}

function closeTutorial() { showScreen(null); updateControls(); updateSkills(); startLoop(); }
function togglePause() {
  if (gameOver || finishing || (game.dataset.screen !== 'battle' && !paused)) return;
  paused = !paused;
  if (paused) { stopLoop(); freezeTasks(); showScreen('pause-screen'); }
  else { tasks.forEach(arm); showScreen(null); startLoop(); }
  updateControls(); updateSkills();
}
function leaveGame() {
  stopLoop(); clearTasks(); gameOver = true; paused = false; casting = false; finishing = false;
  $('#pause-btn').classList.remove('visible'); $('#game-timer').classList.remove('visible');
}
function showLevelSelect() {
  leaveGame();
  document.querySelectorAll('.level-card').forEach((card, i) => {
    card.classList.toggle('locked', i + 1 > unlocked);
    card.setAttribute('aria-disabled', String(i + 1 > unlocked));
    card.querySelector('.level-stars').textContent = localStorage.getItem(`loop_clear_${i + 1}`) ? '★★★' : '☆☆☆';
  });
  showScreen('level-screen');
}
function backToHome() { leaveGame(); showScreen('start-screen'); }
function triggerDefeat() {
  if (gameOver || finishing) return;
  leaveGame(); sound('hit', 196);
  showScreen('defeat-screen');
}
function triggerVictory() {
  if (gameOver) return;
  const bestKey = `loop_best_${level}`;
  const best = Number(localStorage.getItem(bestKey)) || Infinity;
  localStorage.setItem(bestKey, String(Math.min(best, elapsed)));
  localStorage.setItem(`loop_clear_${level}`, '1');
  unlocked = Math.max(unlocked, Math.min(11, level + 1));
  localStorage.setItem('loop_unlocked', String(unlocked));
  $('#victory-level-num').textContent = level;
  $('#victory-time').textContent = timeText(elapsed);
  $('#victory-best').textContent = `最佳记录 ${timeText(Math.min(best, elapsed))}`;
  const reward = $('#victory-reward');
  reward.hidden = level !== 3 && level !== 7;
  $('#victory-reward-desc').textContent = level === 3 ? '神将形态已觉醒 · 西游神通换上锦绣新装' : '法相形态已觉醒 · 翎羽流光，法相圆满';
  leaveGame(); showScreen(level === 11 ? 'clear-screen' : 'victory-screen');
}

for (let i = 1; i <= 11; i++) {
  const card = document.createElement('div');
  card.id = `lcard-${i}`; card.className = 'level-card';
  card.innerHTML = `<div class="level-num">${i}</div><div class="level-info"><div class="level-name">第 ${i} 回</div><div class="level-desc"></div></div><div class="level-stars">☆☆☆</div>`;
  card.onclick = () => startLevel(i);
  $('#level-cards').append(card);
}
document.querySelectorAll('#bottom-shapes .bottom-shape').forEach(button => { button.onclick = () => onBottomClick(button); });
document.querySelectorAll('.slot').forEach(slot => { slot.onclick = () => onUiSlotClick(slot); });
document.querySelectorAll('[data-skill]').forEach(button => { button.onclick = () => castSkill(button.dataset.skill); });
document.addEventListener('visibilitychange', () => { if (document.hidden && inBattle()) togglePause(); });
Object.assign(window, { showScreen, showLevelSelect, startLevel, backToHome, closeTutorial, togglePause,
  pauseToLevels: showLevelSelect, startNextLevel: () => startLevel(level + 1),
  castSkill, hitEnemy, dropToUiSlot, placeOnConveyor: requestDeployment,
  loopState: () => ({ level, unlocked, bossHp, enemyCount, paused, gameOver, finishing,
    remaining: alive().length, spirit, spiritMax: SPIRIT_MAX, casting,
    stage: unlocked >= 8 ? 3 : unlocked >= 4 ? 2 : 1,
    road: { speed: road.speed, length: road.length, spacing: road.spacing, capacity: road.capacity,
      queue: road.queue.map(({ id, type, bullets }) => ({ id, type, bullets })),
      units: road.units.map(({ id, type, bullets, x, laps }) => ({ id, type, bullets, x, laps })) },
    standby: standby.map(unit => unit ? { ...unit } : null),
  }),
});
showScreen('start-screen');
