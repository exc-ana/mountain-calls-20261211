// When the Mountain Calls — keyboard input. Turns are taken one key at a time:
// arrows or hjkl to move, Enter to start or climb again, and A/D/F/H while an
// encounter holds the adventurer. Keys are queued; the main loop drains them.
export const ACTION_NONE = 0;

export function createInput(target) {
  const queue = [];
  const moveKeys = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  };
  const choiceKeys = { a: 'attack', d: 'defend', f: 'flee', h: 'herb' };

  function onKey(event) {
    const k = event.key;
    if (k === 'Enter' || k === ' ') {
      queue.push({ type: 'confirm' });
      event.preventDefault();
      return;
    }
    if (choiceKeys[k] !== undefined) {
      queue.push({ type: 'choice', choice: choiceKeys[k] });
      event.preventDefault();
      return;
    }
    if (moveKeys[k] !== undefined) {
      const [dx, dy] = moveKeys[k];
      queue.push({ type: 'move', dx, dy });
      event.preventDefault();
    }
  }

  target.addEventListener('keydown', onKey);

  return {
    takeActions() {
      return queue.splice(0, queue.length);
    },
  };
}
