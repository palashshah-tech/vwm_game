/* ============================================================
   BriefingPhase.js — Phase 1a 2D Blueprint Route Memorization
   ============================================================ */

export class BriefingPhase {
  constructor(onComplete) {
    this.onComplete = onComplete;
    this.route = ['A', 'B', 'A', 'C'];
    this.timer = 10;
    this.timerInterval = null;
  }

  start() {
    const modal = document.getElementById('modal-briefing');
    modal.classList.remove('hidden');

    this.renderBlueprintCanvas();

    const timerEl = document.getElementById('briefing-timer');
    this.timer = 10;
    timerEl.textContent = this.timer;

    if (this.timerInterval) clearInterval(this.timerInterval);

    this.timerInterval = setInterval(() => {
      this.timer--;
      timerEl.textContent = this.timer;
      if (this.timer <= 0) {
        this.finish();
      }
    }, 1000);

    const btnStart = document.getElementById('btn-start-infiltration');
    btnStart.onclick = () => this.finish();
  }

  finish() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    const modal = document.getElementById('modal-briefing');
    modal.classList.add('hidden');
    if (this.onComplete) this.onComplete(this.route);
  }

  renderBlueprintCanvas() {
    const canvas = document.getElementById('canvas-blueprint');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 30) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 30) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const waypoints = [
      { x: 80, y: 120, label: 'START' },
      { x: 200, y: 70, label: 'JUNCTION 1 [A]' },
      { x: 320, y: 170, label: 'JUNCTION 2 [B]' },
      { x: 440, y: 70, label: 'JUNCTION 3 [A]' },
      { x: 540, y: 120, label: 'BOMB SITE [C]' }
    ];

    ctx.beginPath();
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    waypoints.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    waypoints.forEach((pt, idx) => {
      ctx.fillStyle = idx === 0 ? '#10b981' : (idx === waypoints.length - 1 ? '#ef4444' : '#00f0ff');
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '10px "JetBrains Mono"';
      ctx.textAlign = 'center';
      ctx.fillText(pt.label, pt.x, pt.y + 22);
    });
  }
}
