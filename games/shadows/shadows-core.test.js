const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("./shadows-core.js");

const card = (rank, id = rank * 10, suit = "S") => ({ id, rank, suit: rank === 14 ? "X" : suit });

/** A state where you (seat 0) are mid-turn with this draw pile (LAST = next) and row. */
function midTurn(pileRanks, rowRanks = [], extra = {}) {
  const s = S.newGame(1);
  const you = Object.assign({}, s.players[0], { pile: pileRanks.map((r, i) => card(r, 100 + i)) });
  return Object.assign({}, s, { players: [you, s.players[1]], row: rowRanks.map((r, i) => card(r, 200 + i)) }, extra);
}

function allIds(s) {
  return [
    ...s.players.flatMap((p) => p.pile.concat(p.discard)),
    ...s.row, ...s.banished, ...s.cabinet.filter(Boolean), ...s.supply,
  ].map((c) => c.id).sort((a, b) => a - b);
}
const ALL = Array.from({ length: 54 }, (_, i) => i);

test("deals both players 2,2,3,3,4,5,6,7 from one deck plus two Jokers", () => {
  const s = S.newGame(3);
  for (const p of s.players) assert.deepEqual(p.pile.map((c) => c.rank).sort((a, b) => a - b), [2, 2, 3, 3, 4, 5, 6, 7]);
  assert.equal(s.cabinet.length, 5);
  assert.deepEqual(allIds(s), ALL);
  assert.equal(s.seat, S.YOU);
  assert.equal(s.phase, "draw");
});

test("a repeated rank is a shadow; lanterns banish one shadow each", () => {
  assert.equal(S.castsShadow([card(4)], [], card(4)), true);
  assert.equal(S.castsShadow([card(4)], [], card(5)), false);
  assert.equal(S.castsShadow([card(4), card(1)], [], card(4)), false);
  assert.equal(S.castsShadow([card(4), card(1)], [card(4)], card(4)), true, "the lantern is spent");
  assert.equal(S.castsShadow([card(14)], [], card(1)), false, "lanterns never cast shadows");
});

test("drawing a shadow with a lit lantern banishes it and the turn goes on", () => {
  const s = S.draw(midTurn([9, 7], [7, 14]));
  assert.equal(s.phase, "draw");
  assert.deepEqual(s.banished.map((c) => c.rank), [7]);
  assert.deepEqual(s.row.map((c) => c.rank), [7, 14]);
  assert.equal(S.lanternsLit(s.row, s.banished), 0);
});

test("a shadow scores nothing; stopping scores 1 a card (J/Q/K 2) and coins", () => {
  let s = S.draw(midTurn([6], [6, 9]));
  assert.equal(s.phase, "shadow");
  assert.equal(S.stop(s), null, "can't bank after a shadow");
  s = S.endTurn(s);
  assert.equal(s.players[0].score, 0);
  assert.equal(s.log[0].outcome, "shadow");
  const t = S.stop(midTurn([3], [2, 5, 9, 13]));
  assert.equal(t.players[0].score, 5);
  assert.equal(t.coins, 16);
  assert.equal(t.phase, "shop");
  assert.equal(S.rowCoins([card(1), card(12), card(10)]), 11);
});

test("shadow chance counts pile cards that would cast an unbanished shadow", () => {
  assert.equal(S.shadowChance(midTurn([4, 4, 6, 9], [4])), 0.5);
  assert.equal(S.shadowChance(midTurn([4, 4, 6, 9], [4, 1])), 0);
  assert.equal(S.lurking(midTurn([4, 4, 6, 9], [4]), 4), 2);
});

test("you must draw before stopping; illegal moves return null", () => {
  const s = S.newGame(5);
  assert.equal(S.stop(s), null);
  assert.equal(S.endTurn(s), null);
  assert.equal(S.buy(s, 0), null);
});

test("buying moves the card to your discard, refills the slot and spends coins", () => {
  const s = Object.assign(S.stop(midTurn([3], [2])), { coins: 50 });
  const c = s.cabinet[0];
  const t = S.buy(s, 0);
  assert.ok(t.players[0].discard.includes(c));
  assert.ok(!t.cabinet.includes(c));
  assert.equal(t.coins, 50 - S.price(c));
  assert.equal(S.price({ rank: 14 }), 8);
  assert.equal(S.price({ rank: 1 }), 6);
  assert.equal(S.price({ rank: 12 }), 5);
  assert.equal(S.price({ rank: 7 }), 7);
});

test("the first player alternates each round", () => {
  assert.deepEqual([1, 2, 3, 4].map(S.firstSeat), [0, 1, 0, 1]);
  let s = S.newGame(2);
  const starts = [];
  while (s.phase !== "over" && s.round <= 3) {
    if (s.phase === "draw" && s.row.length === 0) starts.push(s.seat);
    s = S.applyMove(s, S.ghostMove(s));
  }
  assert.deepEqual(starts.slice(0, 6), [0, 1, 1, 0, 0, 1]);
});

test("full games: someone reaches the target, equal turns, every card kept, scores like the sim", () => {
  let total = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const end = S.playOut(S.newGame(seed));
    assert.equal(end.phase, "over");
    assert.ok(Math.max(end.players[0].score, end.players[1].score) >= S.TARGET);
    assert.equal(end.log.filter((l) => l.seat === 0).length, end.log.filter((l) => l.seat === 1).length);
    assert.deepEqual(allIds(end), ALL);
    total += end.players[0].score + end.players[1].score;
  }
  const mean = total / 120;
  assert.ok(mean > 30 && mean < 48, `mean score ${mean}`);
});

test("is deterministic per seed", () => {
  const a = S.playOut(S.newGame(9)).players.map((p) => p.score);
  const b = S.playOut(S.newGame(9)).players.map((p) => p.score);
  assert.deepEqual(a, b);
});

test("the Ghost chases in the last round when you already reached the target", () => {
  const base = midTurn([2, 3, 4, 5, 6, 7], [9]);
  const ghost = Object.assign({}, base.players[1], { pile: [card(2), card(3), card(6)], score: 35 });
  const you = Object.assign({}, base.players[0], { score: 46 });
  const s = Object.assign({}, base, { seat: 1, turnInRound: 1, players: [you, ghost], row: [card(9)] });
  assert.equal(S.ghostMove(s).type, "draw", "35 + 1 doesn't beat 46");
});

/** You (seat 0) banked with these coins and this Cabinet. */
function shop(cabinetRanks, coins) {
  const s = S.newGame(5);
  return Object.assign({}, s, { phase: "shop", coins, cabinet: cabinetRanks.map((r, i) => card(r, 300 + i)) });
}

test("a curse costs price + 4 and sends the card to the Ghost's discard", () => {
  let s = shop([3, 9], 7);
  assert.equal(S.canCurse(s, 0), true);
  assert.equal(S.canCurse(s, 1), false); // 9 + 4 = 13
  const top = s.supply[s.supply.length - 1];
  s = S.curse(s, 0);
  assert.equal(s.coins, 0);
  assert.deepEqual(s.players[S.GHOST].discard.map((c) => c.id), [300]);
  assert.equal(s.players[S.YOU].discard.length, 0);
  assert.deepEqual(s.cabinet[0], top);
});

test("one curse per turn; buying still works; the log records it", () => {
  let s = shop([2, 2, 3], 20);
  s = S.curse(s, 0);
  assert.equal(S.curse(s, 1), null);
  s = S.buy(s, 2);
  assert.deepEqual(s.players[S.YOU].discard.map((c) => c.id), [302]);
  s = S.endTurn(s);
  assert.deepEqual(s.log[0].cursed.map((c) => c.id), [300]);
  assert.deepEqual(s.cursed, []);
});

test("the Ghost curses with leftover coins: the rank you own most, cheapest first, never a lantern", () => {
  const s = Object.assign(shop([1, 9, 4, 3], 30), { seat: S.GHOST }); // you own 2x 3, 1x 4, no 9
  assert.deepEqual(S.ghostCurse(s), { type: "curse", slot: 3 });
  assert.equal(S.ghostCurse(Object.assign(shop([1, 9, 14], 30), { seat: S.GHOST })), null);
  // Buying comes first: with a new rank affordable, the Ghost buys before it curses.
  assert.equal(S.ghostMove(Object.assign(shop([9, 3], 30), { seat: S.GHOST })).type, "buy");
});

test("full games with curses keep every card", () => {
  for (let seed = 1; seed <= 40; seed++) assert.deepEqual(allIds(S.playOut(S.newGame(seed))), ALL);
});
