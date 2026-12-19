'use strict';

// Keep bookmarks from the original homepage working during the redesign.
const oldAnchors = ['problem', 'sensors', 'prototype', 'workflow', 'team', 'evidence', 'contact'];
if (oldAnchors.includes(location.hash.slice(1))) {
  location.replace('overview.html' + location.hash);
}

const get = (id) => document.getElementById(id);
const menuToggle = document.querySelector('.menu-toggle');
const menu = get('menu');

function setMenu(open) {
  menuToggle.setAttribute('aria-expanded', String(open));
  menu.classList.toggle('open', open);
}

menuToggle.addEventListener('click', () => {
  setMenu(!menu.classList.contains('open'));
  if (menu.classList.contains('open')) menu.firstElementChild.focus({ preventScroll: true });
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.classList.contains('open')) {
    setMenu(false);
    menuToggle.focus();
  }
});
document.addEventListener('focusin', (event) => {
  if (!menu.contains(event.target) && event.target !== menuToggle) setMenu(false);
});
document.addEventListener('click', (event) => {
  if (!menuToggle.contains(event.target)) setMenu(false);
});
matchMedia('(max-width: 760px)').addEventListener('change', () => setMenu(false));

// Native dialogs provide focus containment and Escape handling.
const defaultStatus = get('status').textContent;
for (const trigger of document.querySelectorAll('[data-dialog]')) {
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.addEventListener('click', (event) => {
    event.preventDefault();
    const source = trigger.closest('dialog');
    source?.close();
    if (menu.classList.contains('open')) menuToggle.focus();
    const sheet = get(trigger.dataset.dialog);
    get('status').textContent = defaultStatus;
    sheet.showModal();
    sheet.scrollTop = 0;
  });
}
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('a[href^="#"]')) dialog.close();
    if (event.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      dialog.close();
    }
  });
}
get('copy').addEventListener('click', async () => {
  const address = document.querySelector('.address a');
  try {
    await navigator.clipboard.writeText(address.textContent);
    get('status').textContent = 'Email address copied.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(address);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    get('status').textContent = 'Address selected. Use Copy to save it.';
  }
});

// The gallery changes only on request. All views have equivalent button controls.
const stage = document.querySelector('.stage');
const renders = stage.querySelectorAll('.render');
const names = ['Chest band', 'Module', 'Sensor side'];
let currentView = 0;

function stepView(delta) {
  currentView = (currentView + delta + renders.length) % renders.length;
  renders.forEach((image, index) => { image.hidden = index !== currentView; });
  stage.querySelector('.float').dataset.view = currentView;
  get('view-index').textContent = String(currentView + 1).padStart(2, '0');
  get('view-name').textContent = names[currentView];
  document.querySelector('.counter').style.setProperty('--progress', (currentView + 1) * 100 / renders.length + '%');
}
get('previous').addEventListener('click', () => stepView(-1));
get('next').addEventListener('click', () => stepView(1));
document.querySelector('.viewer').addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') stepView(-1);
  if (event.key === 'ArrowRight') stepView(1);
});
let start;
stage.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.target.closest('button')) return;
  stage.setPointerCapture(event.pointerId);
  start = { x: event.clientX, y: event.clientY, pointer: event.pointerId };
});
stage.addEventListener('pointercancel', () => { start = null; });
// Keep a quick horizontal swipe from initiating browser momentum that eats
// the next tap. Vertical scrolling and multi-touch zoom stay native.
stage.addEventListener('touchmove', (event) => {
  if (!start || !event.cancelable || event.touches.length !== 1) return;
  const dx = Math.abs(event.touches[0].clientX - start.x);
  const dy = Math.abs(event.touches[0].clientY - start.y);
  if (dx > Math.max(8, 1.5 * dy)) event.preventDefault();
}, { passive: false });
stage.addEventListener('pointerup', (event) => {
  if (!start || event.pointerId !== start.pointer) return;
  const dx = event.clientX - start.x;
  const dy = event.clientY - start.y;
  if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.5)) stepView(dx < 0 ? 1 : -1);
  start = null;
});

// Fictional training example. No recordings, inputs, model calls or patient data.
const days = {
  1: {
    pulse: 74, activity: 'At rest', audio: 'Clear', next: 4,
    title: 'A first reading at home.',
    detail: 'The person is seated. Their resting pulse gives the team a point of comparison for the rest of the week.'
  },
  4: {
    pulse: 96, activity: 'Walking', audio: 'Obscured', next: 7,
    title: 'The pulse rose during a walk.',
    detail: 'Movement masks the breathing sounds. How quickly did the pulse settle after the walk?'
  },
  7: {
    pulse: 96, activity: 'At rest', audio: 'Clear', next: 1,
    title: 'This time, the person is sitting still.',
    detail: 'Resting pulse is up 22 bpm since day 1. A call could start with “How has your breathing felt today?”'
  }
};

// Illustrative optical pulse shapes, movement and audio envelopes.
// The two 96 bpm examples use the same trace so the context is easy to compare.
function drawTrace(id, sample) {
  const points = [];
  for (let i = 0; i <= 720; i++) {
    const y = Math.max(3, Math.min(77, 40 - sample(i / 2)));
    points.push((i / 2) + ' ' + y.toFixed(1));
  }
  get(id).setAttribute('d', 'M' + points.join(' L'));
}
function drawSignals(day) {
  const { sin, cos, exp, PI } = Math;
  const walk = day.activity === 'Walking';
  const peak = (x, width) => exp(-((x / width) ** 2));

  drawTrace('heart', (x) => {
    const t = (x * day.pulse / 5400) % 1;
    return 42 * peak(t - .25, .095) + 15 * peak(t - .48, .13) - 13 + 2 * sin(x / 22);
  });
  drawTrace('motion', (x) => {
    const noise = 2 * sin(1.8 * x) * cos(.71 * x) + 1.2 * sin(.31 * x);
    if (!walk) return noise + 2 * sin(x / 18);
    const t = x * PI / 22;
    return noise + (17 * sin(t) + 8 * cos(2 * t) - 6 * sin(3 * t)) * (1 + .16 * sin(x / 20));
  });
  drawTrace('breath', (x) => {
    const noise = sin(x * 2.71) + cos(5.57 * x) * sin(2.14 * x) + .5 * cos(4.12 * x);
    const envelope = walk ? 11 + 5 * cos(x / 7) : 1 + 10 * sin(x / 33) ** 4;
    return noise * envelope;
  });
}

const selectors = document.querySelectorAll('[data-day]');
const traces = document.querySelector('.signals');
function showDay(number) {
  const day = days[number];
  selectors.forEach((button) => button.setAttribute('aria-pressed', String(Number(button.dataset.day) === number)));
  get('stamp').textContent = 'Day 0' + number + '  /  ' + day.activity;
  get('bpm').textContent = day.pulse;
  get('activity').textContent = day.activity;
  get('audio').textContent = day.audio;
  get('insight').textContent = day.title;
  get('context').textContent = day.detail;
  get('compare').querySelector('span').textContent = 'Compare with day ' + day.next;
  get('compare').dataset.next = day.next;
  drawSignals(day);
  traces.classList.remove('replay');
  void traces.offsetWidth;
  traces.classList.add('replay');
}
selectors.forEach((button) => button.addEventListener('click', () => showDay(Number(button.dataset.day))));
get('compare').addEventListener('click', () => showDay(Number(get('compare').dataset.next)));
showDay(4);
