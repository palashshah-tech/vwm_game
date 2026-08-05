/* ============================================================
   ThreatPhase.js — Mission 2: Zombie Flanker Horde (ANT)
   Shoot zombie next to center arrow guy in arrow direction
   ============================================================ */

import * as THREE from 'three';

export class ThreatPhase {
  constructor(renderer, audioEngine, telemetry, onComplete) {
    this.renderer = renderer;
    this.audio = audioEngine;
    this.telemetry = telemetry;
    this.onComplete = onComplete;
    this.total = 6;
    this.idx = 0;
    this.trial = null;
    this.active = false;
  }

  start() {
    this.idx = 0;
    this.active = true;
    this.nextTrial();
  }

  nextTrial() {
    if (this.idx >= this.total) {
      this.active = false;
      this.renderer.clearZombies();
      if (this.onComplete) this.onComplete();
      return;
    }
    this.renderer.clearZombies();

    const cues = ['none','center','spatial','none','spatial','center'];
    const flanks = ['congruent','incongruent','congruent','incongruent','congruent','incongruent'];
    const dir = Math.random() < 0.5 ? 'left' : 'right';

    this.trial = {
      cue: cues[this.idx],
      flank: flanks[this.idx],
      dir,
      targetIdx: dir === 'left' ? -1 : 1,
      t0: 0,
      done: false
    };

    // Cue phase
    if (this.trial.cue === 'center' || this.trial.cue === 'spatial') {
      this.audio.playZombieGrowl();
      setTimeout(() => this.spawnHorde(), 400);
    } else {
      setTimeout(() => this.spawnHorde(), 200);
    }
  }

  spawnHorde() {
    this.trial.t0 = performance.now();
    const indices = [-2, -1, 0, 1, 2];
    indices.forEach(i => {
      const isCenter = i === 0;
      let d;
      if (isCenter) d = this.trial.dir;
      else d = this.trial.flank === 'congruent' ? this.trial.dir : (this.trial.dir === 'left' ? 'right' : 'left');
      this.renderer.zombiesGroup.add(
        this.renderer.createZombieMesh(i * 1.4, -12, isCenter, d, i)
      );
    });

    const obj = document.getElementById('h-obj');
    if (obj) obj.textContent = `SHOOT THE ZOMBIE ${this.trial.dir === 'left' ? 'LEFT' : 'RIGHT'} OF THE ARROW GUY!`;
  }

  handleBulletHit(zombie, shotDir) {
    if (!this.active || !this.trial || this.trial.done || !this.trial.t0) return;
    const rt = Math.round(performance.now() - this.trial.t0);
    const hitIdx = zombie.userData.zombieIndex;
    const correct = hitIdx === this.trial.targetIdx;
    this.trial.done = true;

    this.audio.playZombieHit();
    this.renderer.spawnImpactParticles(zombie.position.clone().add(new THREE.Vector3(0, 1.2, 0)));

    this.telemetry.recordAntZombieTrial({
      cueType: this.trial.cue,
      flankerType: this.trial.flank,
      targetDirection: this.trial.dir,
      userChoice: shotDir,
      isCorrect: correct,
      rtMs: rt
    });

    this.idx++;
    const pg = document.getElementById('h-prog');
    if (pg) pg.textContent = `${this.idx}/${this.total}`;

    setTimeout(() => this.nextTrial(), 500);
  }
}
