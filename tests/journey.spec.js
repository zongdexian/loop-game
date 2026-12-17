import { test, expect } from '@playwright/test';

async function load(page, unlocked = 1) {
  await page.addInitScript(value => localStorage.setItem('loop_unlocked', String(value)), unlocked);
  await page.goto('/');
  await expect(page.locator('#game')).toHaveAttribute('data-models-ready', 'true', { timeout: 15000 });
}
async function enter(page, level = 1) {
  await page.click('#btn-start'); await page.click(`#lcard-${level}`);
  if (level === 1) await page.click('#btn-tutorial-start');
  await expect(page.locator('#game')).toHaveAttribute('data-screen', 'battle');
}
function captureErrors(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  return errors;
}

test('village and hero gallery load; heroes exist only in the skill panel during combat', async ({ page }) => {
  const errors = captureErrors(page);
  await load(page, 8);
  await expect(page.locator('#skill-row')).toBeHidden();
  for (const [type, name] of [['square', '孙悟空'], ['triangle', '猪八戒'], ['circle', '沙悟净'], ['hexagon', '白龙马'], ['black', '哪吒'], ['purple', '唐三藏']]) {
    await page.click(`[data-preview-hero="${type}"]`);
    await expect(page.locator('#hero-name')).toHaveText(name);
  }
  await page.click('[data-preview-hero="square"]');
  for (const stage of [1, 2, 3]) {
    await page.click(`[data-stage="${stage}"]`);
    await expect(page.locator(`[data-stage="${stage}"]`)).toHaveAttribute('aria-pressed', 'true');
  }
  await enter(page, 8);
  await expect(page.locator('.skill-button')).toHaveCount(6);
  await expect(page.locator('#bottom-shapes [data-soldier]')).toHaveCount(4);
  await expect(page.locator('#bottom-shapes [data-hero]')).toHaveCount(0);
  await expect(page.locator('#evolution-label')).toContainText('法相');
  expect(errors).toEqual([]);
});

test('soldiers match colors, spend ammo, gain shared spirit, and pause in place', async ({ page }) => {
  const errors = captureErrors(page);
  await load(page); await enter(page);
  await page.evaluate(() => {
    window.attacks = [];
    addEventListener('journey-attack', e => window.attacks.push(e.detail));
  });
  await page.locator('#bottom-shapes [data-type="square"]').click();
  await expect.poll(() => page.evaluate(() => loopState().spirit), { timeout: 12000 }).toBeGreaterThan(30);
  await expect.poll(() => page.evaluate(() => loopState().remaining)).toBeLessThan(35);
  expect(await page.evaluate(() => window.attacks[0].soldier)).toBe(true);
  expect(await page.evaluate(() => loopState().road.speed)).toBe(36);
  await page.click('#pause-btn');
  const frozen = await page.evaluate(() => loopState());
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => loopState());
  expect(after.road).toEqual(frozen.road);
  expect(after.spirit).toBe(frozen.spirit);
  expect(after.remaining).toBe(frozen.remaining);
  await page.click('#btn-resume');
  await expect(page.locator('#game')).toHaveAttribute('data-screen', 'battle');
  expect(errors).toEqual([]);
});

test('Wukong spends once, clears a row, and never joins the road', async ({ page }) => {
  await load(page); await enter(page);
  await page.click('[data-skill="wukong"]');
  expect(await page.evaluate(() => castSkill('wukong'))).toBe(false);
  await expect.poll(() => page.evaluate(() => loopState().remaining)).toBe(28);
  await expect.poll(() => page.evaluate(() => loopState().spirit)).toBe(13); // 30 - 24 + 7 skill kills
  const state = await page.evaluate(() => loopState());
  expect(state.road.units).toHaveLength(0); expect(state.road.queue).toHaveLength(0);
  await expect(page.locator('.conveyor-item-wrap')).toHaveCount(0);
});

test('Bajie clears 3x3; Wujing selects one column; unaffordable skills do not spend', async ({ page }) => {
  await load(page); await enter(page);
  const rejected = await page.evaluate(() => ({ success: castSkill('nezha'), spirit: loopState().spirit }));
  expect(rejected).toEqual({ success: false, spirit: 30 });
  await page.click('[data-skill="bajie"]');
  await expect.poll(() => page.evaluate(() => loopState().remaining)).toBe(26);
  await expect.poll(() => page.evaluate(() => loopState().spirit)).toBe(21);
  await page.evaluate(() => { startLevel(1); closeTutorial(); });
  const before = await page.locator('.enemy-cell').evaluateAll(els => els.map(el => ({ id: el.dataset.id, col: el.dataset.col })));
  await page.click('[data-skill="wujing"]');
  await expect(page.locator('.enemy-cell')).toHaveCount(30);
  const surviving = await page.locator('.enemy-cell').evaluateAll(els => els.map(el => el.dataset.id));
  const removed = before.filter(el => !surviving.includes(el.id));
  expect(removed).toHaveLength(5);
  expect(new Set(removed.map(el => el.col)).size).toBe(1);
  expect((await page.evaluate(() => loopState())).road.units).toHaveLength(0);
});

test('Dragon refills road soldiers; Tang refills standby; no target never costs spirit', async ({ page }) => {
  await load(page); await enter(page);
  const empty = await page.evaluate(() => ({ dragon: castSkill('dragon'), tang: castSkill('tang'), spirit: loopState().spirit }));
  expect(empty).toEqual({ dragon: false, tang: false, spirit: 30 });
  const dragon = await page.evaluate(() => {
    placeOnConveyor('square', 8);
    const before = loopState().road.units[0];
    const cast = castSkill('dragon');
    return { before, cast, state: loopState() };
  });
  expect(dragon.cast).toBe(true); expect(dragon.state.spirit).toBe(14);
  expect(dragon.state.road.units).toHaveLength(1);
  expect(dragon.state.road.units[0].id).toBe(dragon.before.id);
  expect(dragon.state.road.units[0].bullets).toBe(14);
  const tang = await page.evaluate(() => {
    startLevel(1); closeTutorial(); dropToUiSlot('circle', 8);
    return { cast: castSkill('tang'), state: loopState() };
  });
  expect(tang.cast).toBe(true); expect(tang.state.spirit).toBe(16);
  expect(tang.state.standby[0]).toEqual({ type: 'circle', bullets: 16 });
  expect(tang.state.road.units).toHaveLength(0);
});

test('Nezha consumes shared spirit and affects a wider area than Bajie', async ({ page }) => {
  await load(page); await enter(page);
  await page.evaluate(() => {
    [...document.querySelectorAll('.enemy-cell')].slice(0, 4).forEach(el => hitEnemy(el, { type: 'square' }));
  });
  await expect(page.locator('.enemy-cell')).toHaveCount(31);
  expect(await page.evaluate(() => loopState().spirit)).toBe(42);
  await page.click('[data-skill="nezha"]');
  await expect.poll(() => page.evaluate(() => loopState().remaining)).toBe(16);
  expect(await page.evaluate(() => loopState().spirit)).toBe(17); // 42 - 40 + 15
});

test('a full road queues soldiers without consuming a blocked supply card; heroes are rejected', async ({ page }) => {
  await load(page); await enter(page);
  const result = await page.evaluate(() => {
    for (let i = 0; i < 5; i++) placeOnConveyor(['square', 'triangle', 'circle'][i % 3], 20);
    const button = document.querySelector('#bottom-shapes .bottom-shape');
    const before = { type: button.dataset.type, bullets: button.dataset.bullets };
    button.click();
    return { before, after: { type: button.dataset.type, bullets: button.dataset.bullets },
      rejected: placeOnConveyor('black', 99), state: loopState() };
  });
  expect(result.before).toEqual(result.after); expect(result.rejected).toBe(false);
  expect(result.state.road.units.length + result.state.road.queue.length).toBe(5);
  await expect(page.locator('#road-status')).toContainText('等待空位');
});

test('rendered soldier boxes stay separated during actual entry and a complete loop', async ({ page }) => {
  await load(page, 11); await enter(page, 11);
  const observed = await page.evaluate(() => {
    // A deterministic all-gold wave isolates spacing from random standby returns.
    document.querySelectorAll('.enemy-cell').forEach(el => { el.dataset.type = 'square'; });
    for (let i = 0; i < 5; i++) placeOnConveyor('square', 20);
    return new Promise(resolve => {
      const start = performance.now();
      let minimumGap = Infinity, maximumUnits = 0, maximumLaps = 0, samples = 0;
      function sample() {
        const rects = [...document.querySelectorAll('.conveyor-item-wrap .shape')]
          .map(el => el.getBoundingClientRect()).sort((a, b) => a.left - b.left);
        for (let i = 1; i < rects.length; i++) minimumGap = Math.min(minimumGap, rects[i].left - rects[i - 1].right);
        maximumUnits = Math.max(maximumUnits, rects.length);
        maximumLaps = Math.max(maximumLaps, ...loopState().road.units.map(unit => unit.laps));
        samples++;
        if (performance.now() - start < 4600) requestAnimationFrame(sample);
        else resolve({ minimumGap, maximumUnits, maximumLaps, samples });
      }
      requestAnimationFrame(sample);
    });
  });
  expect(observed.maximumUnits).toBe(5);
  expect(observed.minimumGap).toBeGreaterThanOrEqual(19);
  expect(observed.maximumLaps).toBeGreaterThanOrEqual(1);
  expect(observed.samples).toBeGreaterThan(30);
});

test('pausing freezes a pending skill; restarting cancels old targets and queued soldiers', async ({ page }) => {
  await load(page); await enter(page);
  await page.evaluate(() => { placeOnConveyor('square', 20); castSkill('wukong'); togglePause(); });
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => loopState().remaining)).toBe(35);
  expect(await page.evaluate(() => loopState().spirit)).toBe(6);
  await page.click('#btn-to-levels'); await page.click('#lcard-1'); await page.click('#btn-tutorial-start');
  await page.waitForTimeout(700);
  const state = await page.evaluate(() => loopState());
  expect(state.remaining).toBe(35); expect(state.spirit).toBe(30);
  expect(state.road.units).toHaveLength(0); expect(state.road.queue).toHaveLength(0);
  expect(state.casting).toBe(false);
});

test('five-slot defeat, redeployment and victory progression are retained', async ({ page }) => {
  await load(page, 3); await enter(page, 3);
  await page.evaluate(() => dropToUiSlot('square', 8));
  await page.locator('.slot.has-item').click();
  await expect(page.locator('.slot.has-item')).toHaveCount(0);
  await page.evaluate(() => { for (let i = 0; i < 5; i++) dropToUiSlot('circle', 8); });
  await expect(page.locator('#defeat-screen')).toBeVisible();
  await page.click('#btn-retry');
  expect((await page.evaluate(() => loopState())).standby.every(unit => unit === null)).toBe(true);
  await page.evaluate(() => hitEnemy(document.querySelector('#boss'), { type: 'square', damage: 99 }));
  await expect(page.locator('#victory-screen')).toBeVisible();
  await expect(page.locator('#victory-reward-desc')).toContainText('神将');
  expect(await page.evaluate(() => localStorage.getItem('loop_unlocked'))).toBe('4');
  await page.click('#btn-next-level');
  await expect(page.locator('#evolution-label')).toContainText('神将');
});

test('music starts after a gesture and mute persists', async ({ page }) => {
  await load(page); await page.click('[data-stage="2"]');
  await expect.poll(() => page.evaluate(() => window.journeyAudio.ctx?.state)).toBe('running');
  await page.click('#sound-toggle'); await page.reload();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('the final boss hit wins over a pending full-standby defeat timer', async ({ page }) => {
  await load(page); await enter(page);
  await page.evaluate(() => {
    for (let i = 0; i < 5; i++) dropToUiSlot('circle', 8);
    hitEnemy(document.querySelector('#boss'), { type: 'square', damage: 99 });
  });
  expect(await page.evaluate(() => loopState().finishing)).toBe(true);
  await expect(page.locator('#victory-screen')).toBeVisible();
  await expect(page.locator('#defeat-screen')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('loop_unlocked'))).toBe('2');
});

test('four iPhone sizes fit the road, standby, supplies and all six skills', async ({ page }) => {
  await load(page, 11);
  for (const size of [{ width: 320, height: 568 }, { width: 375, height: 667 }, { width: 390, height: 844 }, { width: 430, height: 932 }]) {
    await page.setViewportSize(size); await page.evaluate(() => backToHome());
    await expect(page.locator('#skill-row')).toBeHidden();
    const button = await page.locator('#btn-start').boundingBox();
    expect(button.y + button.height).toBeLessThanOrEqual(size.height);
    await enter(page, 11);
    for (const selector of ['#bottom-section', '#slots-row', '#conveyor-wrapper', '#skill-row']) {
      const r = await page.locator(selector).boundingBox();
      expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x + r.width).toBeLessThanOrEqual(size.width + 1);
      expect(r.y + r.height).toBeLessThanOrEqual(size.height);
    }
    const standby = await page.locator('#slots-row').boundingBox();
    const picker = await page.locator('#bottom-section').boundingBox();
    expect(standby.y + standby.height).toBeLessThanOrEqual(picker.y - 12);
    await page.screenshot({ path: `test-results/village-${size.width}.png` });
  }
});
