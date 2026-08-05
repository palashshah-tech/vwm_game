/* ============================================================
   WebGLRenderer.js — GLB Models with ANIMATIONS
   Helicopter rotors spin, zombies walk, soldier idles
   ============================================================ */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class WebGLRenderer {
  constructor(container) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x080c15);
    this.scene.fog = new THREE.FogExp2(0x080c15, 0.012);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(0, 1.6, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.4;
    this.container.appendChild(this.renderer.domElement);

    this.zombiesGroup = new THREE.Group();
    this.bulletsGroup = new THREE.Group();
    this.particlesGroup = new THREE.Group();
    this.cratesGroup = new THREE.Group();
    this.scene.add(this.zombiesGroup, this.bulletsGroup, this.particlesGroup, this.cratesGroup);

    this.muzzleLight = new THREE.PointLight(0xffaa00, 0, 12);
    this.camera.add(this.muzzleLight);
    this.scene.add(this.camera);

    this.activeBullets = [];
    this.activeParticles = [];

    // Animation system
    this.mixers = []; // All active AnimationMixers
    this.clock = new THREE.Clock();

    // GLB caches
    this.loader = new GLTFLoader();
    this.heliGltf = null;
    this.zombieGltf = null;
    this.soldierGltf = null;
    this.heliGroup = null;
    this.heliMixer = null;
    this.soldierMixer = null;

    // Loading state
    this.modelsLoaded = false;
    this.onModelsLoaded = null;

    this.buildEnvironment();
    this.buildRifle();
    this.loadModels();

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  buildEnvironment() {
    this.scene.add(new THREE.AmbientLight(0xb0c4de, 3.5));
    const sun = new THREE.DirectionalLight(0xffffff, 2.0);
    sun.position.set(10, 20, 5);
    sun.castShadow = true;
    this.scene.add(sun);
    const redLight = new THREE.PointLight(0xef4444, 2, 40);
    redLight.position.set(0, 4, -20);
    this.scene.add(redLight);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.5 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(200, 80, 0x00f0ff, 0x1e293b);
    grid.position.y = 0.01;
    this.scene.add(grid);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.5 });
    const mkWall = (w, h, d, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      m.position.set(x, y, z); this.scene.add(m);
    };
    mkWall(1, 8, 100, -18, 4, -30);
    mkWall(1, 8, 100, 18, 4, -30);
    mkWall(36, 8, 1, 0, 4, -50);
  }

  buildRifle() {
    this.weaponGroup = new THREE.Group();
    const bMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.35,
      metalness: 0.6,
      roughness: 0.2
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.65), bMat);
    body.position.set(0.22, -0.22, -0.45);
    this.weaponGroup.add(body);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.95, roughness: 0.1 })
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.22, -0.2, -0.85);
    this.weaponGroup.add(barrel);
    const sight = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.06, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 1.0 })
    );
    sight.position.set(0.22, -0.12, -0.5);
    this.weaponGroup.add(sight);
    this.camera.add(this.weaponGroup);
  }

  async loadModels() {
    // ---- HELICOPTER ----
    try {
      this.heliGltf = await this.loader.loadAsync('./models/helicopter.glb');
      const heliScene = this.heliGltf.scene;
      heliScene.scale.set(0.8, 0.8, 0.8);
      heliScene.traverse(c => { if (c.isMesh) c.castShadow = true; });

      this.heliGroup = new THREE.Group();
      this.heliGroup.add(heliScene);

      // Play ALL helicopter animations (rotors etc)
      if (this.heliGltf.animations && this.heliGltf.animations.length > 0) {
        this.heliMixer = new THREE.AnimationMixer(heliScene);
        this.heliGltf.animations.forEach(clip => {
          const action = this.heliMixer.clipAction(clip);
          action.play();
        });
        this.mixers.push(this.heliMixer);
        console.log(`[GLB] Helicopter loaded with ${this.heliGltf.animations.length} animations`);
      } else {
        console.log('[GLB] Helicopter loaded (no animations, adding manual rotor)');
        // Manual rotor fallback
        this.addManualRotor(heliScene);
      }

      // Searchlights
      const spotL = new THREE.SpotLight(0x00f0ff, 15, 40, Math.PI / 6, 0.5);
      spotL.position.set(0, -1, 1);
      spotL.target.position.set(0, -20, 1);
      this.heliGroup.add(spotL);
      this.heliGroup.add(spotL.target);

      const redBlink = new THREE.PointLight(0xef4444, 4, 15);
      redBlink.position.set(0, 1, -3);
      this.heliGroup.add(redBlink);

      this.heliGroup.position.set(0, 30, -5);
      this.scene.add(this.heliGroup);
    } catch (e) {
      console.warn('[GLB] Helicopter failed:', e);
      this.buildFallbackHelicopter();
    }

    // ---- ZOMBIE ----
    try {
      this.zombieGltf = await this.loader.loadAsync('./models/zombie.glb');
      console.log(`[GLB] Zombie loaded with ${this.zombieGltf.animations.length} animations`);
    } catch (e) {
      console.warn('[GLB] Zombie failed:', e);
    }

    this.modelsLoaded = true;
    if (this.onModelsLoaded) this.onModelsLoaded();
  }

  addManualRotor(heliScene) {
    // Find top-most point and add spinning rotor
    const box = new THREE.Box3().setFromObject(heliScene);
    const topY = box.max.y;
    this.manualRotor = new THREE.Group();
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, transparent: true, opacity: 0.6 });
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(8, 0.05, 0.25), bladeMat);
    const blade2 = blade1.clone(); blade2.rotation.y = Math.PI / 2;
    this.manualRotor.add(blade1, blade2);
    this.manualRotor.position.y = topY + 0.1;
    heliScene.add(this.manualRotor);
  }

  buildFallbackHelicopter() {
    this.heliGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
    this.heliGroup.add(new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.2, 4), bodyMat));
    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.5 }));
    cockpit.position.set(0, 0.2, 2.2);
    this.heliGroup.add(cockpit);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 3), bodyMat);
    tail.position.set(0, 0.2, -3.2);
    this.heliGroup.add(tail);

    this.manualRotor = new THREE.Group();
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9 });
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(6, 0.05, 0.3), bladeMat);
    const b2 = b1.clone(); b2.rotation.y = Math.PI / 2;
    this.manualRotor.add(b1, b2);
    this.manualRotor.position.y = 0.7;
    this.heliGroup.add(this.manualRotor);

    const spotL = new THREE.SpotLight(0x00f0ff, 15, 40, Math.PI / 6, 0.5);
    spotL.position.set(0, -1, 0);
    spotL.target.position.set(0, -20, 0);
    this.heliGroup.add(spotL, spotL.target);

    this.heliGroup.position.set(0, 30, -5);
    this.scene.add(this.heliGroup);
  }

  animateHelicopterDescent(onDone) {
    const startY = 30, endY = 4, dur = 4000;
    const t0 = performance.now();
    const go = () => {
      if (!this.heliGroup) { if (onDone) onDone(); return; }
      const t = Math.min(1, (performance.now() - t0) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      this.heliGroup.position.y = startY + (endY - startY) * e;
      if (t < 1) requestAnimationFrame(go);
      else if (onDone) onDone();
    };
    go();
  }

  animateHelicopterFlyAway(onDone) {
    const startY = this.heliGroup ? this.heliGroup.position.y : 4;
    const dur = 2500;
    const t0 = performance.now();
    const go = () => {
      if (!this.heliGroup) { if (onDone) onDone(); return; }
      const t = Math.min(1, (performance.now() - t0) / dur);
      const e = t * t; // ease in
      this.heliGroup.position.y = startY + 50 * e;
      this.heliGroup.position.z -= 0.3;
      if (t < 1) requestAnimationFrame(go);
      else { this.heliGroup.visible = false; if (onDone) onDone(); }
    };
    go();
  }

  hideHelicopter() {
    if (this.heliGroup) this.heliGroup.visible = false;
  }

  // ---- Fire Bullet ----
  fireBullet() {
    this.weaponGroup.position.z += 0.08;
    this.weaponGroup.rotation.x += 0.1;
    this.muzzleLight.intensity = 8;
    setTimeout(() => {
      this.weaponGroup.position.z -= 0.08;
      this.weaponGroup.rotation.x -= 0.1;
      this.muzzleLight.intensity = 0;
    }, 60);

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const bullet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xffe600 })
    );
    bullet.position.copy(this.camera.position);
    bullet.quaternion.copy(this.camera.quaternion);
    bullet.rotateX(Math.PI / 2);
    bullet.userData = { velocity: dir.clone().multiplyScalar(120), life: 0 };
    this.bulletsGroup.add(bullet);
    this.activeBullets.push(bullet);
  }

  // ---- Create Zombie with ANIMATIONS ----
  createZombieMesh(x, z, isCenter, direction, zombieIndex) {
    const g = new THREE.Group();
    let zombieMixer = null;

    if (this.zombieGltf) {
      const clone = this.zombieGltf.scene.clone();
      clone.scale.copy(this.zombieGltf.scene.scale);
      clone.traverse(child => {
        if (child.isMesh) {
          child.material = child.material.clone();
          if (isCenter) {
            child.material.emissive = new THREE.Color(0xf59e0b);
            child.material.emissiveIntensity = 0.5;
          }
        }
      });
      g.add(clone);

      // Play zombie animations (walk, idle, etc.)
      if (this.zombieGltf.animations && this.zombieGltf.animations.length > 0) {
        zombieMixer = new THREE.AnimationMixer(clone);
        // Try to find walk/run animation, else play first
        let walkClip = this.zombieGltf.animations.find(c =>
          c.name.toLowerCase().includes('walk') ||
          c.name.toLowerCase().includes('run') ||
          c.name.toLowerCase().includes('attack')
        ) || this.zombieGltf.animations[0];
        const action = zombieMixer.clipAction(walkClip);
        action.play();
        this.mixers.push(zombieMixer);
      }
    } else {
      // Fallback
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16),
        new THREE.MeshStandardMaterial({ color: isCenter ? 0xf59e0b : 0x2563eb }));
      head.position.y = 1.6; g.add(head);
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.95, 0.35),
        new THREE.MeshStandardMaterial({ color: isCenter ? 0x78350f : 0x1e3a8a }));
      torso.position.y = 1.0; g.add(torso);
      const eMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const le = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eMat);
      le.position.set(-0.1, 1.65, 0.28); g.add(le);
      const re = le.clone(); re.position.set(0.1, 1.65, 0.28); g.add(re);
    }

    // Arrow on center zombie
    if (isCenter) {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 100px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(direction === 'left' ? '◄' : '►', 64, 64);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
      s.position.set(0, 2.6, 0); s.scale.set(1.4, 1.4, 1);
      g.add(s);
    }

    g.position.set(x, 0, z);
    g.userData = { isZombie: true, isCenter, direction, zombieIndex, hp: 3, isAlive: true, mixer: zombieMixer };
    return g;
  }

  // ---- Supply Crate ----
  createSupplyCrate(x, z, crateId) {
    const g = new THREE.Group();
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, 240, 240);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 180px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${crateId}`, 128, 135);
    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.MeshStandardMaterial({
      map: tex, emissive: 0x0ea5e9, emissiveIntensity: 1.2,
      metalness: 0.3, roughness: 0.2
    });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), mat);
    crate.position.y = 0.75; crate.castShadow = true;
    g.add(crate);
    const light = new THREE.PointLight(0x00f0ff, 8, 12);
    light.position.set(0, 1.8, 0); g.add(light);
    g.position.set(x, 0, z);
    g.userData = { isCrate: true, crateId };
    return g;
  }

  spawnImpactParticles(position, c1, c2) {
    for (let i = 0; i < 10; i++) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.04 + Math.random() * 0.03, 8, 8),
        new THREE.MeshBasicMaterial({ color: Math.random() > 0.4 ? (c1||0xef4444) : (c2||0xf59e0b) })
      );
      p.position.copy(position);
      p.userData = {
        velocity: new THREE.Vector3((Math.random()-0.5)*5, Math.random()*4+1, (Math.random()-0.5)*5),
        life: 0
      };
      this.particlesGroup.add(p);
      this.activeParticles.push(p);
    }
  }

  update(delta) {
    // Update ALL animation mixers (helicopter, zombies, soldier)
    for (let i = 0; i < this.mixers.length; i++) {
      this.mixers[i].update(delta);
    }

    // Manual rotor fallback
    if (this.manualRotor) this.manualRotor.rotation.y += 25 * delta;

    // Heli hover bob
    if (this.heliGroup && this.heliGroup.visible) {
      this.heliGroup.position.y += Math.sin(performance.now() * 0.003) * 0.003;
    }

    // Bullets
    for (let i = this.activeBullets.length - 1; i >= 0; i--) {
      const b = this.activeBullets[i];
      b.position.addScaledVector(b.userData.velocity, delta);
      b.userData.life += delta;
      if (b.userData.life > 1.5) { this.bulletsGroup.remove(b); this.activeBullets.splice(i, 1); }
    }

    // Particles
    for (let i = this.activeParticles.length - 1; i >= 0; i--) {
      const p = this.activeParticles[i];
      p.position.addScaledVector(p.userData.velocity, delta);
      p.userData.velocity.y -= 9.8 * delta;
      p.userData.life += delta;
      if (p.userData.life > 0.5) { this.particlesGroup.remove(p); this.activeParticles.splice(i, 1); }
    }
  }

  clearZombies() {
    // Remove zombie mixers from the master list
    this.zombiesGroup.children.forEach(z => {
      if (z.userData.mixer) {
        const idx = this.mixers.indexOf(z.userData.mixer);
        if (idx !== -1) this.mixers.splice(idx, 1);
      }
    });
    while (this.zombiesGroup.children.length > 0) this.zombiesGroup.remove(this.zombiesGroup.children[0]);
  }

  clearCrates() {
    while (this.cratesGroup.children.length > 0) this.cratesGroup.remove(this.cratesGroup.children[0]);
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
