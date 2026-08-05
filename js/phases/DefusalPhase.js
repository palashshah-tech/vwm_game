/* ============================================================
   DefusalPhase.js — Phase 2 EMP Zombie Terminal Defusal (VWM)
   ============================================================ */

import * as THREE from 'three';

export class DefusalPhase {
  constructor(renderer, audioEngine, telemetry, onComplete) {
    this.renderer = renderer;
    this.audioEngine = audioEngine;
    this.telemetry = telemetry;
    this.onComplete = onComplete;

    this.trialsCount = 4;
    this.currentTrialIdx = 0;
    this.activeTrial = null;
    this.isActive = false;
    this.nodes = [];
    this.alteredNodeIdx = -1;
  }

  start() {
    this.currentTrialIdx = 0;
    this.isActive = true;

    const hudPhase = document.getElementById('hud-wave-desc');
    if (hudPhase) hudPhase.textContent = 'WAVE 2: EMP ZOMBIE TERMINAL DEFUSAL (VWM)';

    const objText = document.getElementById('hud-objective-text');
    if (objText) objText.textContent = 'MEMORIZE THE FLASHING WIRE SPHERES — SHOOT THE ALTERED NODE TO DEFUSE!';

    this.nextTrial();
  }

  nextTrial() {
    if (this.currentTrialIdx >= this.trialsCount) {
      this.isActive = false;
      this.clearTerminal();
      if (this.onComplete) this.onComplete();
      return;
    }

    this.clearTerminal();

    const setSizes = [4, 6, 6, 8];
    const setSize = setSizes[this.currentTrialIdx % setSizes.length];
    const hasDistractor = this.currentTrialIdx % 2 !== 0;

    this.activeTrial = {
      setSize,
      hasDistractor,
      startTime: 0,
      resolved: false
    };

    this.generateNodeArray(setSize, hasDistractor);
  }

  generateNodeArray(setSize, hasDistractor) {
    this.nodes = [];
    const colors = [0x10b981, 0x06b6d4, 0xef4444, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x3b82f6, 0x84cc16];

    for (let i = 0; i < setSize; i++) {
      const angle = (i / setSize) * Math.PI * 2;
      const radius = 1.6;
      const x = Math.cos(angle) * radius;
      const y = 1.6 + Math.sin(angle) * radius * 0.6;
      const color = colors[i % colors.length];

      this.nodes.push({ id: i, x, y, color });
    }

    const objText = document.getElementById('hud-objective-text');
    if (objText) objText.textContent = 'MEMORIZE THE WIRE SPHERE COLORS NOW!';

    this.renderNodesToScene(false);

    setTimeout(() => {
      this.clearTerminal();
      if (objText) objText.textContent = 'CALIBRATING TERMINAL... HOLD FOCUS...';

      if (hasDistractor) {
        this.audioEngine.playFlashbangSound();
        const flashLeft = document.getElementById('orienting-flash-left');
        const flashRight = document.getElementById('orienting-flash-right');
        if (flashLeft) flashLeft.style.opacity = '1';
        if (flashRight) flashRight.style.opacity = '1';

        setTimeout(() => {
          if (flashLeft) flashLeft.style.opacity = '0';
          if (flashRight) flashRight.style.opacity = '0';
        }, 200);
      }

      setTimeout(() => {
        this.alteredNodeIdx = Math.floor(Math.random() * setSize);
        const altColors = [0xffffff, 0x000000, 0x334155];
        this.nodes[this.alteredNodeIdx].color = altColors[Math.floor(Math.random() * altColors.length)];

        if (objText) objText.textContent = 'SHOOT THE ONE WIRE SPHERE THAT CHANGED COLOR!';

        this.renderNodesToScene(true);
        this.activeTrial.startTime = performance.now();
      }, 900);

    }, 500);
  }

  renderNodesToScene(interactive) {
    this.clearTerminal();

    this.nodes.forEach((node, idx) => {
      const geo = new THREE.SphereGeometry(0.24, 16, 16);
      const mat = new THREE.MeshStandardMaterial({
        color: node.color,
        emissive: node.color,
        emissiveIntensity: 0.8
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(node.x, node.y, -7);
      mesh.userData = { isWireNode: true, nodeIdx: idx, interactive };
      this.renderer.terminalGroup.add(mesh);
    });
  }

  handleBulletHitNode(nodeIdx) {
    if (!this.isActive || !this.activeTrial || this.activeTrial.resolved || !this.activeTrial.startTime) return;

    const rtMs = Math.round(performance.now() - this.activeTrial.startTime);
    const isCorrect = nodeIdx === this.alteredNodeIdx;
    this.activeTrial.resolved = true;

    this.audioEngine.playZombieHit();

    this.telemetry.recordVwmTrial({
      setSize: this.activeTrial.setSize,
      hasDistractor: this.activeTrial.hasDistractor,
      isCorrect,
      rtMs
    });

    const telK = document.getElementById('tel-k-val');
    if (telK) telK.textContent = this.telemetry.summary.kPure.toFixed(2);
    const telAlpha = document.getElementById('tel-alpha-val');
    if (telAlpha) telAlpha.textContent = `${this.telemetry.summary.distractorAlpha}%`;
    const telComposite = document.getElementById('tel-composite-val');
    if (telComposite) telComposite.textContent = this.telemetry.summary.compositeScore;

    this.currentTrialIdx++;
    setTimeout(() => this.nextTrial(), 600);
  }

  clearTerminal() {
    while (this.renderer.terminalGroup.children.length > 0) {
      const child = this.renderer.terminalGroup.children[0];
      this.renderer.terminalGroup.remove(child);
    }
  }
}
