/* ============================================================
   main.js — Master Orchestrator
   Intro (see-through, heli visible) → Deploy → Fly-away →
   M1 Crates → M2 Zombies → M3 Ambush → Debrief
   ============================================================ */

import * as THREE from 'three';
import { WebGLRenderer } from './engine/WebGLRenderer.js';
import { PointerLockControls } from './engine/PointerLockControls.js';
import { FPSAudioEngine } from './engine/FPSAudioEngine.js';
import { TelemetryCollector } from './psychometrics/TelemetryCollector.js';
import { ThreatPhase } from './phases/ThreatPhase.js';
import { CrateRunPhase } from './phases/CrateRunPhase.js';
import { AmbushRunPhase } from './phases/AmbushRunPhase.js';

class CounterProtocol {
  constructor() {
    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.currentMission = 0;
    this.init();
  }

  init() {
    const container = document.getElementById('canvas-container');
    this.renderer = new WebGLRenderer(container);
    this.controls = new PointerLockControls(this.renderer.camera, document.body);
    this.audio = new FPSAudioEngine();
    this.telemetry = new TelemetryCollector();

    this.cratePhase = new CrateRunPhase(this.renderer, this.audio, this.telemetry, () => this.onMissionDone(1));
    this.threatPhase = new ThreatPhase(this.renderer, this.audio, this.telemetry, () => this.onMissionDone(2));
    this.ambushPhase = new AmbushRunPhase(this.renderer, this.audio, this.telemetry, () => this.onMissionDone(3));

    this.bindEvents();
    this.animate();

    // Tilt camera up slightly so player sees the helicopter descending
    this.renderer.camera.rotation.x = 0.3;

    // Start helicopter descent immediately (visible through semi-transparent intro)
    this.renderer.animateHelicopterDescent(() => {
      this.setText('intro-status', 'TRANSPORT READY — DEPLOY WHEN READY');
      // Reset camera pitch
      this.renderer.camera.rotation.x = 0;
    });
  }

  show(id) { document.getElementById(id)?.classList.remove('hidden'); }
  hide(id) { document.getElementById(id)?.classList.add('hidden'); }
  setText(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }
  setHTML(id, html) { const el = document.getElementById(id); if (el) el.innerHTML = html; }

  bindEvents() {
    // ---- DEPLOY: fly helicopter away, then start M1 ----
    document.getElementById('btn-deploy')?.addEventListener('click', () => {
      this.audio.init();
      this.setText('intro-status', 'DEPLOYING OPERATIVE...');

      // Fade out intro overlay
      const intro = document.getElementById('scr-intro');
      intro.style.transition = 'opacity 1.5s ease';
      intro.style.opacity = '0';

      // Fly helicopter away
      this.renderer.animateHelicopterFlyAway(() => {
        intro.classList.add('hidden');
        intro.style.opacity = '1';
        this.showBriefing(1);
      });
    });

    // ---- BEGIN MISSION ----
    document.getElementById('btn-go')?.addEventListener('click', () => {
      this.hide('scr-brief');
      this.show('hud');
      this.controls.lock();
      this.launchMission(this.currentMission);
    });

    // ---- FIRE ----
    document.addEventListener('mousedown', (e) => {
      if (!this.controls.isLocked) return;
      this.audio.init();
      this.audio.playGunshot();
      this.renderer.fireBullet();

      this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.renderer.camera);

      // Zombie hits
      const zHits = this.raycaster.intersectObjects(this.renderer.zombiesGroup.children, true);
      if (zHits.length > 0) {
        let hit = zHits[0].object;
        while (hit.parent && !hit.userData.isZombie) hit = hit.parent;
        if (hit.userData.isZombie) {
          if (this.currentMission === 2) {
            const dir = e.button === 2 ? 'right' : 'left';
            this.threatPhase.handleBulletHit(hit, dir);
          } else if (this.currentMission === 3) {
            this.ambushPhase.handleZombieKill(hit);
          }
        }
      }

      // Crate hits
      const cHits = this.raycaster.intersectObjects(this.renderer.cratesGroup.children, true);
      if (cHits.length > 0) {
        let hit = cHits[0].object;
        while (hit.parent && !hit.userData.isCrate) hit = hit.parent;
        if (hit.userData.isCrate) {
          if (this.currentMission === 1) this.cratePhase.handleBulletHitCrate(hit.userData.crateId);
          if (this.currentMission === 3) this.ambushPhase.handleBulletHitCrate(hit.userData.crateId);
        }
      }
    });

    // A/D keyboard for zombie flanker
    document.addEventListener('keydown', (e) => {
      if (this.currentMission !== 2 || !this.controls.isLocked) return;
      if (e.code === 'KeyA' || e.code === 'KeyD') {
        this.audio.playGunshot();
        this.renderer.fireBullet();
        const dir = e.code === 'KeyA' ? 'left' : 'right';
        const idx = dir === 'left' ? -1 : 1;
        const target = this.renderer.zombiesGroup.children.find(z => z.userData.zombieIndex === idx);
        if (target) this.threatPhase.handleBulletHit(target, dir);
      }
    });

    // Debrief tabs
    document.getElementById('tab-cas')?.addEventListener('click', () => {
      document.getElementById('tab-cas').classList.add('active');
      document.getElementById('tab-neu').classList.remove('active');
      this.show('v-cas'); this.hide('v-neu');
    });
    document.getElementById('tab-neu')?.addEventListener('click', () => {
      document.getElementById('tab-neu').classList.add('active');
      document.getElementById('tab-cas').classList.remove('active');
      this.show('v-neu'); this.hide('v-cas');
    });

    // Export
    document.getElementById('btn-exp')?.addEventListener('click', () => {
      const json = JSON.stringify(this.telemetry.generatePayload(), null, 2);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = 'ZOMBIE_WM_TELEMETRY.json';
      a.click();
    });

    document.getElementById('btn-redo')?.addEventListener('click', () => window.location.reload());
    document.addEventListener('contextmenu', e => e.preventDefault());
  }

  showBriefing(num) {
    this.currentMission = num;
    if (num === 1) {
      this.setText('br-badge', 'MISSION 1 OF 3');
      this.setText('br-title', 'SUPPLY CACHE RECON');
      this.setText('br-desc', 'A radar flashes supply crate locations. Memorize them, then aim and shoot the correct ones.');
      this.setHTML('br-rules',
        `1. A <span class="hl">RADAR MAP</span> flashes for 3 seconds<br>
         2. <span class="hl">MEMORIZE</span> which numbered crates glow amber<br>
         3. Aim your crosshair and <span class="hl">LEFT-CLICK</span> those crates<br>
         4. Difficulty: <span class="hl">2 → 3 → 4 → 5 crates</span>`);
    } else if (num === 2) {
      this.setText('br-badge', 'MISSION 2 OF 3');
      this.setText('br-title', 'ZOMBIE THREAT RESPONSE');
      this.setText('br-desc', '5 zombies appear. The center one has a red arrow. Shoot the zombie right next to it in the direction the arrow points.');
      this.setHTML('br-rules',
        `1. 5 zombies spawn in a line<br>
         2. <span class="hl">CENTER ZOMBIE</span> has ◄ or ► arrow<br>
         3. Shoot its <span class="hl">IMMEDIATE NEIGHBOR</span> in that direction<br>
         4. <span class="hl">A = left, D = right</span> or aim & click`);
    } else if (num === 3) {
      this.setText('br-badge', 'MISSION 3 OF 3');
      this.setText('br-title', 'CONTESTED EXTRACTION');
      this.setText('br-desc', 'Same crate memory but zombies attack! Kill them before they reach you AND shoot the right crates.');
      this.setHTML('br-rules',
        `1. Radar flashes crate locations<br>
         2. Shoot the <span class="hl">MEMORIZED CRATES</span><br>
         3. <span class="hl">ZOMBIES RUSH YOU</span> — kill them or lose HP!<br>
         4. <span class="hl">3 → 4 → 5 crates</span> + increasing zombie swarms`);
    }
    this.show('scr-brief');
  }

  launchMission(num) {
    if (num === 1) {
      this.setText('h-tag', 'MISSION 1: SUPPLY CACHE RECON');
      this.setText('h-obj', 'Radar incoming...');
      this.setText('h-prog', '0/4');
      this.cratePhase.start();
    } else if (num === 2) {
      this.setText('h-tag', 'MISSION 2: ZOMBIE THREAT RESPONSE');
      this.setText('h-obj', 'Shoot the zombie next to the arrow!');
      this.setText('h-prog', '0/6');
      this.threatPhase.start();
    } else if (num === 3) {
      this.setText('h-tag', 'MISSION 3: CONTESTED EXTRACTION');
      this.setText('h-obj', 'Radar incoming...');
      this.setText('h-prog', '0/3');
      this.ambushPhase.start();
    }
  }

  onMissionDone(completed) {
    this.controls.unlock();
    this.hide('hud');
    if (completed === 1) this.showBriefing(2);
    else if (completed === 2) this.showBriefing(3);
    else if (completed === 3) this.showDebrief();
  }

  showDebrief() {
    const p = this.telemetry.generatePayload();
    const s = p.scores;
    this.setText('d-acc', `${s.accuracy}%`);
    this.setText('d-time', `${(p.durationMs / 1000).toFixed(1)}s`);
    this.setText('d-k', s.kPure.toFixed(2));
    this.setText('d-comp', s.compositeScore);
    this.setText('d-rank', s.compositeScore >= 85 ? 'S+ TIER' : s.compositeScore >= 70 ? 'S TIER' : 'A TIER');
    this.setText('d-al', `${s.alertingEffect}ms`);
    this.setText('d-or', `${s.orientingEffect}ms`);
    this.setText('d-ex', `${s.executiveConflict}ms`);
    this.setText('d-kp', s.kPure.toFixed(2));
    this.setText('d-kd', s.kDistractor.toFixed(2));
    this.setText('d-a', `${s.distractorCostAlpha}%`);
    this.setText('d-rt', `${s.meanRT}ms`);
    this.setText('d-ac2', `${s.accuracy}%`);
    this.setText('d-c2', s.compositeScore);
    document.getElementById('json-out').textContent = JSON.stringify(p, null, 2);
    this.show('scr-debrief');
  }

  animate() {
    requestAnimationFrame(this.animate.bind(this));
    const dt = this.clock.getDelta();
    this.controls.update(dt);
    this.renderer.update(dt);
    this.renderer.render();
  }
}

window.addEventListener('DOMContentLoaded', () => { window.app = new CounterProtocol(); });
