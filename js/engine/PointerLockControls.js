/* ============================================================
   PointerLockControls.js — 60+ FPS First-Person Controls
   ============================================================ */

import * as THREE from 'three';

export class PointerLockControls {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.isLocked = false;
    this.minPolarAngle = 0.05;
    this.maxPolarAngle = Math.PI - 0.05;

    this.moveForward = false;
    this.moveBackward = false;
    this.moveLeft = false;
    this.moveRight = false;
    this.isShiftDown = false;

    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();

    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');

    this._onMouseMove = this.onMouseMove.bind(this);
    this._onPointerLockChange = this.onPointerLockChange.bind(this);
    this._onKeyDown = this.onKeyDown.bind(this);
    this._onKeyUp = this.onKeyUp.bind(this);

    this.init();
  }

  init() {
    document.addEventListener('pointerlockchange', this._onPointerLockChange, false);
    document.addEventListener('keydown', this._onKeyDown, false);
    document.addEventListener('keyup', this._onKeyUp, false);
  }

  lock() {
    this.domElement.requestPointerLock();
  }

  unlock() {
    document.exitPointerLock();
  }

  onPointerLockChange() {
    if (document.pointerLockElement === this.domElement) {
      document.addEventListener('mousemove', this._onMouseMove, false);
      this.isLocked = true;
    } else {
      document.removeEventListener('mousemove', this._onMouseMove, false);
      this.isLocked = false;
    }
  }

  onMouseMove(event) {
    if (!this.isLocked) return;

    const movementX = event.movementX || 0;
    const movementY = event.movementY || 0;

    this.euler.setFromQuaternion(this.camera.quaternion);

    this.euler.y -= movementX * 0.0022;
    this.euler.x -= movementY * 0.0022;

    this.euler.x = Math.max(Math.PI / 2 - this.maxPolarAngle, Math.min(Math.PI / 2 - this.minPolarAngle, this.euler.x));

    this.camera.quaternion.setFromEuler(this.euler);
  }

  onKeyDown(event) {
    switch (event.code) {
      case 'KeyW': case 'ArrowUp': this.moveForward = true; break;
      case 'KeyS': case 'ArrowDown': this.moveBackward = true; break;
      case 'KeyA': case 'ArrowLeft': this.moveLeft = true; break;
      case 'KeyD': case 'ArrowRight': this.moveRight = true; break;
      case 'ShiftLeft': case 'ShiftRight': this.isShiftDown = true; break;
    }
  }

  onKeyUp(event) {
    switch (event.code) {
      case 'KeyW': case 'ArrowUp': this.moveForward = false; break;
      case 'KeyS': case 'ArrowDown': this.moveBackward = false; break;
      case 'KeyA': case 'ArrowLeft': this.moveLeft = false; break;
      case 'KeyD': case 'ArrowRight': this.moveRight = false; break;
      case 'ShiftLeft': case 'ShiftRight': this.isShiftDown = false; break;
    }
  }

  update(delta) {
    if (!this.isLocked) return;

    const speed = this.isShiftDown ? 8.0 : 16.0;

    this.velocity.x -= this.velocity.x * 10.0 * delta;
    this.velocity.z -= this.velocity.z * 10.0 * delta;

    this.direction.z = Number(this.moveForward) - Number(this.moveBackward);
    this.direction.x = Number(this.moveRight) - Number(this.moveLeft);
    this.direction.normalize();

    if (this.moveForward || this.moveBackward) this.velocity.z -= this.direction.z * speed * delta;
    if (this.moveLeft || this.moveRight) this.velocity.x -= this.direction.x * speed * delta;

    this.camera.translateX(-this.velocity.x * delta);
    this.camera.translateZ(this.velocity.z * delta);

    this.camera.position.y = 1.6;
  }
}
