const STORAGE_KEY = 'apex_horizon_racing_v1';

const DEFAULT_DATA = {
  unlockedPhase: 1,
  phaseResults: {},
  coins: 150,
  totalHighScore: 0,
  unlockedCars: ['apex-gt'],
  selectedCar: 'apex-gt',
  carColors: {
    'apex-gt': '#e53935',
    'vortex-rs': '#00b0ff',
    'titan-x': '#ffb300',
    'spectre-v12': '#00e676',
    'chronos-neon': '#d500f9'
  },
  soundEnabled: true,
  musicEnabled: true,
  forceTouchControls: false
};

export class StorageManager {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_DATA);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_DATA),
        ...parsed,
        phaseResults: { ...(parsed.phaseResults || {}) },
        carColors: { ...DEFAULT_DATA.carColors, ...(parsed.carColors || {}) },
        unlockedCars: Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length
          ? parsed.unlockedCars
          : ['apex-gt']
      };
    } catch {
      return structuredClone(DEFAULT_DATA);
    }
  }

  save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }

  resetAll() {
    this.data = structuredClone(DEFAULT_DATA);
    this.save();
  }

  getUnlockedPhase() {
    return Math.min(20, Math.max(1, this.data.unlockedPhase || 1));
  }

  getPhaseResult(phaseId) {
    return this.data.phaseResults[phaseId] || {
      completed: false,
      stars: 0,
      bestScore: 0,
      bestTime: null
    };
  }

  recordPhaseComplete(phaseId, { score, stars, time, coinsEarned }) {
    const prev = this.getPhaseResult(phaseId);
    const isNewBest = score > prev.bestScore;

    this.data.phaseResults[phaseId] = {
      completed: true,
      stars: Math.max(prev.stars, stars),
      bestScore: Math.max(prev.bestScore, score),
      bestTime: prev.bestTime === null ? time : Math.min(prev.bestTime, time)
    };

    if (phaseId < 20 && phaseId + 1 > this.data.unlockedPhase) {
      this.data.unlockedPhase = phaseId + 1;
    }

    this.data.coins += Math.max(0, Math.round(coinsEarned));
    this.data.totalHighScore = this.getTotalBestScore();
    this.save();

    return { isNewBest, prevBest: prev.bestScore };
  }

  getTotalStars() {
    let total = 0;
    for (let i = 1; i <= 20; i++) {
      total += this.getPhaseResult(i).stars;
    }
    return total;
  }

  getTotalBestScore() {
    let total = 0;
    for (let i = 1; i <= 20; i++) {
      total += this.getPhaseResult(i).bestScore;
    }
    return total;
  }

  getCoins() {
    return this.data.coins || 0;
  }

  addCoins(amount) {
    this.data.coins = Math.max(0, (this.data.coins || 0) + Math.round(amount));
    this.save();
  }

  spendCoins(amount) {
    if (this.getCoins() < amount) return false;
    this.data.coins -= amount;
    this.save();
    return true;
  }

  isCarUnlocked(carId) {
    return this.data.unlockedCars.includes(carId);
  }

  unlockCar(carId, cost) {
    if (this.isCarUnlocked(carId)) return true;
    if (!this.spendCoins(cost)) return false;
    this.data.unlockedCars.push(carId);
    this.data.selectedCar = carId;
    this.save();
    return true;
  }

  getSelectedCar() {
    return this.data.selectedCar || 'apex-gt';
  }

  setSelectedCar(carId) {
    if (this.isCarUnlocked(carId)) {
      this.data.selectedCar = carId;
      this.save();
    }
  }

  getCarColor(carId, fallback = '#e53935') {
    return this.data.carColors[carId] || fallback;
  }

  setCarColor(carId, hex) {
    this.data.carColors[carId] = hex;
    this.save();
  }

  isSoundEnabled() {
    return this.data.soundEnabled !== false;
  }

  toggleSound() {
    this.data.soundEnabled = !this.isSoundEnabled();
    this.save();
    return this.data.soundEnabled;
  }

  isTouchForced() {
    return Boolean(this.data.forceTouchControls);
  }

  toggleTouchForced() {
    this.data.forceTouchControls = !this.isTouchForced();
    this.save();
    return this.data.forceTouchControls;
  }
}
