/*
 * Don't Draw Shadows: a two-player push-your-luck deck-builder (you vs the Ghost).
 * No DOM access, so it runs in the browser and under `node --test`.
 *
 * Rules (from the Game Lab "Pairs" design, 2026-12-06; start deck, curses and target 45 2026-12-07):
 *   - One deck + 2 Jokers. Each player starts with 2, 2, 3, 3, 4, 5, 6, 7. The rest is the shared
 *     supply; 5 cards lie face up in the Curio Cabinet (the market).
 *   - On your turn, draw cards one at a time into your row. A card whose rank is already in your
 *     row is a SHADOW: your candle goes out, and the turn scores nothing.
 *   - LANTERNS (Aces and Jokers): each one in your row banishes one shadow. The shadow card is set
 *     aside (it scores nothing) and that lantern is spent.
 *   - Stop any time: 1 point per card in your row, J/Q/K 2. Coins = face value of 2–10s, A = 1.
 *   - Buy from the Cabinet: 2–10 cost face value, J/Q/K 5, A 6, Joker 8. Bought cards go to your discard.
 *   - CURSE (once per turn, after banking): pay a Cabinet card's price + 4 to send it to your opponent's
 *     discard. A rank they already own is a new way for them to draw a shadow.
 *   - At the start of your turn, a draw pile under 5 cards gets your discard shuffled into it.
 *   - Each round both players take a turn; the first player alternates (you in odd rounds).
 *     After a round in which someone has 45+, the higher score wins.
 *
 * Card:  { id, rank: 1..14 (A=1, J/Q/K=11..13, Joker=14), suit: "S"|"H"|"D"|"C"|"X" }
 * State: { seed, target, players: [Player, Player], cabinet: (Card|null)[], supply: Card[],
 *          round, seat, turnInRound, phase: "draw"|"shadow"|"shop"|"over",
 *          row: Card[], banished: Card[], coins, bought: Card[], cursed: Card[], log: TurnLog[], winner: 0|1|"tie"|null }
 * Player: { name, pile: Card[] (LAST = next to draw), discard: Card[], score, rngState }
 *
 * States are never mutated: every action returns a fresh state, or null if it is illegal.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.ShadowsCore = api;
  }
})(typeof self !== "undefined" ? self : globalThis, function () {
  const SUITS = ["S", "H", "D", "C"];
  const SUIT_SYMBOLS = { S: "♠", H: "♥", D: "♦", C: "♣", X: "★" };
  const TARGET = 45;
  const START = [2, 2, 3, 3, 4, 5, 6, 7];
  const CURSE_SURCHARGE = 4;
  const CABINET_SIZE = 5;
  const RESHUFFLE_BELOW = 5;
  const YOU = 0;
  const GHOST = 1;

  // Mulberry32 as a pure step: (state) -> [float, nextState], so states stay plain data.
  function nextFloat(s) {
    const a = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
  }

  function shuffle(items, rngState) {
    const out = items.slice();
    let s = rngState;
    for (let i = out.length - 1; i > 0; i--) {
      let f;
      [f, s] = nextFloat(s);
      const j = Math.floor(f * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return [out, s];
  }

  const isLantern = (c) => c.rank === 1 || c.rank === 14;
  const isFace = (c) => c.rank >= 11 && c.rank <= 13;
  const isNumber = (c) => c.rank >= 2 && c.rank <= 10;
  const isRed = (c) => c.suit === "H" || c.suit === "D";
  const price = (c) => (isNumber(c) ? c.rank : isFace(c) ? 5 : c.rank === 1 ? 6 : 8);
  const curseCost = (c) => price(c) + CURSE_SURCHARGE;
  const cardPoints = (c) => (isFace(c) ? 2 : 1);
  const cardCoins = (c) => (isNumber(c) ? c.rank : c.rank === 1 ? 1 : 0);
  const rankLabel = (r) => (r === 1 ? "A" : r === 11 ? "J" : r === 12 ? "Q" : r === 13 ? "K" : r === 14 ? "Joker" : String(r));

  function newDeck() {
    const deck = [];
    SUITS.forEach((suit, s) => {
      for (let r = 1; r <= 13; r++) deck.push({ id: s * 13 + r - 1, rank: r, suit });
    });
    deck.push({ id: 52, rank: 14, suit: "X" }, { id: 53, rank: 14, suit: "X" });
    return deck;
  }

  const rowPoints = (row) => row.reduce((n, c) => n + cardPoints(c), 0);
  const rowCoins = (row) => row.reduce((n, c) => n + cardCoins(c), 0);
  /** Lanterns in the row not yet spent on a shadow. */
  const lanternsLit = (row, banished) => row.filter(isLantern).length - banished.length;

  /** Would drawing card c into this row cast a shadow that no lantern can banish? */
  function castsShadow(row, banished, c) {
    if (isLantern(c)) return false;
    return row.some((r) => r.rank === c.rank) && lanternsLit(row, banished) <= 0;
  }

  function setPlayer(state, seat, player) {
    const players = state.players.slice();
    players[seat] = player;
    return Object.assign({}, state, { players });
  }

  function freshTurn(state) {
    return Object.assign({}, state, { phase: "draw", row: [], banished: [], coins: 0, bought: [], cursed: [] });
  }

  /** Begin the current seat's turn: shuffle the discard in if the pile is short. */
  function startTurn(state) {
    const p = state.players[state.seat];
    if (p.pile.length >= RESHUFFLE_BELOW || p.discard.length === 0) return freshTurn(state);
    const [pile, rngState] = shuffle(p.pile.concat(p.discard), p.rngState);
    return freshTurn(setPlayer(state, state.seat, Object.assign({}, p, { pile, discard: [], rngState })));
  }

  /** Seat that goes first in a round: you in odd rounds, the Ghost in even rounds. */
  const firstSeat = (round) => (round % 2 === 1 ? YOU : GHOST);

  function newGame(seed, names) {
    const n = names || ["You", "The Ghost"];
    let pool = newDeck();
    const take = () =>
      START.map((rank) => {
        const i = pool.findIndex((c) => c.rank === rank);
        return pool.splice(i, 1)[0];
      });
    const decks = [take(), take()];
    let [supply] = shuffle(pool, seed >>> 0);
    const cabinet = supply.slice(0, CABINET_SIZE);
    supply = supply.slice(CABINET_SIZE);
    const players = [0, 1].map((i) => {
      const [pile, rngState] = shuffle(decks[i], (seed * 2 + i + 1) >>> 0);
      return { name: n[i], pile, discard: [], score: 0, rngState };
    });
    return startTurn({
      seed, target: TARGET, players, cabinet, supply, round: 1, seat: YOU, turnInRound: 0,
      phase: "draw", row: [], banished: [], coins: 0, bought: [], cursed: [], log: [], winner: null,
    });
  }

  /** Chance the next draw casts a shadow, from the draw pile's contents (never its order). */
  function shadowChance(state) {
    const pile = state.players[state.seat].pile;
    if (!pile.length) return 0;
    return pile.filter((c) => castsShadow(state.row, state.banished, c)).length / pile.length;
  }

  /** How many cards of this rank are still in the current player's draw pile. */
  const lurking = (state, rank) => state.players[state.seat].pile.filter((c) => c.rank === rank).length;

  const canDraw = (s) => s.phase === "draw" && s.players[s.seat].pile.length > 0;
  const canStop = (s) => s.phase === "draw" && s.row.length > 0;
  const canBuy = (s, slot) => s.phase === "shop" && !!s.cabinet[slot] && price(s.cabinet[slot]) <= s.coins;
  const canCurse = (s, slot) => s.phase === "shop" && s.cursed.length === 0 && !!s.cabinet[slot] && curseCost(s.cabinet[slot]) <= s.coins;
  const canEndTurn = (s) => s.phase === "shadow" || s.phase === "shop";

  function bank(state) {
    const p = state.players[state.seat];
    return Object.assign(setPlayer(state, state.seat, Object.assign({}, p, { score: p.score + rowPoints(state.row) })), {
      phase: "shop",
      coins: rowCoins(state.row),
    });
  }

  function draw(state) {
    if (!canDraw(state)) return null;
    const p = state.players[state.seat];
    const c = p.pile[p.pile.length - 1];
    const s = setPlayer(state, state.seat, Object.assign({}, p, { pile: p.pile.slice(0, -1) }));
    if (castsShadow(state.row, state.banished, c)) return Object.assign(s, { row: state.row.concat([c]), phase: "shadow" });
    const repeat = !isLantern(c) && state.row.some((r) => r.rank === c.rank);
    const next = repeat ? Object.assign(s, { banished: state.banished.concat([c]) }) : Object.assign(s, { row: state.row.concat([c]) });
    // Draw pile empty: bank automatically.
    return next.players[state.seat].pile.length === 0 ? bank(next) : next;
  }

  function stop(state) {
    return canStop(state) ? bank(state) : null;
  }

  function buy(state, slot) {
    if (!canBuy(state, slot)) return null;
    const c = state.cabinet[slot];
    const cabinet = state.cabinet.slice();
    cabinet[slot] = state.supply.length ? state.supply[state.supply.length - 1] : null;
    const p = state.players[state.seat];
    return Object.assign(setPlayer(state, state.seat, Object.assign({}, p, { discard: p.discard.concat([c]) })), {
      cabinet,
      supply: state.supply.slice(0, -1),
      coins: state.coins - price(c),
      bought: state.bought.concat([c]),
    });
  }

  /** Send a Cabinet card to the opponent's discard (once per turn). */
  function curse(state, slot) {
    if (!canCurse(state, slot)) return null;
    const c = state.cabinet[slot];
    const cabinet = state.cabinet.slice();
    cabinet[slot] = state.supply.length ? state.supply[state.supply.length - 1] : null;
    const foe = 1 - state.seat;
    const o = state.players[foe];
    return Object.assign(setPlayer(state, foe, Object.assign({}, o, { discard: o.discard.concat([c]) })), {
      cabinet,
      supply: state.supply.slice(0, -1),
      coins: state.coins - curseCost(c),
      cursed: [c],
    });
  }

  function endTurn(state) {
    if (!canEndTurn(state)) return null;
    const shadow = state.phase === "shadow";
    const p = state.players[state.seat];
    const entry = {
      round: state.round, seat: state.seat, row: state.row, banished: state.banished,
      outcome: shadow ? "shadow" : "banked",
      points: shadow ? 0 : rowPoints(state.row), coins: shadow ? 0 : rowCoins(state.row), bought: state.bought, cursed: state.cursed,
    };
    let s = setPlayer(state, state.seat, Object.assign({}, p, { discard: p.discard.concat(state.row, state.banished) }));
    s = Object.assign(s, { log: state.log.concat([entry]) });
    if (state.turnInRound === 0) return startTurn(Object.assign(s, { seat: 1 - state.seat, turnInRound: 1 }));
    const a = s.players[0].score, b = s.players[1].score;
    if (Math.max(a, b) >= state.target) {
      return Object.assign(s, { phase: "over", row: [], banished: [], coins: 0, bought: [], cursed: [], winner: a > b ? 0 : b > a ? 1 : "tie" });
    }
    const round = state.round + 1;
    return startTurn(Object.assign(s, { round, seat: firstSeat(round), turnInRound: 0 }));
  }

  /** Every card the player owns right now. */
  function deckOf(state, seat) {
    const p = state.players[seat];
    const inPlay = state.seat === seat ? state.row.concat(state.banished) : [];
    return p.pile.concat(p.discard, inPlay);
  }

  // ---------- the Ghost (the Game Lab sim's best bot) ----------
  // Draws while the shadow chance is 20% or less; buys lanterns first, then ranks it doesn't own;
  // with the coins left, curses you with the rank you own most (cheapest first, never a lantern);
  // in the last round, if you already reached the target, it draws until it's ahead.
  const GHOST_RISK = 0.2;

  function ghostBuyValue(c, deck) {
    if (isLantern(c)) return 20;
    return deck.some((d) => d.rank === c.rank) ? 0 : 10 + c.rank / 10;
  }

  /** The curse that hurts the opponent most: a rank they own most copies of, cheapest first. Never a lantern. */
  function ghostCurse(state) {
    const foeDeck = deckOf(state, 1 - state.seat);
    let best = null, bestOwned = 0, bestPrice = Infinity;
    state.cabinet.forEach((c, slot) => {
      if (!canCurse(state, slot) || isLantern(c)) return;
      const owned = foeDeck.filter((d) => d.rank === c.rank).length;
      if (owned > bestOwned || (owned === bestOwned && owned > 0 && price(c) < bestPrice)) {
        best = { type: "curse", slot }; bestOwned = owned; bestPrice = price(c);
      }
    });
    return best;
  }

  /** The Ghost's next move: { type: "draw" | "stop" | "endTurn" } or { type: "buy" | "curse", slot }. */
  function ghostMove(state, risk) {
    const r = risk == null ? GHOST_RISK : risk;
    const me = state.players[state.seat];
    const opp = state.players[1 - state.seat];
    if (state.phase === "shadow") return { type: "endTurn" };
    if (state.phase === "draw") {
      if (!canDraw(state)) return { type: "stop" };
      if (!state.row.length) return { type: "draw" };
      const total = me.score + rowPoints(state.row);
      if (state.turnInRound === 1 && opp.score >= state.target) return total > opp.score ? { type: "stop" } : { type: "draw" };
      if (total >= state.target) return { type: "stop" };
      return shadowChance(state) <= r ? { type: "draw" } : { type: "stop" };
    }
    if (state.phase === "shop") {
      const deck = deckOf(state, state.seat);
      let best = { type: "endTurn" }, bestV = 0;
      state.cabinet.forEach((c, slot) => {
        if (!canBuy(state, slot)) return;
        const v = ghostBuyValue(c, deck);
        if (v > bestV) { bestV = v; best = { type: "buy", slot }; }
      });
      return best.type === "endTurn" ? ghostCurse(state) || best : best;
    }
    return null;
  }

  function applyMove(state, m) {
    if (!m) return null;
    if (m.type === "draw") return draw(state);
    if (m.type === "stop") return stop(state);
    if (m.type === "buy") return buy(state, m.slot);
    if (m.type === "curse") return curse(state, m.slot);
    if (m.type === "endTurn") return endTurn(state);
    return null;
  }

  /** Both seats played by the Ghost: for tests and balance checks. */
  function playOut(state) {
    let s = state;
    for (let i = 0; s.phase !== "over" && i < 10000; i++) s = applyMove(s, ghostMove(s));
    return s;
  }

  return {
    SUIT_SYMBOLS, TARGET, START, CURSE_SURCHARGE, YOU, GHOST,
    nextFloat, shuffle, newDeck, newGame,
    isLantern, isFace, isNumber, isRed, price, curseCost, cardPoints, cardCoins, rankLabel,
    rowPoints, rowCoins, lanternsLit, castsShadow, shadowChance, lurking, firstSeat, deckOf,
    canDraw, canStop, canBuy, canCurse, canEndTurn, draw, stop, buy, curse, endTurn,
    ghostMove, ghostCurse, applyMove, playOut,
  };
});
