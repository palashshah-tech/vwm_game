/* ============================================================
   TelemetryCollector.js — Working Memory Full Parity Engine
   Calculates Cowan's K, ANT Networks, Distractor Cost α, & Composite Score
   ============================================================ */

export class TelemetryCollector {
  constructor() {
    this.sessionStartTime = performance.now();

    // VWM Memory & Distractor Data
    this.vwmTrials = [];
    
    // ANT Flanker Horde Data
    this.antTrials = [];

    // Spatial Navigation Data
    this.spatialTrials = [];

    // Computed Summary Metrics (Identical to RankingEngine.js)
    this.summary = {
      accuracy: 100,
      kPure: 0,
      kDistractor: 0,
      distractorAlpha: 100,
      meanRT: 0,
      medianRT: 0,
      alertingEffect: 0,
      orientingEffect: 0,
      executiveConflict: 0,
      compositeScore: 0
    };
  }

  // Record Flanker Zombie Engagement Trial (ANT)
  recordAntZombieTrial({ cueType, flankerType, targetDirection, userChoice, isCorrect, rtMs }) {
    this.antTrials.push({
      cueType,      // 'none', 'center', 'spatial'
      flankerType,  // 'congruent', 'incongruent'
      targetDirection,
      userChoice,
      isCorrect,
      rtMs,
      timestamp: performance.now()
    });

    this.recalculateAllMetrics();
  }

  // Record VWM Circuit Defusal Trial (Visual Working Memory)
  recordVwmTrial({ setSize, hasDistractor, isCorrect, rtMs }) {
    this.vwmTrials.push({
      setSize,
      hasDistractor,
      isCorrect,
      rtMs,
      timestamp: performance.now()
    });

    this.recalculateAllMetrics();
  }

  recalculateAllMetrics() {
    const allTrials = [...this.antTrials, ...this.vwmTrials];
    if (allTrials.length === 0) return;

    // 1. Overall Accuracy (%)
    const correctCount = allTrials.filter(t => t.isCorrect).length;
    this.summary.accuracy = parseFloat(((correctCount / allTrials.length) * 100).toFixed(1));

    // 2. Mean & Median Reaction Times (ms)
    const validRts = allTrials.filter(t => t.isCorrect).map(t => t.rtMs).sort((a, b) => a - b);
    if (validRts.length > 0) {
      const sum = validRts.reduce((a, b) => a + b, 0);
      this.summary.meanRT = Math.round(sum / validRts.length);

      const mid = Math.floor(validRts.length / 2);
      this.summary.medianRT = validRts.length % 2 !== 0 ? validRts[mid] : Math.round((validRts[mid - 1] + validRts[mid]) / 2);
    }

    // 3. Cowan's K Calculation: K = N * (HitRate - FARate) / (1 - FARate)
    const calcK = (trials, N = 6) => {
      if (trials.length === 0) return 0;
      const hits = trials.filter(t => t.isCorrect).length;
      const total = trials.length;
      const hitRate = hits / total;
      const faRate = 1 - hitRate;
      const k = N * ((hitRate - faRate) / Math.max(0.01, 1 - faRate));
      return Math.max(0, Math.min(N, k));
    };

    const pureVwm = this.vwmTrials.filter(t => !t.hasDistractor);
    const distVwm = this.vwmTrials.filter(t => t.hasDistractor);

    this.summary.kPure = parseFloat(calcK(pureVwm, 6).toFixed(2));
    this.summary.kDistractor = parseFloat(calcK(distVwm, 6).toFixed(2));

    // 4. Distractor Cost Alpha (%) = (kDistractor / kPure) * 100
    if (this.summary.kPure > 0) {
      const alpha = (this.summary.kDistractor / this.summary.kPure) * 100;
      this.summary.distractorAlpha = parseFloat(Math.min(100, Math.max(0, alpha)).toFixed(1));
    } else {
      this.summary.distractorAlpha = 100;
    }

    // 5. ANT Attentional Networks
    const correctAnt = this.antTrials.filter(t => t.isCorrect);
    if (correctAnt.length > 0) {
      const getMedian = (filtered) => {
        if (filtered.length === 0) return 0;
        const s = filtered.map(t => t.rtMs).sort((a, b) => a - b);
        const m = Math.floor(s.length / 2);
        return s.length % 2 !== 0 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
      };

      const rtNoCue = getMedian(correctAnt.filter(t => t.cueType === 'none'));
      const rtCenterCue = getMedian(correctAnt.filter(t => t.cueType === 'center'));
      const rtSpatialCue = getMedian(correctAnt.filter(t => t.cueType === 'spatial'));

      const rtCongruent = getMedian(correctAnt.filter(t => t.flankerType === 'congruent'));
      const rtIncongruent = getMedian(correctAnt.filter(t => t.flankerType === 'incongruent'));

      this.summary.alertingEffect = Math.round(Math.max(0, rtNoCue - rtCenterCue));
      this.summary.orientingEffect = Math.round(Math.max(0, rtCenterCue - rtSpatialCue));
      this.summary.executiveConflict = Math.round(Math.max(0, rtIncongruent - rtCongruent));
    }

    // 6. Composite Score (0 - 100 Scale Formula matching Working Memory)
    const kFactor = (this.summary.kPure / 6) * 100;
    const speedScore = Math.max(0, Math.min(100, 100 - (this.summary.meanRT - 300) / 10));
    const composite = (this.summary.accuracy * 0.35) + (kFactor * 0.35) + (this.summary.distractorAlpha * 0.20) + (speedScore * 0.10);
    this.summary.compositeScore = parseFloat(Math.max(0, Math.min(100, composite)).toFixed(1));
  }

  // Generate Session Payload Compatible with Storage.js
  generatePayload() {
    return {
      name: "Tactical Operative",
      handle: "OP_ZOMBIE_01",
      email: "operative@cogscreen.local",
      completedAt: new Date().toISOString(),
      durationMs: Math.round(performance.now() - this.sessionStartTime),
      scores: {
        accuracy: this.summary.accuracy,
        kPure: this.summary.kPure,
        kDistractor: this.summary.kDistractor,
        distractorCostAlpha: this.summary.distractorAlpha,
        meanRT: this.summary.meanRT,
        medianRT: this.summary.medianRT,
        alertingEffect: this.summary.alertingEffect,
        orientingEffect: this.summary.orientingEffect,
        executiveConflict: this.summary.executiveConflict,
        compositeScore: this.summary.compositeScore
      },
      antTrials: this.antTrials,
      vwmTrials: this.vwmTrials
    };
  }
}
