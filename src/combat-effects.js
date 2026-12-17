import * as THREE from 'three';

export const ELEMENTS = {
  square: { name: '金箍 · 破空', color: '#ffd47c', secondary: '#ff9058', kind: 'gold' },
  triangle: { name: '九齿 · 裂地', color: '#ffaf91', secondary: '#e9c58f', kind: 'earth' },
  circle: { name: '流沙 · 潮生', color: '#7de8ff', secondary: '#448dff', kind: 'water' },
  hexagon: { name: '白龙 · 云息', color: '#caffee', secondary: '#60eac4', kind: 'wind' },
  black: { name: '三昧 · 真火', color: '#ffc778', secondary: '#ff587e', kind: 'fire' },
  purple: { name: '莲华 · 净世', color: '#f7bdff', secondary: '#bca1ff', kind: 'lotus' },
};

/** Element-specific visual events never change targeting, damage, speed or ammo. */
export class CombatEffects {
  constructor(scene, game, reducedMotion) {
    this.scene = scene;
    this.game = game;
    this.reducedMotion = reducedMotion;
    this.attacks = [];
    this.particles = [];
    this.rings = [];
    this.clock = 0;
    this.root = new THREE.Group();
    this.root.renderOrder = 10;
    scene.add(this.root);
    this.materials = new Map();
    this.orb = new THREE.SphereGeometry(1, 10, 8);
    this.rod = new THREE.CapsuleGeometry(.65, 5, 3, 8);
    this.hoop = new THREE.TorusGeometry(1, .035, 6, 48);
    this.petal = new THREE.SphereGeometry(1, 8, 6);
    this.shard = new THREE.OctahedronGeometry(1);
    this.dot = new THREE.PlaneGeometry(1, 1);
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const context = c.getContext('2d');
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(.13, '#ffffffd0');
    gradient.addColorStop(1, '#ffffff00');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
    this.glowTexture = new THREE.CanvasTexture(c);
    window.addEventListener('journey-attack', event => this.launch(event.detail));
    window.addEventListener('journey-impact', event => this.impact(event.detail));
    window.addEventListener('journey-level', () => this.clear());
    window.addEventListener('journey-screen', event => {
      if (event.detail && !['pause-screen', 'tutorial-screen'].includes(event.detail)) this.clear();
    });
  }

  material(color, glow = false) {
    const key = color + glow;
    if (!this.materials.has(key)) this.materials.set(key, new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(glow ? 1.5 : 1.1),
      map: glow ? this.glowTexture : null, transparent: true,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false, depthTest: false, toneMapped: true,
    }));
    return this.materials.get(key);
  }

  mesh(geometry, color, glow = false) {
    const mesh = new THREE.Mesh(geometry, this.material(color, glow));
    mesh.renderOrder = 11;
    return mesh;
  }

  point(point) {
    const r = this.game.getBoundingClientRect();
    return new THREE.Vector3(point.x - r.left - r.width / 2, r.height / 2 - point.y + r.top, 180);
  }

  launch({ type, from, to, duration, soldier = false }) {
    if (this.attacks.length >= 28) return;
    const element = ELEMENTS[type] || ELEMENTS.square;
    const group = new THREE.Group();
    const halo = this.mesh(this.dot, element.color, true);
    halo.scale.set(soldier ? 10 : 28, soldier ? 10 : 28, 1);
    group.add(halo);
    if (soldier) {
      const spark = this.mesh(this.orb, element.color);
      spark.scale.set(1.4, 3, 1.4);
      group.add(spark);
    } else if (type === 'triangle') {
      for (let i = 0; i < 9; i++) {
        const tooth = this.mesh(this.rod, i % 2 ? element.secondary : element.color);
        tooth.position.x = (i - 4) * 2.8;
        tooth.position.y = -Math.abs(i - 4) * 1.5;
        tooth.scale.set(.7, 1.6, .7);
        group.add(tooth);
      }
    } else if (type === 'square') {
      const cudgel = this.mesh(this.rod, element.color);
      cudgel.scale.set(1.4, 2.7, 1.4);
      group.add(cudgel);
      for (let i = -1; i <= 1; i += 2) {
        const ring = this.mesh(this.hoop, element.secondary);
        ring.position.y = i * 7; ring.scale.setScalar(2.2);
        group.add(ring);
      }
    } else if (type === 'purple') {
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        const petal = this.mesh(this.petal, i % 2 ? element.color : element.secondary);
        petal.position.set(Math.sin(a) * 4, Math.cos(a) * 4, 0);
        petal.scale.set(2.5, 5.5, 1.1); petal.rotation.z = -a;
        group.add(petal);
      }
    } else {
      const sphere = this.mesh(this.orb, element.color);
      sphere.scale.set(type === 'black' ? 5 : 4, type === 'hexagon' ? 8 : 5, 3);
      group.add(sphere);
      for (let i = 0; i < 2; i++) {
        const ring = this.mesh(this.hoop, element.secondary);
        ring.scale.setScalar(7 + i * 3);ring.rotation.x = .5 + i;
        group.add(ring);
      }
    }
    this.root.add(group);
    this.attacks.push({ group, from: this.point(from), to: this.point(to),
      duration: Math.max(.08, duration / 1000), age: 0, type, element, trail: 0, soldier });
  }

  particle(position, color, velocity, size = 3, life = .45, petal = false, earthy = false) {
    if (this.particles.length >= 120) return;
    const mesh = this.mesh(earthy ? this.shard : petal ? this.petal : this.dot, color, !petal && !earthy);
    mesh.position.copy(position);
    mesh.scale.set(size, petal ? size * 1.8 : size, petal || earthy ? size * .4 : 1);
    this.root.add(mesh);
    this.particles.push({ mesh, velocity, age: 0, life, size, petal, earthy });
  }

  impact({ type = 'square', at, boss = false, soldier = false }) {
    const element = ELEMENTS[type] || ELEMENTS.square;
    const position = this.point(at);
    const count = this.reducedMotion || soldier ? 4 : type === 'purple' ? 12 : type === 'triangle' ? 9 : 14;
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2;
      const speed = type === 'triangle' ? 34 + i % 3 * 16 : 35 + i % 4 * 12;
      const velocity = new THREE.Vector3(Math.cos(a) * speed, Math.sin(a) * speed, 0);
      this.particle(position, i % 2 ? element.color : element.secondary, velocity,
        soldier ? 4 : type === 'purple' ? 3.8 : type === 'triangle' ? 3 : 9, .45 + i % 3 * .13,
        type === 'purple', type === 'triangle');
    }
    if (!soldier && this.rings.length < 36) {
      for (let i = 0; i < (type === 'circle' || type === 'hexagon' ? 3 : 1); i++) {
        const mesh = this.mesh(this.hoop, i % 2 ? element.secondary : element.color);
        mesh.material = mesh.material.clone();
        mesh.position.copy(position);
        this.root.add(mesh);
        this.rings.push({ mesh, age: -i * .07, life: .42, size: boss ? 62 : 28, type });
      }
    }
  }

  update(delta, battle, paused) {
    this.root.visible = battle;
    if (paused || !battle) return;
    const dt = Math.min(.05, delta);
    this.clock += dt;
    this.attacks = this.attacks.filter(attack => {
      attack.age += dt;
      const t = Math.min(1, attack.age / attack.duration);
      attack.group.position.lerpVectors(attack.from, attack.to, t);
      attack.group.rotation.z = attack.soldier ? 0 : attack.type === 'square' ? attack.age * 18 : attack.type === 'purple' ? attack.age * 5 : 0;
      attack.group.rotation.y = attack.type === 'black' ? attack.age * 7 : 0;
      if (!this.reducedMotion && attack.age > attack.trail) {
        const wave = Math.sin(attack.age * 48) * (attack.type === 'hexagon' ? 6 : 2);
        const point = attack.group.position.clone().add(new THREE.Vector3(wave, 0, 0));
        this.particle(point, attack.element.secondary, new THREE.Vector3(-wave * 2, -10, 0),
          attack.soldier ? 3 : attack.type === 'black' ? 14 : 8, .25, attack.type === 'purple');
        attack.trail = attack.age + .035;
      }
      if (t === 1) { this.root.remove(attack.group); return false; }
      return true;
    });
    this.particles = this.particles.filter(particle => {
      particle.age += dt;
      const t = particle.age / particle.life;
      particle.mesh.position.addScaledVector(particle.velocity, dt);
      if (particle.earthy) particle.velocity.y -= dt * 130;
      if (particle.petal) { particle.velocity.y -= dt * 30; particle.mesh.rotation.z += dt * 3; }
      particle.mesh.scale.multiplyScalar(Math.max(.01, 1 - dt * 3));
      if (t >= 1) { this.root.remove(particle.mesh); return false; }
      return true;
    });
    this.rings = this.rings.filter(ring => {
      ring.age += dt;
      const t = Math.max(0, ring.age / ring.life);
      ring.mesh.visible = ring.age > 0;
      ring.mesh.scale.setScalar(4 + t * ring.size);
      ring.mesh.rotation.z = t * (ring.type === 'purple' ? 2 : .4);
      ring.mesh.material.opacity = Math.max(0, 1 - t);
      if (t >= 1) { this.root.remove(ring.mesh); ring.mesh.material.dispose(); return false; }
      return true;
    });
  }

  clear() {
    this.rings.forEach(ring => ring.mesh.material.dispose());
    this.root.clear();
    this.attacks = []; this.particles = []; this.rings = [];
  }
}
