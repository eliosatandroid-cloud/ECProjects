// Data-driven animation helpers (data/animations/*.json) and equipment queries shared by the game and the model editor.

/** What a character is holding. eq = { mainHand: itemBaseId|null, offHand: itemBaseId|null } */
export function equipInfo(data, eq) {
  const main = eq && eq.mainHand ? data.items[eq.mainHand] : null;
  const off = eq && eq.offHand ? data.items[eq.offHand] : null;
  return { mainKind: main ? main.kind : null, offKind: off ? off.kind : null, shield: !!off && off.kind === 'shield', weapon: !!main, twoHanded: !!main && main.twoHanded, dual: !!main && !!off && !main.twoHanded && off.kind !== 'shield' && off.slot === 'mainHand' };
}

export function meetsNeeds(needs, info) {
  return (needs || []).every((n) => {
    switch (n) {
      case 'shield': return info.shield;
      case 'noShield': return !info.shield;
      case 'weapon': return info.weapon;
      case 'noWeapon': return !info.weapon;
      case 'twoHanded': return info.twoHanded;
      case 'oneHanded': return info.weapon && !info.twoHanded;
      case 'dualWield': return !!info.dual;
      case 'noDualWield': return !info.dual;
      default: return typeof n === 'string' && n.startsWith('kind:') ? info.mainKind === n.slice(5) : true;
    }
  });
}

/** First animation in a skill's "anim" list whose "needs" are met by what the character holds. */
export function resolveAnim(data, skill, info) {
  for (const id of (skill && skill.anim) || []) {
    const a = data.animations && data.animations[id];
    if (a && meetsNeeds(a.needs, info)) return a;
  }
  return null;
}

/** Interpolated rotation (degrees) of a track at phase t (0..1), smooth between keys. */
export function sample(keys, t) {
  if (t <= keys[0].t) return keys[0].rot;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t <= b.t) {
      let u = (t - a.t) / Math.max(1e-6, b.t - a.t);
      u = u * u * (3 - 2 * u);
      return [a.rot[0] + (b.rot[0] - a.rot[0]) * u, a.rot[1] + (b.rot[1] - a.rot[1]) * u, a.rot[2] + (b.rot[2] - a.rot[2]) * u];
    }
  }
  return keys[keys.length - 1].rot;
}
