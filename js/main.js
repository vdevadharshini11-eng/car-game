import { PHASES } from './levels.js';
import { CARS, PAINT_COLORS, getCarSpec } from './car.js';
import { RacingGame } from './game.js';

const $ = (id) => document.getElementById(id);

let game = null;
let currentTierFilter = 'ALL';
let garageSelectedId = 'apex-gt';

function showScreen(activeId) {
  const ids = [
    'screen-loading', 'screen-menu', 'screen-garage', 'screen-phases',
    'screen-hud', 'screen-pause', 'screen-gameover', 'screen-complete',
    'screen-victory', 'modal-help'
  ];
  for (const id of ids) {
    const el = $(id);
    if (!el) continue;
    el.classList.toggle('active', id === activeId);
  }
}

function showOverlay(overlayId, visible) {
  const el = $(overlayId);
  if (el) el.classList.toggle('active', visible);
}

function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function spawnPopup(text, color = '#00e5ff') {
  const container = $('hud-popups');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'score-popup';
  el.style.color = color;
  el.textContent = text;
  container.appendChild(el);
  window.setTimeout(() => el.remove(), 950);
}

function updateSoundIcons(enabled) {
  const icon = enabled ? '🔊' : '🔇';
  if ($('btn-menu-sound')) $('btn-menu-sound').textContent = icon;
  if ($('btn-hud-sound')) $('btn-hud-sound').textContent = icon;
}

function syncTouchControlsVisibility() {
  const mc = $('mobile-controls');
  if (!mc || !game) return;
  const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  mc.classList.toggle('visible', isTouchDevice || game.storage.isTouchForced());
}

function refreshMenuStats() {
  const unlocked = game.storage.getUnlockedPhase();
  const nextPhase = Math.min(20, unlocked);
  const selected = getCarSpec(game.storage.getSelectedCar());

  $('menu-coins').textContent = game.storage.getCoins().toLocaleString();
  $('menu-stars').textContent = `${game.storage.getTotalStars()}/60`;
  $('menu-best-score').textContent = game.storage.getTotalBestScore().toLocaleString();
  $('menu-selected-car').textContent = selected.name.toUpperCase();
  $('btn-play-label').textContent = `PLAY PHASE ${nextPhase}`;
  updateSoundIcons(game.storage.isSoundEnabled());
}

function renderGarage() {
  const coins = game.storage.getCoins();
  $('garage-coins').textContent = coins.toLocaleString();

  const carList = $('garage-car-list');
  carList.innerHTML = '';
  for (const car of CARS) {
    const unlocked = game.storage.isCarUnlocked(car.id);
    const btn = document.createElement('button');
    btn.className = `car-tab ${car.id === garageSelectedId ? 'active' : ''} ${unlocked ? '' : 'locked'}`;
    btn.textContent = car.short;
    btn.title = car.name;
    btn.addEventListener('click', () => {
      garageSelectedId = car.id;
      game.previewCar(car.id);
      renderGarage();
    });
    carList.appendChild(btn);
  }

  const car = getCarSpec(garageSelectedId);
  const unlocked = game.storage.isCarUnlocked(car.id);
  const equipped = game.storage.getSelectedCar() === car.id;

  $('garage-car-name').textContent = car.name;
  $('garage-car-tag').textContent = car.tag;
  $('garage-car-desc').textContent = car.desc;

  $('stat-speed').style.width = `${car.stats.speed}%`;
  $('stat-speed-val').textContent = car.stats.speed;
  $('stat-accel').style.width = `${car.stats.accel}%`;
  $('stat-accel-val').textContent = car.stats.accel;
  $('stat-handling').style.width = `${car.stats.handling}%`;
  $('stat-handling-val').textContent = car.stats.handling;
  $('stat-armor').style.width = `${car.stats.armor}%`;
  $('stat-armor-val').textContent = car.stats.armor;

  const colorsWrap = $('garage-colors');
  colorsWrap.innerHTML = '';
  const activeColor = game.storage.getCarColor(car.id);
  for (const c of PAINT_COLORS) {
    const sw = document.createElement('button');
    sw.className = `color-swatch ${c.hex.toLowerCase() === activeColor.toLowerCase() ? 'active' : ''}`;
    sw.style.background = c.hex;
    sw.title = c.name;
    sw.addEventListener('click', () => {
      game.applyCarColor(car.id, c.hex);
      renderGarage();
    });
    colorsWrap.appendChild(sw);
  }

  const actionBtn = $('btn-garage-action');
  if (equipped) {
    actionBtn.textContent = '✓ EQUIPPED';
    actionBtn.disabled = true;
  } else if (unlocked) {
    actionBtn.textContent = 'SELECT CAR';
    actionBtn.disabled = false;
  } else {
    actionBtn.textContent = `UNLOCK • ● ${car.cost.toLocaleString()}`;
    actionBtn.disabled = coins < car.cost;
  }
}

function renderPhaseGrid() {
  $('phases-stars').textContent = `${game.storage.getTotalStars()}/60`;
  $('phases-coins').textContent = game.storage.getCoins().toLocaleString();

  const unlockedMax = game.storage.getUnlockedPhase();
  const grid = $('phase-grid');
  grid.innerHTML = '';

  const filtered = currentTierFilter === 'ALL'
    ? PHASES
    : PHASES.filter((p) => p.tier === currentTierFilter);

  for (const phase of filtered) {
    const isUnlocked = phase.id <= unlockedMax;
    const res = game.storage.getPhaseResult(phase.id);

    const card = document.createElement('div');
    card.className = `phase-card ${isUnlocked ? '' : 'locked'}`;

    const starsHtml = [1, 2, 3]
      .map((s) => `<span class="${res.stars >= s ? 'earned' : ''}">★</span>`)
      .join('');

    card.innerHTML = `
      <div class="phase-banner" style="background: ${phase.bannerGradient}">
        <span class="phase-num">P${phase.id}</span>
        <span>${phase.tier}</span>
      </div>
      <div class="phase-body">
        <div class="phase-title">${phase.name}</div>
        <div class="phase-desc">${phase.shortDesc}</div>
        <div class="phase-footer">
          <div class="phase-stars">${starsHtml}</div>
          <span>${res.completed ? `BEST: ${res.bestScore.toLocaleString()}` : `${phase.length}m`}</span>
        </div>
      </div>
      ${isUnlocked ? '' : '<div class="phase-lock-overlay">🔒</div>'}
    `;

    if (isUnlocked) {
      card.addEventListener('click', () => {
        game.startPhase(phase.id);
      });
    }

    grid.appendChild(card);
  }
}

function updateHUD(data) {
  const { phase } = data;
  $('hud-speed').textContent = data.kmh;
  $('hud-gear').textContent = data.gear;

  // Speedometer SVG arc (dasharray 220)
  const arcOffset = 220 - Math.min(1, data.speedRatio) * 220;
  $('speedo-arc').style.strokeDashoffset = arcOffset.toFixed(1);

  // Speed lines at high speed
  $('speed-lines').style.opacity = data.speedRatio > 0.78 ? ((data.speedRatio - 0.78) * 3.4).toFixed(2) : '0';

  // Timer
  const timerEl = $('hud-timer');
  timerEl.textContent = formatTime(data.timeRemaining);
  timerEl.parentElement.classList.toggle('urgent', data.timeRemaining <= 10);

  // Distance & Progress bar
  const pct = Math.min(100, (data.distance / data.length) * 100);
  $('hud-distance').textContent = `${Math.min(data.length, data.distance)}m / ${data.length}m`;
  $('hud-progress-fill').style.width = `${pct.toFixed(1)}%`;

  // AI racers progress markers
  const markers = $('hud-progress-markers');
  if (phase.missionType === 'race' && data.aiProgress.length) {
    $('hud-position').classList.remove('hidden');
    $('hud-position').textContent = `POS ${data.raceInfo.position}/${data.raceInfo.total}`;
    markers.innerHTML = data.aiProgress
      .map((a) => `<span class="ai-dot" style="left:${a.pct.toFixed(1)}%;background:${a.color}"></span>`)
      .join('');
  } else {
    $('hud-position').classList.add('hidden');
    markers.innerHTML = '';
  }

  // Score & Coins
  $('hud-score').textContent = data.score.toLocaleString();
  $('hud-coins').innerHTML = `<span class="coin-icon">●</span> ${data.coins}`;

  // Mission Objective Dynamic Update
  const objEl = $('hud-objective-text');
  if (phase.missionType === 'coins') {
    const done = data.coins >= phase.targetCoins;
    objEl.textContent = `${done ? '✓ ' : ''}Coins ${data.coins}/${phase.targetCoins}`;
    objEl.style.color = done ? '#00e676' : '#ffd54f';
  } else if (phase.missionType === 'speed') {
    objEl.textContent = data.speedTargetMet
      ? `✓ ${phase.targetSpeedKmh} KM/H HIT!`
      : `Hit ${phase.targetSpeedKmh} KM/H (Best ${data.topSpeed})`;
    objEl.style.color = data.speedTargetMet ? '#00e676' : '#00e5ff';
  } else if (phase.missionType === 'stunts') {
    const done = data.stunts >= phase.targetStunts;
    objEl.textContent = `${done ? '✓ ' : ''}Jumps ${data.stunts}/${phase.targetStunts}`;
    objEl.style.color = done ? '#00e676' : '#ffb300';
  } else if (phase.missionType === 'race') {
    objEl.textContent = `Place #${data.raceInfo.position}/${data.raceInfo.total} (Top 3)`;
    objEl.style.color = data.raceInfo.position <= 3 ? '#00e676' : '#ff5252';
  } else {
    objEl.textContent = phase.missionText;
    objEl.style.color = '#00e5ff';
  }

  // Health Bar
  const hp = Math.max(0, Math.round(data.healthPct));
  $('hud-health-val').textContent = `${hp}%`;
  const fill = $('hud-health-fill');
  fill.style.width = `${hp}%`;
  fill.style.background = hp > 55
    ? 'linear-gradient(90deg, #00e676, #aeea00)'
    : hp > 28
      ? 'linear-gradient(90deg, #ffb300, #ffd54f)'
      : 'linear-gradient(90deg, #ff1744, #ff5252)';

  // Damage flash vignette
  $('damage-vignette').style.opacity = data.hitFlash.toFixed(2);

  // Drift badge
  $('hud-drift-badge').classList.toggle('hidden', !data.isDrifting);

  // Alerts
  const alertEl = $('hud-alert');
  if (data.policeWarning) {
    alertEl.textContent = '🚨 POLICE RIGHT BEHIND YOU!';
    alertEl.classList.remove('hidden');
  } else if (data.bridgeWarning) {
    alertEl.textContent = '⚠ NARROW OPEN BRIDGE — STAY CENTERED!';
    alertEl.classList.remove('hidden');
  } else {
    alertEl.classList.add('hidden');
  }
}

function bindUIButtons() {
  // Main Menu
  $('btn-play').addEventListener('click', () => {
    game.audio.unlock();
    const next = Math.min(20, game.storage.getUnlockedPhase());
    game.startPhase(next);
  });

  $('btn-phases').addEventListener('click', () => {
    game.audio.unlock();
    renderPhaseGrid();
    showScreen('screen-phases');
  });

  $('btn-garage').addEventListener('click', () => {
    game.audio.unlock();
    garageSelectedId = game.storage.getSelectedCar();
    game.enterShowroom('garage', garageSelectedId);
    renderGarage();
    showScreen('screen-garage');
  });

  $('btn-help').addEventListener('click', () => {
    showOverlay('modal-help', true);
  });
  $('btn-help-close').addEventListener('click', () => {
    showOverlay('modal-help', false);
  });

  $('btn-menu-sound').addEventListener('click', () => game.toggleSound());
  $('btn-hud-sound').addEventListener('click', () => game.toggleSound());
  $('btn-hud-cam').addEventListener('click', () => game.cycleCamera());
  $('btn-hud-pause').addEventListener('click', () => game.togglePause());

  $('btn-reset-progress').addEventListener('click', () => {
    if (window.confirm('Reset all unlocked phases, stars, coins, and garage progress?')) {
      game.storage.resetAll();
      garageSelectedId = game.storage.getSelectedCar();
      game.enterShowroom('menu', garageSelectedId);
      refreshMenuStats();
      renderPhaseGrid();
    }
  });

  // Garage
  $('btn-garage-back').addEventListener('click', () => {
    game.enterShowroom('menu', game.storage.getSelectedCar());
    refreshMenuStats();
    showScreen('screen-menu');
  });

  $('btn-garage-action').addEventListener('click', () => {
    const car = getCarSpec(garageSelectedId);
    if (!game.storage.isCarUnlocked(car.id)) {
      if (game.storage.unlockCar(car.id, car.cost)) {
        game.audio.playVictory(false);
        spawnPopup(`${car.name} UNLOCKED!`, '#ffd54f');
      }
    } else {
      game.storage.setSelectedCar(car.id);
    }
    renderGarage();
    refreshMenuStats();
  });

  // Phase Select
  $('btn-phases-back').addEventListener('click', () => {
    refreshMenuStats();
    showScreen('screen-menu');
  });

  document.querySelectorAll('.tier-filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tier-filter').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentTierFilter = btn.dataset.tier || 'ALL';
      renderPhaseGrid();
    });
  });

  // Pause
  $('btn-resume').addEventListener('click', () => game.togglePause());
  $('btn-pause-restart').addEventListener('click', () => game.startPhase(game.currentPhase.id));
  $('btn-pause-touch').addEventListener('click', () => {
    game.storage.toggleTouchForced();
    syncTouchControlsVisibility();
  });
  $('btn-pause-phases').addEventListener('click', () => {
    game.enterShowroom('phases');
    renderPhaseGrid();
    showScreen('screen-phases');
  });
  $('btn-pause-menu').addEventListener('click', () => {
    game.enterShowroom('menu');
    refreshMenuStats();
    showScreen('screen-menu');
  });

  // Game Over
  $('btn-go-retry').addEventListener('click', () => game.startPhase(game.currentPhase.id));
  $('btn-go-garage').addEventListener('click', () => {
    garageSelectedId = game.storage.getSelectedCar();
    game.enterShowroom('garage', garageSelectedId);
    renderGarage();
    showScreen('screen-garage');
  });
  $('btn-go-phases').addEventListener('click', () => {
    game.enterShowroom('phases');
    renderPhaseGrid();
    showScreen('screen-phases');
  });
  $('btn-go-menu').addEventListener('click', () => {
    game.enterShowroom('menu');
    refreshMenuStats();
    showScreen('screen-menu');
  });

  // Phase Complete
  $('btn-next-phase').addEventListener('click', () => {
    const nextId = Math.min(20, game.currentPhase.id + 1);
    game.startPhase(nextId);
  });
  $('btn-complete-replay').addEventListener('click', () => game.startPhase(game.currentPhase.id));
  $('btn-complete-phases').addEventListener('click', () => {
    game.enterShowroom('phases');
    renderPhaseGrid();
    showScreen('screen-phases');
  });
  $('btn-complete-menu').addEventListener('click', () => {
    game.enterShowroom('menu');
    refreshMenuStats();
    showScreen('screen-menu');
  });

  // Championship Victory
  $('btn-vic-garage').addEventListener('click', () => {
    garageSelectedId = game.storage.getSelectedCar();
    game.enterShowroom('garage', garageSelectedId);
    renderGarage();
    showScreen('screen-garage');
  });
  $('btn-vic-replay').addEventListener('click', () => game.startPhase(20));
  $('btn-vic-phases').addEventListener('click', () => {
    game.enterShowroom('phases');
    renderPhaseGrid();
    showScreen('screen-phases');
  });
  $('btn-vic-menu').addEventListener('click', () => {
    game.enterShowroom('menu');
    refreshMenuStats();
    showScreen('screen-menu');
  });
}

function init() {
  const bar = $('loading-bar');
  const status = $('loading-status');

  try {
    bar.style.width = '40%';
    status.textContent = 'Building WebGL Renderer & 3D Showroom...';

    game = new RacingGame({
      onPhaseStart: (phase) => {
        $('hud-tier').textContent = phase.tier;
        $('hud-phase-title').textContent = `P${phase.id} • ${phase.name}`;
        $('hud-objective-text').textContent = phase.missionText;
        $('pause-phase-name').textContent = `Phase ${phase.id}: ${phase.name}`;
        $('hud-countdown').classList.add('hidden');
        $('damage-vignette').style.opacity = '0';
        $('speed-lines').style.opacity = '0';

        const tipEl = $('hud-tip');
        if (phase.tutorial) {
          tipEl.textContent = phase.tutorial;
          tipEl.classList.remove('hidden');
          window.setTimeout(() => tipEl.classList.add('hidden'), 6500);
        } else {
          tipEl.classList.add('hidden');
        }

        syncTouchControlsVisibility();
        showScreen('screen-hud');
      },
      onCountdown: (text, isGo) => {
        const el = $('hud-countdown');
        el.textContent = text;
        el.classList.toggle('go', isGo);
        el.classList.remove('hidden');
        el.style.animation = 'none';
        void el.offsetWidth;
        el.style.animation = '';
        if (isGo) {
          window.setTimeout(() => el.classList.add('hidden'), 750);
        }
      },
      onHUDUpdate: updateHUD,
      onPopup: spawnPopup,
      onDamage: (_amt, txt) => {
        if (txt) spawnPopup(txt, '#ff5252');
      },
      onPauseChange: (paused) => {
        showOverlay('screen-pause', paused);
      },
      onSoundChange: updateSoundIcons,
      onGameOver: ({ reason, distance, score, coins, topSpeed }) => {
        $('gameover-reason').textContent = reason;
        $('go-distance').textContent = `${distance}m`;
        $('go-score').textContent = score.toLocaleString();
        $('go-coins').textContent = coins;
        $('go-speed').textContent = `${topSpeed} km/h`;
        showScreen('screen-gameover');
      },
      onComplete: ({ phase, stars, totalScore, coinsEarned, breakdown, isNewBest }) => {
        $('complete-title').textContent = `Phase ${phase.id} • ${phase.name}`;
        $('complete-best-badge').classList.toggle('hidden', !isNewBest);

        const starEls = $('complete-stars').querySelectorAll('.star');
        starEls.forEach((el, idx) => {
          el.classList.remove('earned');
          if (idx < stars) {
            window.setTimeout(() => el.classList.add('earned'), idx * 220);
          }
        });

        $('complete-breakdown').innerHTML = breakdown
          .map((row) => `<div class="breakdown-row ${row.type}"><span>${row.label}</span><strong>${row.value >= 0 ? '+' : ''}${row.value.toLocaleString()}</strong></div>`)
          .join('');

        $('complete-total-score').textContent = totalScore.toLocaleString();
        $('complete-coins-earned').textContent = coinsEarned.toLocaleString();
        $('btn-next-phase').textContent = phase.id < 20 ? `NEXT: PHASE ${phase.id + 1} →` : 'VIEW CHAMPIONSHIP';
        showScreen('screen-complete');
      },
      onVictory: ({ score, totalStars, coins }) => {
        $('vic-score').textContent = score.toLocaleString();
        $('vic-stars').textContent = `${totalStars}/60`;
        $('vic-coins').textContent = coins.toLocaleString();
        showScreen('screen-victory');
      }
    });

    bindUIButtons();
    bar.style.width = '82%';
    status.textContent = 'Preparing 20 Racing Environments...';

    game.enterShowroom('menu');
    refreshMenuStats();
    game.startLoop();

    bar.style.width = '100%';
    status.textContent = 'Ready to Race!';
    window.__APEX_READY__ = true;
    window.setTimeout(() => {
      showScreen('screen-menu');
    }, 450);
  } catch (err) {
    console.error('Initialization failed:', err);
    $('loading-error').classList.remove('hidden');
    status.textContent = 'Engine Error';
  }
}

init();
