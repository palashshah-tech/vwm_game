/* ============================================================
   InfiltrationPhase.js — Phase 1b 3D Navigation & Junction Selection
   ============================================================ */

import * as THREE from 'three';

export class InfiltrationPhase {
  constructor(renderer, telemetry, onJunctionReached, onPhaseComplete) {
    this.renderer = renderer;
    this.telemetry = telemetry;
    this.onJunctionReached = onJunctionReached;
    this.onPhaseComplete = onPhaseComplete;

    this.currentJunctionIdx = 0;
    this.totalJunctions = 4;
    this.junctionStartTime = 0;
    this.isActive = false;
  }

  start() {
    this.currentJunctionIdx = 0;
    this.isActive = true;
    this.resetPlayerPosition();
    this.junctionStartTime = performance.now();
  }

  resetPlayerPosition() {
    this.renderer.camera.position.set(0, 1.6, 0);
  }

  update() {
    if (!this.isActive) return;

    if (this.renderer.camera.position.z <= -25.5) {
      this.evaluateJunctionChoice();
    }
  }

  evaluateJunctionChoice() {
    const playerX = this.renderer.camera.position.x;
    const decisionRt = Math.round(performance.now() - this.junctionStartTime);

    let chosenDoor = 'B';
    if (playerX < -1.2) chosenDoor = 'A';
    else if (playerX > 1.2) chosenDoor = 'C';

    const optimalDoor = this.telemetry.spatialData.optimalPath[this.currentJunctionIdx] || 'A';
    const isCorrect = chosenDoor === optimalDoor;

    this.telemetry.recordSpatialJunction(
      chosenDoor,
      isCorrect,
      decisionRt,
      { x: Math.round(playerX * 10) / 10, y: Math.round(this.renderer.camera.position.z * 10) / 10 }
    );

    const sectorEl = document.getElementById('hud-sector-clear');
    if (sectorEl) sectorEl.textContent = `${this.currentJunctionIdx + 1} / ${this.totalJunctions}`;

    const telK = document.getElementById('tel-k-val');
    if (telK) telK.textContent = this.telemetry.spatialData.spatialK.toFixed(2);
    const telPath = document.getElementById('tel-path-val');
    if (telPath) telPath.textContent = `${this.telemetry.spatialData.pathEfficiency}%`;

    this.currentJunctionIdx++;

    if (this.onJunctionReached) {
      this.onJunctionReached(chosenDoor, isCorrect, this.currentJunctionIdx);
    }

    if (this.currentJunctionIdx >= this.totalJunctions) {
      this.isActive = false;
      if (this.onPhaseComplete) this.onPhaseComplete();
    } else {
      this.resetPlayerPosition();
      this.junctionStartTime = performance.now();
    }
  }
}
