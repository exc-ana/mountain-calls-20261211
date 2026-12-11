// Boot and the one loop: a turn-based game, so the loop only drains queued
// keys and repaints. ?seed=N fixes the mountain. ?shot=start|encounter|return|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, EVENT_OVER, EVENT_WIN } from './config.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 11;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
world.build(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(window);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let announced = '';

  function announce(message) {
    if (message !== announced) {
      status.textContent = message;
      announced = message;
    }
  }

  function startGame() {
    world.build(seed);
    screen = SCREEN_PLAY;
    announce(`Playing. Seed ${seed}. ${world.state.questTitle}.`);
  }

  function endGame() {
    screen = world.state.won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.turns > best) {
      best = world.state.turns;
      saveBest(best);
    }
    announce(world.state.won ? `You came down alive. ${world.state.turns} turns.` : `The mountain keeps you. ${world.state.turns} turns.`);
  }

  function handleAction(action) {
    if (action.type === 'confirm') {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (world.state.over) {
      endGame();
      return;
    }
    if (action.type === 'move') {
      if (world.state.encounter) return;
      const events = world.step(action.dx, action.dy);
      if (events & EVENT_WIN || events & EVENT_OVER) endGame();
    } else if (action.type === 'choice') {
      if (!world.state.encounter) return;
      const events = world.actEncounter(action.choice);
      if (events & EVENT_WIN || events & EVENT_OVER) endGame();
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    for (const action of input.takeActions()) handleAction(action);
    if (world.state.over && screen === SCREEN_PLAY) endGame();
    renderer.draw(world, screen, best);
  }

  announce('When the Mountain Calls. Press Enter to climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
