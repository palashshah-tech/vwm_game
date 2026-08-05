/* ============================================================
   AmbushRunPhase.js — Mission 3: Crates + Zombie Combat
   Must shoot correct crates AND kill zombies before they reach you.
   Zombies walk toward player — if they reach you, you lose HP!
   Measures kDistractor, distractorAlpha
   ============================================================ */

import * as THREE from 'three';

export class AmbushRunPhase {
  constructor(renderer, audioEngine, telemetry, onComplete) {
    this.renderer = renderer;
    this.audio = audioEngine;
    this.telemetry = telemetry;
    this.onComplete = onComplete;
    this.setSizes = [3, 4, 5];
    this.idx = 0;
    this.trial = null;
    this.active = false;
    this.targetIds = [];
    this.zombieWalkSpeed = 2.5;
    this.playerHP = 100;
    this.zombieAttackTimer = null;
  }

  getCrateSlots() {
    return [
      { id: 1, x: -12, z: -14 },
      { id: 2, x: -6,  z: -18 },
      { id: 3, x: 0,   z: -20 },
      { id: 4, x: 6,   z: -18 },
      { id: 5, x: 12,  z: -14 },
      { id: 6, x: -9,  z: -10 },
      { id: 7, x: 0,   z: -12 },
      { id: 8, x: 9,   z: -10 }
    ];
  }

  start() {
    this.idx = 0;
    this.active = true;
    this.playerHP = 100;
    this.updateHP();
    this.nextTrial();
  }

  nextTrial() {
    if (this.idx >= this.setSizes.length) {
      this.active = false;
      this.stopZombieWalk();
      this.renderer.clearCrates();
      this.renderer.clearZombies();
      if (this.onComplete) this.onComplete();
      return;
    }
    this.renderer.clearCrates();
    this.renderer.clearZombies();
    this.stopZombieWalk();

    const n = this.setSizes[this.idx];
    const avail = [1,2,3,4,5,6,7,8];
    this.targetIds = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(Math.random() * avail.length);
      this.targetIds.push(avail.splice(r, 1)[0]);
    }
    this.trial = { n, startTime: 0, shots: [], done: false };

    const obj = document.getElementById('h-obj');
    if (obj) obj.textContent = `MEMORIZE ${n} CRATES — ZOMBIES WILL ATTACK!`;

    this.showRadar(() => this.spawnAll());
  }

  showRadar(cb) {
    const modal = document.getElementById('scr-radar');
    modal.classList.remove('hidden');
    this.drawMap();
    const el = document.getElementById('radar-t');
    let t = 3;
    el.textContent = t;
    const iv = setInterval(() => {
      t--;
      el.textContent = t;
      if (t <= 0) { clearInterval(iv); modal.classList.add('hidden'); cb(); }
    }, 1000);
  }

  drawMap() {
    const c = document.getElementById('canvas-radar');
    if (!c) return;
    const ctx = c.getContext('2d');
    const w = c.width, h = c.height;
    ctx.fillStyle = '#07090f';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(0,240,255,0.06)';
    for (let x = 0; x < w; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    const pos = [
      {id:1, x:80,  y:100}, {id:2, x:170, y:60},
      {id:3, x:300, y:40},  {id:4, x:430, y:60},
      {id:5, x:520, y:100}, {id:6, x:120, y:180},
      {id:7, x:300, y:150}, {id:8, x:480, y:180}
    ];

    pos.forEach(p => {
      const on = this.targetIds.includes(p.id);
      const s = 38;
      ctx.fillStyle = on ? '#f59e0b' : '#1e293b';
      ctx.fillRect(p.x - s/2, p.y - s/2, s, s);
      ctx.strokeStyle = on ? '#fbbf24' : '#475569';
      ctx.lineWidth = on ? 3 : 1;
      ctx.strokeRect(p.x - s/2, p.y - s/2, s, s);
      ctx.fillStyle = on ? '#fff' : '#64748b';
      ctx.font = `bold ${on ? 22 : 16}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${p.id}`, p.x, p.y);
      if (on) {
        ctx.strokeStyle = 'rgba(245,158,11,0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, s/2 + 6, 0, Math.PI*2); ctx.stroke();
      }
    });

    // Zombie skulls on map
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('💀 ZOMBIE THREAT ZONES 💀', 300, 240);
    ctx.fillStyle = '#10b981';
    ctx.beginPath(); ctx.arc(300, 260, 5, 0, Math.PI*2); ctx.fill();
    ctx.font = 'bold 10px monospace';
    ctx.fillText('▲ YOU', 300, 275);
  }

  spawnAll() {
    // Spawn crates
    const slots = this.getCrateSlots();
    slots.forEach(s => {
      this.renderer.cratesGroup.add(this.renderer.createSupplyCrate(s.x, s.z, s.id));
    });

    // Spawn zombies that WALK TOWARD player
    const zombieCount = 1 + this.idx; // 1, 2, 3
    const zSpawns = [
      { x: -4, z: -28 },
      { x: 4,  z: -30 },
      { x: 0,  z: -32 },
      { x: -8, z: -26 },
      { x: 8,  z: -26 }
    ];

    for (let i = 0; i < Math.min(zombieCount, zSpawns.length); i++) {
      const zombie = this.renderer.createZombieMesh(zSpawns[i].x, zSpawns[i].z, false, 'left', i);
      zombie.userData.hp = 2; // 2 shots to kill
      this.renderer.zombiesGroup.add(zombie);
    }

    this.audio.playZombieGrowl();

    const obj = document.getElementById('h-obj');
    if (obj) obj.textContent = 'SHOOT CRATES & KILL ZOMBIES BEFORE THEY REACH YOU!';
    this.trial.startTime = performance.now();

    // Start zombie walk toward player
    this.startZombieWalk();
  }

  startZombieWalk() {
    this.zombieAttackTimer = setInterval(() => {
      if (!this.active) { this.stopZombieWalk(); return; }

      this.renderer.zombiesGroup.children.forEach(z => {
        if (!z.userData.isAlive) return;
        // Walk toward player (z increases toward 0)
        z.position.z += this.zombieWalkSpeed * 0.05;

        // If zombie reaches player (z > -2), deal damage!
        if (z.position.z > -2) {
          this.playerHP -= 15;
          this.updateHP();
          this.audio.playFlashbangSound();
          z.userData.isAlive = false;
          z.visible = false;

          // Screen shake effect
          const cam = this.renderer.camera;
          const ox = cam.position.x;
          cam.position.x += 0.2;
          setTimeout(() => { cam.position.x = ox - 0.2; }, 50);
          setTimeout(() => { cam.position.x = ox; }, 100);
        }
      });
    }, 50);
  }

  stopZombieWalk() {
    if (this.zombieAttackTimer) {
      clearInterval(this.zombieAttackTimer);
      this.zombieAttackTimer = null;
    }
  }

  updateHP() {
    const el = document.getElementById('h-hp');
    if (el) {
      el.textContent = Math.max(0, this.playerHP);
      el.style.color = this.playerHP > 50 ? '#fff' : this.playerHP > 25 ? '#f59e0b' : '#ef4444';
    }
  }

  handleZombieKill(zombie) {
    if (!this.active || !zombie.userData.isAlive) return;
    zombie.userData.hp--;
    this.audio.playZombieHit();
    this.renderer.spawnImpactParticles(zombie.position.clone().add(new THREE.Vector3(0, 1.2, 0)));

    if (zombie.userData.hp <= 0) {
      zombie.userData.isAlive = false;
      zombie.visible = false;
      this.audio.playZombieGrowl();
    }
  }

  handleBulletHitCrate(crateId) {
    if (!this.active || !this.trial || this.trial.done) return;
    if (this.trial.shots.includes(crateId)) return;
    this.trial.shots.push(crateId);
    this.audio.playZombieHit();

    const hitCrate = this.renderer.cratesGroup.children.find(c => c.userData.crateId === crateId);
    if (hitCrate) {
      this.renderer.spawnImpactParticles(hitCrate.position.clone().add(new THREE.Vector3(0, 1, 0)), 0x0ea5e9, 0x00f0ff);
    }

    if (this.trial.shots.length >= this.trial.n) {
      const rt = Math.round(performance.now() - this.trial.startTime);
      this.trial.done = true;
      this.stopZombieWalk();
      let hits = 0;
      this.trial.shots.forEach(id => { if (this.targetIds.includes(id)) hits++; });
      this.telemetry.recordVwmTrial({
        setSize: this.trial.n,
        hasDistractor: true,
        isCorrect: hits === this.trial.n,
        rtMs: rt
      });
      const pg = document.getElementById('h-prog');
      if (pg) pg.textContent = `${this.idx + 1}/${this.setSizes.length}`;
      this.idx++;
      setTimeout(() => this.nextTrial(), 500);
    }
  }
}
