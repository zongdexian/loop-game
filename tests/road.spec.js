import { test, expect } from '@playwright/test';
import { WestwardRoad } from '../src/road.js';

function assertSpacing(road) {
  const xs = road.units.map(unit => unit.x).sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(road.spacing - 1e-7);
  if (xs.length > 1) expect(road.length - xs.at(-1) + xs[0]).toBeGreaterThanOrEqual(road.spacing - 1e-7);
  expect(road.count).toBeLessThanOrEqual(road.capacity);
  expect(new Set(road.units.map(unit => unit.id)).size).toBe(road.units.length);
}

test('all occupied route slots remain separated through hundreds of wraps and replacement arrivals', () => {
  const road = new WestwardRoad({ speed: 100 });
  for (let i = 0; i < road.capacity; i++) road.enqueue('square', 20);
  for (let step = 0; step < 6000; step++) {
    road.advance(step % 5 === 0 ? .07 : 1 / 60);
    if (step % 113 === 0 && road.units.length) {
      road.remove(road.units[step % road.units.length].id);
      road.enqueue('circle', 12);
    }
    assertSpacing(road);
  }
  expect(road.units.some(unit => unit.laps > 0)).toBe(true);
});

test('entry queue is bounded and heroes cannot enter any road slot', () => {
  const road = new WestwardRoad();
  expect(road.capacity).toBe(5);
  for (const hero of ['wukong', 'black', 'purple', 'hexagon']) expect(road.enqueue(hero, 99)).toBeNull();
  for (let i = 0; i < 5; i++) expect(road.enqueue('triangle', 8)).not.toBeNull();
  expect(road.units).toHaveLength(1); expect(road.queue).toHaveLength(4);
  for (let i = 0; i < 100; i++) expect(road.enqueue('square', 20)).toBeNull();
  expect(road.count).toBe(5);
  for (let i = 0; i < 600; i++) road.advance(1 / 60);
  expect(road.units).toHaveLength(5); expect(road.queue).toHaveLength(0);
  assertSpacing(road);
});

test('first chapter advances at 36 px/s and long resume intervals cannot jump units together', () => {
  const road = new WestwardRoad({ speed: 36 });
  const unit = road.enqueue('square', 8); const start = unit.x;
  for (let i = 0; i < 60; i++) road.advance(1 / 60);
  expect(unit.x - start).toBeCloseTo(36, 5);
  const before = unit.x; road.advance(60);
  expect(unit.x - before).toBeCloseTo(1.8, 5);
});
