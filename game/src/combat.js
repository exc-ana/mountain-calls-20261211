// When the Mountain Calls — encounters: what happens when an ordinary foe bars
// the way. The player picks one of four moves; each one is a real trade-off.
// Pure functions over the world state handed in, so the world owns the state.
import { PLAYER_DMG, HERB_HEAL, EVENT_NONE, EVENT_OVER, EVENT_QUEST, EVENT_CHANGED } from './config.js';

function playerDamage(state) {
  return PLAYER_DMG + (state.gear.includes('pick') ? 2 : 0);
}

function foeStrike(state, foe, helpers, factor) {
  const amount = Math.max(0, Math.floor(foe.dmg * factor));
  if (amount === 0) {
    helpers.log(`${foe.name} snaps at you — your guard holds.`);
    return EVENT_NONE;
  }
  return helpers.damagePlayer(amount, foe.name);
}

function removeFoe(state, foe) {
  state.foes = state.foes.filter((f) => f !== foe);
  state.foesSlain += 1;
}

function foeDies(state, foe, helpers) {
  removeFoe(state, foe);
  helpers.log(`You slay the ${foe.name}!`);
  state.encounter = null;
  if (foe.type === 'beast') {
    state.questStage = 'done';
    helpers.log('The White Beast flees down the mountain, howling. The pass is free!');
    helpers.triggerChange();
    return EVENT_QUEST | EVENT_CHANGED;
  }
  return EVENT_NONE;
}

/**
 * Resolve one encounter choice. `choice` is 'attack' | 'defend' | 'flee' | 'herb'.
 * Returns the event flags of the exchange. The encounter stays open unless the
 * foe dies, the player flees, or the player dies.
 */
export function resolveEncounter(state, choice, helpers) {
  const foe = state.encounter?.foe;
  if (!foe || state.over) return EVENT_NONE;
  let events = EVENT_NONE;

  if (choice === 'attack') {
    if (foe.type === 'beast' && !state.gear.includes('horn')) {
      helpers.log('Your blows glance off the White Beast — it fears only the Silver Horn!');
      events |= foeStrike(state, foe, helpers, 1);
      if (state.over) return events | EVENT_OVER;
      return events;
    }
    const dmg = playerDamage(state);
    foe.hp -= dmg;
    helpers.log(`You strike the ${foe.name} for ${dmg}. (${Math.max(0, foe.hp)}/${foe.maxHp} HP)`);
    if (foe.hp <= 0) return events | foeDies(state, foe, helpers);
    events |= foeStrike(state, foe, helpers, 1);
    if (state.over) return events | EVENT_OVER;
    return events;
  }

  if (choice === 'defend') {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
    helpers.log('You brace behind your pack and catch your breath. (+1 HP)');
    events |= foeStrike(state, foe, helpers, 0.5);
    if (state.over) return events | EVENT_OVER;
    return events;
  }

  if (choice === 'flee') {
    // Step to the passable neighbour farthest from the foe; the foe may land
    // one parting blow. Deterministic: neighbours in fixed order, ties by order.
    const px = state.player.x;
    const py = state.player.y;
    let best = null;
    let bestDist = -1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const nx = px + dx;
      const ny = py + dy;
      if (!helpers.isPassable(nx, ny)) continue;
      if (helpers.foeAt(nx, ny)) continue;
      const d = Math.abs(nx - foe.x) + Math.abs(ny - foe.y);
      if (d > bestDist) {
        bestDist = d;
        best = [nx, ny];
      }
    }
    if (!best) {
      helpers.log('Nowhere to run — the mountain hems you in!');
      events |= foeStrike(state, foe, helpers, 1);
      if (state.over) return events | EVENT_OVER;
      return events;
    }
    state.player.x = best[0];
    state.player.y = best[1];
    state.encounter = null;
    helpers.log(`You break away from the ${foe.name}.`);
    // A parting blow, decided by the world's own seeded chance: reuse the
    // foe's damage roll parity through its remaining health — deterministic.
    if (foe.hp % 2 === 0) {
      events |= foeStrike(state, foe, helpers, 1);
      if (state.over) return events | EVENT_OVER;
    }
    return events;
  }

  if (choice === 'herb') {
    if (state.herbs <= 0) {
      helpers.log('You have no Mountain Herb to drink.');
      return EVENT_NONE;
    }
    state.herbs -= 1;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + HERB_HEAL);
    helpers.log(`You chew a Mountain Herb. (+${HERB_HEAL} HP, ${state.herbs} left)`);
    events |= foeStrike(state, foe, helpers, 1);
    if (state.over) return events | EVENT_OVER;
    return events;
  }

  return EVENT_NONE;
}
