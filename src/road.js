/** Fixed marching slots on a circular route. Empty slots still move, so neither
 * new arrivals nor wrapped units can cut into another soldier's personal space. */
export class WestwardRoad {
  constructor({ width = 304, unitWidth = 32, minimumGap = 16, speed = 36 } = {}) {
    this.margin = 6;
    this.length = width - unitWidth - this.margin * 2;
    this.capacity = Math.max(1, Math.floor(this.length / (unitWidth + minimumGap)));
    this.spacing = this.length / this.capacity;
    this.speed = speed;
    this.phase = 0;
    this.slots = Array(this.capacity).fill(null);
    this.queue = [];
    this.nextId = 1;
  }

  get count() { return this.slots.filter(Boolean).length + this.queue.length; }
  get available() { return this.count < this.capacity; }

  enqueue(type, bullets) {
    if (!['square', 'triangle', 'circle'].includes(type) || !this.available) return null;
    const unit = { id: this.nextId++, type, bullets, shooting: false, x: 0, laps: 0, el: null };
    this.queue.push(unit);
    // An empty slot already at the gate can take a soldier immediately.
    for (let i = 0; i < this.capacity; i++) {
      if (!this.slots[i] && this.position(i) - this.margin < .001) {
        this.slots[i] = this.queue.shift();
        break;
      }
    }
    this.updatePositions();
    return unit;
  }

  position(index) { return this.margin + (this.phase + index * this.spacing) % this.length; }

  updatePositions() {
    this.slots.forEach((unit, i) => { if (unit) unit.x = this.position(i); });
  }

  advance(seconds) {
    // Bound each step, including after a background tab resumes.
    const distance = this.speed * Math.min(.05, Math.max(0, seconds));
    const previous = this.slots.map((_, i) => this.position(i));
    this.phase = (this.phase + distance) % this.length;
    for (let i = 0; i < this.capacity; i++) {
      const crossedGate = this.position(i) < previous[i];
      if (crossedGate && this.slots[i]) this.slots[i].laps++;
      if (crossedGate && !this.slots[i] && this.queue.length) this.slots[i] = this.queue.shift();
    }
    this.updatePositions();
  }

  remove(id) {
    const index = this.slots.findIndex(unit => unit?.id === id);
    if (index >= 0) this.slots[index] = null;
    else this.queue = this.queue.filter(unit => unit.id !== id);
  }

  get units() { return this.slots.filter(Boolean); }
}
