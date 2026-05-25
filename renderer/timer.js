// ===== State Machine =====
const PHASE = { IDLE: 'idle', WORK: 'work', BREAK: 'break' };
const STATUS = { IDLE: 'idle', RUNNING: 'running', PAUSED: 'paused' };

const DURATIONS = {
  work: 35 * 60 * 1000,
  break: 5 * 60 * 1000,
};

const PHASE_CONFIG = {
  [PHASE.IDLE]: { label: 'Focus Time', emoji: '\u{1F345}' },
  [PHASE.WORK]: { label: 'Focus Time', emoji: '\u{1F345}' },
  [PHASE.BREAK]: { label: 'Break Time', emoji: '\u{1F375}' },
};

const state = {
  phase: PHASE.IDLE,
  status: STATUS.IDLE,
  endTime: null,
  remainingMs: DURATIONS.work,
};

// ===== DOM Elements =====
const el = {
  phaseLabel: document.getElementById('phase-label'),
  minutes: document.getElementById('minutes'),
  seconds: document.getElementById('seconds'),
  timerDisplay: document.getElementById('timer-display'),
  ringProgress: document.getElementById('ring-progress'),
  emoji: document.getElementById('emoji'),
  btnStart: document.getElementById('btn-start'),
  btnReset: document.getElementById('btn-reset'),
};

const RING_CIRCUMFERENCE = 2 * Math.PI * 90; // ~565.48

// ===== Timer Loop =====
let intervalId = null;

function startTick() {
  intervalId = setInterval(() => {
    state.remainingMs = Math.max(0, state.endTime - Date.now());
    updateDisplay();

    if (state.remainingMs <= 0) {
      onTimerExpire();
    }
  }, 200);
}

function stopTick() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

// ===== Display Update =====
let prevMinutes = '35';

function updateDisplay() {
  const totalSec = Math.ceil(state.remainingMs / 1000);
  const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');

  if (mins !== prevMinutes) {
    el.minutes.textContent = mins;
    el.minutes.classList.remove('digit-pop');
    void el.minutes.offsetWidth; // reflow
    el.minutes.classList.add('digit-pop');
    prevMinutes = mins;
  }

  el.seconds.textContent = secs;

  // Ring progress
  const totalMs = DURATIONS[state.phase] || DURATIONS.work;
  const progress = 1 - state.remainingMs / totalMs;
  const offset = RING_CIRCUMFERENCE * (1 - progress);
  el.ringProgress.style.strokeDashoffset = offset;
}

function updatePhaseUI() {
  const config = PHASE_CONFIG[state.phase];
  el.phaseLabel.textContent = config.label;
  el.emoji.textContent = config.emoji;
  document.documentElement.setAttribute('data-phase', state.phase);

  el.emoji.classList.remove('bounce');
  void el.emoji.offsetWidth;
  el.emoji.classList.add('bounce');
}

// ===== Timer Complete =====
function onTimerExpire() {
  stopTick();
  state.status = STATUS.IDLE;

  const justFinished = state.phase;

  if (state.phase === PHASE.WORK || state.phase === PHASE.IDLE) {
    state.phase = PHASE.BREAK;
    state.remainingMs = DURATIONS.break;
  } else {
    state.phase = PHASE.WORK;
    state.remainingMs = DURATIONS.work;
  }

  updatePhaseUI();
  updateDisplay();
  updateButtonState();

  // Notify via main process
  const title = justFinished === PHASE.BREAK ? 'Break is over!' : 'Focus done!';
  const body = justFinished === PHASE.BREAK
    ? 'Back to work! 35 minutes of focus.'
    : 'Time for a 5-minute break!';

  window.electronAPI.timerComplete({ title, body });
}

// ===== Button State =====
function updateButtonState() {
  if (state.status === STATUS.RUNNING) {
    el.btnStart.textContent = 'Pause';
    el.btnStart.classList.add('is-running');
    el.btnReset.disabled = false;
    el.timerDisplay.classList.remove('paused');
  } else if (state.status === STATUS.PAUSED) {
    el.btnStart.textContent = 'Resume';
    el.btnStart.classList.remove('is-running');
    el.btnReset.disabled = false;
    el.timerDisplay.classList.add('paused');
  } else {
    el.btnStart.textContent = 'Start';
    el.btnStart.classList.remove('is-running');
    el.btnReset.disabled = state.phase === PHASE.IDLE && state.remainingMs === DURATIONS.work;
    el.timerDisplay.classList.add('paused');
  }
}

// ===== Actions =====
function startTimer() {
  if (state.status === STATUS.PAUSED) {
    state.status = STATUS.RUNNING;
    state.endTime = Date.now() + state.remainingMs;
    startTick();
  } else {
    // IDLE -> RUNNING
    if (state.phase === PHASE.IDLE) {
      state.phase = PHASE.WORK;
      state.remainingMs = DURATIONS.work;
      updatePhaseUI();
    }
    state.status = STATUS.RUNNING;
    state.endTime = Date.now() + state.remainingMs;
    startTick();
  }
  updateButtonState();
}

function pauseTimer() {
  state.status = STATUS.PAUSED;
  state.remainingMs = Math.max(0, state.endTime - Date.now());
  stopTick();
  updateButtonState();
}

function resetTimer() {
  stopTick();
  state.phase = PHASE.IDLE;
  state.status = STATUS.IDLE;
  state.remainingMs = DURATIONS.work;
  state.endTime = null;
  prevMinutes = '35';
  updatePhaseUI();
  updateDisplay();
  updateButtonState();
  el.ringProgress.style.strokeDashoffset = 0;
}

// ===== Event Handlers =====
el.btnStart.addEventListener('click', () => {
  if (state.status === STATUS.RUNNING) {
    pauseTimer();
  } else {
    startTimer();
  }
});

el.btnReset.addEventListener('click', resetTimer);

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target === document.body) {
    e.preventDefault();
    if (state.status === STATUS.RUNNING) {
      pauseTimer();
    } else {
      startTimer();
    }
  }
});

// ===== Init =====
updatePhaseUI();
