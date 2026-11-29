(function () {
  "use strict";

  const C = window.BattleshipCore;
  const DIFFICULTY_KEY = "battleship.difficulty";

  const el = {
    newGame: document.getElementById("new-game"),
    setup: document.getElementById("setup"),
    startSetup: document.getElementById("start-setup"),
    diffButtons: [...document.querySelectorAll(".diff")],
    place: document.getElementById("place"),
    placeBoard: document.getElementById("place-board"),
    fleetList: document.getElementById("fleet-list"),
    rotate: document.getElementById("rotate"),
    randomize: document.getElementById("randomize"),
    clear: document.getElementById("clear"),
    startBattle: document.getElementById("start-battle"),
    battle: document.getElementById("battle"),
    status: document.getElementById("status"),
    shotCount: document.getElementById("shot-count"),
    ownBoard: document.getElementById("own-board"),
    enemyBoard: document.getElementById("enemy-board"),
    result: document.getElementById("result"),
    resultText: document.getElementById("result-text"),
    playAgain: document.getElementById("play-again"),
  };

  const state = {
    phase: "setup", // setup | place | battle
    difficulty: loadDifficulty(),
    placed: C.FLEET.map(() => null), // cells per fleet ship, or null when not placed
    selected: 0, // fleet index of the ship being placed, or null
    horizontal: true,
    hover: null, // cell under the pointer while placing
    game: null,
  };

  function loadDifficulty() {
    try {
      const saved = localStorage.getItem(DIFFICULTY_KEY);
      if (saved && C.DIFFICULTIES[saved]) return saved;
    } catch (e) {
      // localStorage can be unavailable (private mode); fall back to the default.
    }
    return "medium";
  }

  function saveDifficulty(value) {
    try {
      localStorage.setItem(DIFFICULTY_KEY, value);
    } catch (e) {
      // Not saved; the choice still applies for this visit.
    }
  }

  function buildGrid(container, onClick) {
    container.innerHTML = "";
    for (let i = 0; i < C.CELLS; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cell";
      btn.dataset.index = String(i);
      btn.setAttribute("aria-label", `Cell ${Math.floor(i / C.SIZE) + 1}, ${(i % C.SIZE) + 1}`);
      container.appendChild(btn);
    }
    if (onClick) {
      container.addEventListener("click", (e) => {
        const target = e.target.closest(".cell");
        if (target && container.contains(target)) onClick(Number(target.dataset.index));
      });
    }
  }

  function cellsOf(container) {
    return container.children;
  }

  function paint(container, classFor, disabledFor) {
    const cells = cellsOf(container);
    for (let i = 0; i < C.CELLS; i++) {
      const btn = cells[i];
      btn.className = "cell " + (classFor(i) || "");
      btn.disabled = disabledFor ? disabledFor(i) : false;
    }
  }

  function showPhase(phase) {
    state.phase = phase;
    el.setup.hidden = phase !== "setup";
    el.place.hidden = phase !== "place";
    el.battle.hidden = phase !== "battle";
    el.newGame.hidden = phase === "setup";
  }

  function setDifficultyButtons() {
    for (const btn of el.diffButtons) {
      const active = btn.dataset.difficulty === state.difficulty;
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("selected", active);
    }
  }

  function occupiedByPlaced() {
    const occupied = new Set();
    for (const cells of state.placed) if (cells) for (const c of cells) occupied.add(c);
    return occupied;
  }

  // Cells for the selected ship at a start cell, or null when it would overlap or leave the board.
  function candidateCells(start) {
    if (state.selected === null || start === null) return null;
    const length = C.FLEET[state.selected].length;
    const cells = C.shipCells(start, length, state.horizontal);
    if (!cells) return null;
    const occupied = occupiedByPlaced();
    return cells.some((c) => occupied.has(c)) ? null : cells;
  }

  function renderFleetList() {
    el.fleetList.innerHTML = "";
    C.FLEET.forEach((def, i) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = `${def.name} (${def.length})`;
      const placed = state.placed[i] !== null;
      btn.classList.toggle("placed", placed);
      btn.classList.toggle("selected", state.selected === i);
      btn.addEventListener("click", () => selectShip(i));
      li.appendChild(btn);
      el.fleetList.appendChild(li);
    });
  }

  function renderPlacement() {
    const occupied = occupiedByPlaced();
    const preview = new Map();
    if (state.hover !== null && state.selected !== null) {
      const length = C.FLEET[state.selected].length;
      const cells = C.shipCells(state.hover, length, state.horizontal);
      if (cells) {
        const legal = cells.every((c) => !occupied.has(c));
        for (const c of cells) preview.set(c, legal ? "preview-ok" : "preview-bad");
      }
    }
    paint(el.placeBoard, (i) => {
      if (preview.has(i)) return preview.get(i);
      return occupied.has(i) ? "ship" : "";
    });
    renderFleetList();
    el.startBattle.disabled = state.placed.some((cells) => cells === null);
    el.rotate.textContent = state.horizontal ? "Rotate (across)" : "Rotate (down)";
  }

  function selectShip(index) {
    if (state.placed[index]) {
      // Pick a placed ship back up so it can be moved.
      state.placed[index] = null;
    }
    state.selected = index;
    renderPlacement();
  }

  function nextUnplaced(from) {
    for (let step = 1; step <= C.FLEET.length; step++) {
      const i = (from + step) % C.FLEET.length;
      if (state.placed[i] === null) return i;
    }
    return null;
  }

  function onPlaceClick(index) {
    const occupied = occupiedByPlaced();
    if (occupied.has(index) && state.selected === null) {
      const owner = state.placed.findIndex((cells) => cells && cells.includes(index));
      selectShip(owner);
      return;
    }
    const cells = candidateCells(index);
    if (!cells) return;
    state.placed[state.selected] = cells;
    state.selected = nextUnplaced(state.selected);
    state.hover = null;
    renderPlacement();
  }

  function rotate() {
    state.horizontal = !state.horizontal;
    renderPlacement();
  }

  function randomize() {
    const fleet = C.randomFleet(Math.random);
    state.placed = C.FLEET.map((def) => fleet.find((s) => s.name === def.name).cells);
    state.selected = null;
    state.hover = null;
    renderPlacement();
  }

  function clearFleet() {
    state.placed = C.FLEET.map(() => null);
    state.selected = 0;
    state.hover = null;
    renderPlacement();
  }

  function startPlacement() {
    if (state.phase === "battle" && state.game && !state.game.winner) {
      if (!window.confirm("Abandon this game and start a new one?")) return;
    }
    state.game = null;
    randomize();
    showPhase("place");
    setDifficultyButtons();
  }

  function startBattle() {
    const playerShips = C.FLEET.map((def, i) => ({ name: def.name, length: def.length, cells: state.placed[i] }));
    state.game = C.createGame({ difficulty: state.difficulty, playerShips, rng: Math.random });
    showPhase("battle");
    el.status.textContent = "Your move. Fire at enemy waters.";
    renderBattle();
  }

  function onEnemyClick(index) {
    const game = state.game;
    if (!game || game.winner) return;
    const result = C.playerFire(game, index);
    if (result.status === "repeat") {
      el.status.textContent = "You already fired there. Pick another cell.";
      return;
    }
    if (result.status !== "ok") return;

    const parts = [C.describeShot(result.player)];
    if (result.computer) parts.push(C.describeShot(result.computer));
    el.status.textContent = parts.join(" ");
    renderBattle();
  }

  function sunkCells(board) {
    const cells = new Set();
    for (const ship of board.ships) if (ship.sunk) for (const c of ship.cells) cells.add(c);
    return cells;
  }

  function renderBattle() {
    const game = state.game;
    if (!game) return;

    const ownSunk = sunkCells(game.player);
    const ownShips = C.occupiedCells(game.player.ships);
    paint(el.ownBoard, (i) => {
      const shot = game.player.shots[i];
      if (shot === "hit") return ownSunk.has(i) ? "sunk" : "hit";
      if (shot === "miss") return "miss";
      return ownShips.has(i) ? "ship" : "";
    }, () => true);

    const enemySunk = sunkCells(game.computer);
    const enemyOver = Boolean(game.winner);
    const enemyShips = C.occupiedCells(game.computer.ships);
    paint(el.enemyBoard, (i) => {
      const shot = game.computer.shots[i];
      if (shot === "hit") return enemySunk.has(i) ? "sunk" : "hit";
      if (shot === "miss") return "miss";
      if (enemyOver && enemyShips.has(i)) return "reveal";
      return "";
    }, (i) => enemyOver || Boolean(game.computer.shots[i]));

    el.shotCount.textContent = `Shots fired: ${game.shotsFired}`;

    if (game.winner) {
      el.result.hidden = false;
      el.resultText.textContent =
        game.winner === "player"
          ? `You won in ${game.shotsFired} shots. Every enemy ship is sunk.`
          : `The computer won in ${game.shotsFired} shots. Its unhit ships are shown dimmed.`;
      el.status.textContent = game.winner === "player" ? "Victory!" : "Your fleet is sunk.";
    } else {
      el.result.hidden = true;
    }
  }

  // Events

  for (const btn of el.diffButtons) {
    btn.addEventListener("click", () => {
      state.difficulty = btn.dataset.difficulty;
      saveDifficulty(state.difficulty);
      setDifficultyButtons();
    });
  }

  el.startSetup.addEventListener("click", startPlacement);
  el.newGame.addEventListener("click", startPlacement);
  el.playAgain.addEventListener("click", startPlacement);
  el.rotate.addEventListener("click", rotate);
  el.randomize.addEventListener("click", randomize);
  el.clear.addEventListener("click", clearFleet);
  el.startBattle.addEventListener("click", startBattle);

  el.placeBoard.addEventListener("click", (e) => {
    const cell = e.target.closest(".cell");
    if (cell) onPlaceClick(Number(cell.dataset.index));
  });
  el.placeBoard.addEventListener("mouseover", (e) => {
    const cell = e.target.closest(".cell");
    if (!cell) return;
    state.hover = Number(cell.dataset.index);
    renderPlacement();
  });
  el.placeBoard.addEventListener("mouseleave", () => {
    state.hover = null;
    renderPlacement();
  });

  document.addEventListener("keydown", (e) => {
    if (state.phase === "place" && (e.key === "r" || e.key === "R")) rotate();
  });

  buildGrid(el.placeBoard);
  buildGrid(el.ownBoard);
  buildGrid(el.enemyBoard, onEnemyClick);

  setDifficultyButtons();
  showPhase("setup");
})();
