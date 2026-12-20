/* Don't Draw Shadows: the table. All rules live in shadows-core.js. */
(function () {
  "use strict";
  const C = window.ShadowsCore;
  const YOU = C.YOU, GHOST = C.GHOST;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

  let state;
  let timer = null;
  let ghostDelay = 650;
  let flash = ""; // a one-render effect class: "shadow-flash" or "banish-flash"
  // Card ids drawn on screen last render: only cards new to the screen get the appear animation.
  let shown = new Set();
  let nowShown = new Set();

  // ---------- game flow ----------

  function randomSeed() {
    return 1 + Math.floor(Math.random() * 999999);
  }

  function start(seed) {
    clearTimeout(timer);
    state = C.newGame(seed);
    $("seed").value = seed;
    history.replaceState(null, "", "?deal=" + seed);
    render();
  }

  function act(next, who) {
    if (!next) return;
    const before = state;
    state = next;
    if (state.phase === "shadow" && before.phase === "draw") flash = "shadow-flash";
    if (state.phase === "over" && before.phase !== "over" && state.winner === YOU && window.TaroticMotion) window.TaroticMotion.celebrate();
    else if (state.banished.length > before.banished.length) flash = "banish-flash";
    render();
    if (who !== "ghost") scheduleGhost();
  }

  function scheduleGhost() {
    clearTimeout(timer);
    if (state.phase === "over" || state.seat !== GHOST) return;
    const pause = state.phase === "shadow" ? ghostDelay * 2.2 : ghostDelay;
    timer = setTimeout(() => {
      act(C.applyMove(state, C.ghostMove(state)), "ghost");
      scheduleGhost();
    }, pause);
  }

  // ---------- drawing cards ----------

  const label = (c) => (c.rank === 14 ? "Joker" : C.rankLabel(c.rank) + C.SUIT_SYMBOLS[c.suit]);

  function cardHtml(c, opts) {
    const o = opts || {};
    const kind = (C.isLantern(c) ? "lantern" : C.isFace(c) ? "face" : "number") + (shown.has(c.id) ? "" : " fresh");
    nowShown.add(c.id);
    const red = C.isRed(c) ? " red" : "";
    const rank = c.rank === 14 ? "★" : C.rankLabel(c.rank);
    const corner = c.rank === 14 ? "Jkr" : C.rankLabel(c.rank) + "<br>" + C.SUIT_SYMBOLS[c.suit];
    const sub = C.isLantern(c) ? (c.rank === 1 ? "lantern · 1¢" : "lantern") : C.isFace(c) ? "2 pts" : c.rank + "¢";
    const tag = (o.tag ? `<span class="tag ${o.tagClass || ""}">${o.tag}</span>` : "") + (o.pip || "");
    return `<div class="card ${kind}${red} ${o.extra || ""}" ${o.attrs || ""}>` +
      `<span class="corner">${corner}</span><span class="big">${rank}</span><span class="sub">${sub}</span>${tag}</div>`;
  }

  /** A player's row during their turn, with lantern, shadow and "lurk" tags. */
  function liveRow(seat) {
    const s = state;
    const shadow = s.phase === "shadow" ? s.row[s.row.length - 1] : null;
    let spent = s.banished.length;
    const cards = s.row.map((c, i) => {
      if (shadow && i === s.row.length - 1) return cardHtml(c, { extra: "shadow-card", tag: "SHADOW", tagClass: "t-shadow" });
      if (shadow && c.rank === shadow.rank) return cardHtml(c, { extra: "casting" });
      if (C.isLantern(c)) {
        const used = spent > 0;
        if (used) spent--;
        return cardHtml(c, { extra: used ? "spent" : "lit", tag: used ? "spent" : "lit", tagClass: used ? "t-spent" : "t-lit" });
      }
      const lurk = seat === YOU && s.phase === "draw" ? C.lurking(s, c.rank) : 0;
      if (!lurk) return cardHtml(c);
      const safe = C.lanternsLit(s.row, s.banished) > 0;
      return cardHtml(c, {
        tag: lurk + (lurk === 1 ? " lurks" : " lurk"), tagClass: safe ? "t-calm" : "t-lurk",
        attrs: `title="${lurk} more ${C.rankLabel(c.rank)}${lurk > 1 ? "s" : ""} hide in your draw pile"`,
      });
    });
    const banished = s.banished.map((c) => cardHtml(c, { extra: "banished", tag: "banished", tagClass: "t-lit", attrs: 'title="A shadow your lantern banished: it scores nothing"' }));
    return cards.concat(banished).join("");
  }

  /** A player's most recent finished turn, dimmed. */
  function lastRow(seat) {
    const last = state.log.slice().reverse().find((l) => l.seat === seat);
    if (!last) return '<p class="empty">No cards drawn yet.</p>';
    const shadowCard = last.outcome === "shadow" ? last.row[last.row.length - 1] : null;
    const cards = last.row.map((c, i) =>
      shadowCard && i === last.row.length - 1 ? cardHtml(c, { extra: "shadow-card", tag: "SHADOW", tagClass: "t-shadow" })
        : shadowCard && c.rank === shadowCard.rank ? cardHtml(c, { extra: "casting" }) : cardHtml(c));
    const banished = last.banished.map((c) => cardHtml(c, { extra: "banished", tag: "banished", tagClass: "t-lit" }));
    const what = last.outcome === "shadow" ? '<span class="bad">drew a shadow</span>' : `+${last.points} points, ${last.coins}¢`;
    const bought = last.bought.length ? " · bought " + last.bought.map(label).join(" ") : "";
    const cursed = last.cursed && last.cursed.length ? ` · <span class="curse-text">cursed ${seat === YOU ? "the Ghost" : "you"} with ${esc(last.cursed.map(label).join(" "))}</span>` : "";
    return `<div class="last"><span class="last-label">Last turn: ${what}${esc(bought)}${cursed}</span><div class="row-cards">${cards.concat(banished).join("")}</div></div>`;
  }

  function rowHtml(seat) {
    const s = state;
    if (s.phase !== "over" && s.seat === seat && (s.row.length || s.banished.length)) return liveRow(seat);
    return lastRow(seat);
  }

  function deckChips(seat) {
    const deck = C.deckOf(state, seat);
    const order = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 1, 14];
    const chips = order.map((r) => {
      const n = deck.filter((c) => c.rank === r).length;
      if (!n) return "";
      const cls = r === 1 || r === 14 ? "c-lantern" : n >= 2 ? "c-twin" : "";
      const name = r === 14 ? "Joker" : C.rankLabel(r);
      return `<span class="chip ${cls}" title="${n} × ${name}"><b>${name}</b>${n > 1 ? ` <small>×${n}</small>` : ""}</span>`;
    }).join("");
    return `<span class="deck-label">${seat === YOU ? "Your deck" : "Ghost's deck"} (${deck.length})</span>${chips}`;
  }

  // ---------- messages ----------

  function message() {
    const s = state;
    const you = s.players[YOU], ghost = s.players[GHOST];
    if (s.phase === "over") {
      if (s.winner === "tie") return `<b>A tie… the shadows linger.</b> ${you.score} – ${ghost.score}.`;
      return s.winner === YOU
        ? `<b>You escaped the dark!</b> ${you.score} – ${ghost.score}.`
        : `<b>The Ghost claims the night.</b> ${you.score} – ${ghost.score}.`;
    }
    if (s.seat === GHOST) {
      if (s.phase === "shadow") return "<b>The Ghost drew a shadow!</b> Its candle goes out.";
      if (s.phase === "shop") {
        const hex = s.cursed.length ? ` <b class="bad">It curses you with ${esc(label(s.cursed[0]))}!</b>` : "";
        return `The Ghost banks ${C.rowPoints(s.row)} points and browses the Cabinet…${hex}`;
      }
      return s.row.length ? "The Ghost draws…" : "The Ghost reaches for its pile…";
    }
    const chase = s.turnInRound === 1 && ghost.score >= s.target;
    const pre = chase ? `<b>Final draw: you need more than ${ghost.score}.</b> ` : "";
    if (s.phase === "draw") {
      if (!s.row.length) return pre + "Your turn. Draw your first card.";
      return pre + "Draw again, or stop and bank.";
    }
    if (s.phase === "shadow") {
      const c = s.row[s.row.length - 1];
      return `<b>A shadow!</b> You already had a ${C.rankLabel(c.rank)}. Your candle goes out: no points, no coins. End your turn.`;
    }
    const curseHint = s.cursed.length ? " (you've cast your curse this turn)" : ", or curse the Ghost with one card";
    return `<b>Banked ${C.rowPoints(s.row)} points.</b> Spend your ${s.coins}¢ in the Curio Cabinet${curseHint}, then end your turn.`;
  }

  // ---------- render ----------

  function render() {
    const s = state;
    const you = s.players[YOU], ghost = s.players[GHOST];
    const yourTurn = s.seat === YOU && s.phase !== "over";

    nowShown = new Set();
    document.body.className = (s.seat === GHOST && s.phase !== "over" ? "ghost-turn " : "") + flash;
    flash = "";

    if (window.TaroticMotion) {
      window.TaroticMotion.countTo($("score-you"), you.score);
      window.TaroticMotion.countTo($("score-ghost"), ghost.score);
    } else {
      $("score-you").textContent = you.score;
      $("score-ghost").textContent = ghost.score;
    }
    $("bar-you").style.width = Math.min(100, (you.score / s.target) * 100) + "%";
    $("bar-ghost").style.width = Math.min(100, (ghost.score / s.target) * 100) + "%";
    $("sb-you").classList.toggle("active", yourTurn);
    $("sb-ghost").classList.toggle("active", s.seat === GHOST && s.phase !== "over");
    $("round").textContent = "Round " + s.round;
    $("first").textContent = s.phase === "over" ? "Game over" : C.firstSeat(s.round) === YOU ? "You go first" : "The Ghost goes first";

    $("message").innerHTML = message() + (s.phase === "over" ? ' <button id="again" type="button" class="primary">Play again</button>' : "");
    $("message").className = s.phase === "shadow" ? "shadow" : s.phase === "over" ? "over" : "";

    // The Ghost
    $("ghost-facts").textContent = `Pile ${ghost.pile.length} · discard ${ghost.discard.length}`;
    $("ghost-row").innerHTML = rowHtml(GHOST);
    $("ghost-deck").innerHTML = deckChips(GHOST);
    $("ghost-zone").classList.toggle("live", s.seat === GHOST && s.phase !== "over");

    // Your pile and candle
    $("pile-count").textContent = you.pile.length;
    $("pile").classList.toggle("empty", you.pile.length === 0);
    const live = yourTurn && s.phase === "draw" && s.row.length > 0;
    const chance = live ? C.shadowChance(s) : 0;
    const candle = $("candle");
    candle.style.setProperty("--flame", String(live ? 1 - chance * 0.85 : 1));
    candle.className = "candle " + (s.phase === "shadow" && s.seat === YOU ? "out" : !live ? "" : chance === 0 ? "calm" : chance <= 0.2 ? "steady" : chance <= 0.4 ? "wary" : "danger");
    if (s.seat === YOU && s.phase === "shadow") $("chance").innerHTML = '<span class="bad">Your candle is out.</span>';
    else if (!live) $("chance").innerHTML = yourTurn && s.phase === "draw" ? "First draw is always safe." : "&nbsp;";
    else {
      const n = you.pile.filter((c) => C.castsShadow(s.row, s.banished, c)).length;
      $("chance").innerHTML = chance === 0
        ? "<b>No shadows lurk.</b> Your next draw is safe."
        : chance === 1
        ? `<b class="bad">Every card left is a shadow.</b><br><span class="small">Stop now.</span>`
        : `Shadow chance <b>${Math.round(chance * 100)}%</b><br><span class="small">${n} of ${you.pile.length} cards in your pile</span>`;
    }
    $("pile-facts").innerHTML =
      `<li>Discard pile: <b>${you.discard.length}</b></li><li>Cabinet supply: <b>${s.supply.length}</b></li>`;

    // Your row
    const lit = yourTurn ? C.lanternsLit(s.row, s.banished) : 0;
    $("row-facts").innerHTML = yourTurn && s.phase !== "shadow" && s.row.length
      ? `<b>${C.rowPoints(s.row)}</b> points · <b>${C.rowCoins(s.row)}¢</b>${s.phase === "draw" ? " if you stop" : ""}${lit > 0 ? ` · <span class="gold">${lit} lantern${lit > 1 ? "s" : ""} lit</span>` : ""}`
      : "";
    $("row").innerHTML = rowHtml(YOU);
    $("draw").disabled = !(yourTurn && C.canDraw(s));
    $("stop").disabled = !(yourTurn && C.canStop(s));
    $("end").disabled = !(yourTurn && C.canEndTurn(s));
    $("your-deck").innerHTML = deckChips(YOU);

    // The Cabinet
    const shopping = yourTurn && s.phase === "shop";
    $("cabinet-hint").textContent = shopping ? `You have ${s.coins}¢. Buy what you like, or curse the Ghost with one card.` : "Buy or curse after you bank.";
    const deck = C.deckOf(s, YOU);
    const ghostDeck = C.deckOf(s, GHOST);
    $("cabinet").innerHTML = s.cabinet.map((c, slot) => {
      if (!c) return '<div class="slot"><div class="card empty-slot"><span class="sub">empty</span></div></div>';
      const can = shopping && C.canBuy(s, slot);
      const owned = deck.filter((d) => d.rank === c.rank).length;
      const note = C.isLantern(c) ? ["good", "lantern: banishes a shadow", "lantern"]
        : owned === 0 ? ["good", "a rank you don't own: safe to add", "new rank · safe"]
        : ["risk", `you own ${owned}: another way to draw a shadow`, `you own ${owned} · risky`];
      const ghostOwns = ghostDeck.filter((d) => d.rank === c.rank).length;
      const hurts = ghostOwns > 0 && !C.isLantern(c);
      const curseNote = C.isLantern(c) ? "lights its way" : hurts ? `haunts it (owns ${ghostOwns})` : "helps it";
      const curseTitle = C.isLantern(c) ? "a lantern would light the Ghost's way" : hurts ? `the Ghost owns ${ghostOwns}: a new way for it to draw a shadow` : "a new rank for the Ghost: it only helps";
      const canHex = shopping && C.canCurse(s, slot);
      const pip = C.isLantern(c) ? "" : `<span class="pip ${note[0]}" aria-hidden="true">${owned === 0 ? "✓" : owned}</span>`;
      return `<div class="slot${can ? " can" : ""}">` +
        cardHtml(c, { extra: (can ? "buyable" : shopping ? "dear" : ""), attrs: can ? `data-buy="${slot}" title="Buy ${esc(label(c))}"` : "", pip }) +
        `<button type="button" class="buy${can ? " ok" : ""}" data-buy="${slot}" ${can ? "" : "disabled"} aria-label="Buy ${esc(label(c))} for ${C.price(c)} coins">Buy · ${C.price(c)}¢</button>` +
        `<span class="note ${note[0]}" title="${note[1]}">${note[2]}</span>` +
        `<button type="button" class="curse${hurts ? " hurts" : ""}" data-curse="${slot}" ${canHex ? "" : "disabled"} title="Send ${esc(label(c))} to the Ghost's discard: ${curseTitle}">Curse · ${C.curseCost(c)}¢</button>` +
        `<span class="note ${hurts ? "good" : "risk"}" title="${curseTitle}">${curseNote}</span></div>`;
    }).join("");

    // Log
    $("log").innerHTML = s.log.length
      ? s.log.slice().reverse().map((l) => {
          const who = l.seat === YOU ? "You" : "Ghost";
          const what = l.outcome === "shadow" ? `<span class="bad">shadow on ${esc(label(l.row[l.row.length - 1]))}</span>` : `+${l.points} pts, ${l.coins}¢`;
          const bought = l.bought.length ? " · bought " + esc(l.bought.map(label).join(" ")) : "";
          const cursed = l.cursed && l.cursed.length ? ` · <span class="curse-text">cursed ${l.seat === YOU ? "the Ghost" : "you"} with ${esc(l.cursed.map(label).join(" "))}</span>` : "";
          return `<li><b>R${l.round} ${who}</b>: ${esc(l.row.map(label).join(" "))} → ${what}${bought}${cursed}</li>`;
        }).join("")
      : '<li class="empty">Nothing yet.</li>';
    shown = nowShown;
  }

  // ---------- input ----------

  document.addEventListener("click", (e) => {
    const t = e.target.closest("button, [data-buy]");
    if (!t) return;
    if (t.dataset.curse !== undefined) return act(C.curse(state, Number(t.dataset.curse)));
    if (t.dataset.buy !== undefined) return act(C.buy(state, Number(t.dataset.buy)));
    switch (t.id) {
      case "draw": return act(C.draw(state));
      case "stop": return act(C.stop(state));
      case "end": return act(C.endTurn(state));
      case "new": case "again": return start(randomSeed());
      case "go": {
        const v = Number($("seed").value);
        return start(Number.isInteger(v) && v > 0 ? v : randomSeed());
      }
    }
  });
  $("speed").addEventListener("change", (e) => { ghostDelay = Number(e.target.value); });
  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    if (e.key === "Enter" && e.target.dataset && e.target.dataset.buy !== undefined) return act(C.buy(state, Number(e.target.dataset.buy)));
    if (state.seat !== YOU || state.phase === "over") return;
    const k = e.key.toLowerCase();
    if (k === "d") act(C.draw(state));
    else if (k === "s") act(C.stop(state));
    else if (k === "e") act(C.endTurn(state));
  });

  const fromUrl = Number(new URLSearchParams(location.search).get("deal"));
  start(Number.isInteger(fromUrl) && fromUrl > 0 ? fromUrl : randomSeed());
})();
