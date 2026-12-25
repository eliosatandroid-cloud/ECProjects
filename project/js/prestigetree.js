/* v64: the skill trees of the prestige towers. What only one of them can learn stands in its own files (data/towertree/<tower>_<n>.json); what they all share
 * is written once (data/towertree/pr_*.json, "tree": "prestige") and copied here for every one of them that can use it, when the game starts. Written by tools/gen_prestige_trees.py. */

/** Called once, after the language is known. */
export function growPrestigeTrees(data) {
  const all = data.towertree, L = Object.values(all).filter((n) => n.tree === 'prestige'), C = ((data.game.towers || {}).prestige || {}).creep || {}; for (const n of L) delete all[n.id];
  const dearer = (n) => { if (!n.thrift) n.effects = [...n.effects, { stat: 'buildCostPct', mode: 'add', perPoint: C.build ?? 0.02 }, { stat: 'upgradeCostPct', mode: 'add', perPoint: C.upgrade ?? 0.01 }]; return n; };
  for (const n of Object.values(all)) if ((data.towers[n.tree] || {}).prestige) dearer(n);
  for (const t of Object.values(data.towers)) {
    if (!t.prestige) continue; const U = t.upgrades || {}, can = { ...U, power: U.power || (!U.damage && t.attack) }, mine = L.filter((n) => !n.needs || can[n.needs]), id = (k) => `${t.id}-${k.slice(3)}`, has = new Set(mine.map((n) => n.id));
    const el = (t.attack || t.power || {}).damageType, gem = U.damage && el ? (Object.values(data.materials).find((m) => m.kind === 'gem' && m.element === el) || {}).id : ((all[t.id + '_1'] || {}).cost || {}).gem; // ("ownGem": paid with the gem of what the tower deals)
    for (const n of mine) {
      const want = (n.requires || []).filter((k) => has.has(k)), root = mine.find((m) => m.branch === n.branch && !m.requires), req = want.length ? want : n.requires && root ? [root.id] : null; // (what it hangs on is not for this tower: then on the root)
      const q = { ...n, id: id(n.id), tree: t.id, branch: id(root ? root.id : n.branch) }; delete q.requires; if (n.ownGem && gem) q.cost = { ...n.cost, gem }; if (req) q.requires = req.map(id); all[q.id] = dearer(q);
    }
  }
}
