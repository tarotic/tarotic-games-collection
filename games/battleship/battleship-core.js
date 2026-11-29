/**
 * Battleship core: fleets, shots, sinking and the computer opponent.
 *
 * Works in the browser (attaches to window.BattleshipCore) and in Node (module.exports).
 * Cells are numbered 0 to 99, row-major: index = row * 10 + column.
 *
 * Game flow:
 *   - randomFleet(rng) places the five ships at random. Ships may touch, not overlap.
 *   - createGame({ difficulty, playerShips, rng }) starts a game against the computer.
 *   - playerFire(game, index) fires at the computer's board. The computer then fires back,
 *     unless the player has just sunk the last ship.
 *
 * Difficulty changes only how the computer chooses its shots:
 *   - easy:   random untried cell.
 *   - medium: after a hit on a ship that is not yet sunk, fires at untried neighbours; otherwise random.
 *   - hard:   like medium, but samples random fleets that fit the shots so far and fires at the
 *             untried cell most often covered by them.
 * The computer only sees the shots it has fired and the ships it has sunk, never the player's fleet.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.BattleshipCore = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  const SIZE = 10;
  const CELLS = SIZE * SIZE;

  const FLEET = [
    { name: "Carrier", length: 5 },
    { name: "Battleship", length: 4 },
    { name: "Cruiser", length: 3 },
    { name: "Submarine", length: 3 },
    { name: "Destroyer", length: 2 },
  ];

  const DIFFICULTIES = {
    easy: { label: "Easy" },
    medium: { label: "Medium" },
    hard: { label: "Hard" },
  };

  const HARD_SAMPLES = 150;
  const PLACEMENT_TRIES = 60;

  // Small seeded PRNG (mulberry32) so games can be reproduced in tests.
  function makeRng(seed) {
    if (seed === undefined || seed === null) {
      return Math.random;
    }
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(array, rng) {
    return array[Math.floor(rng() * array.length)];
  }

  // Cells covered by a ship starting at `start`, or null when it runs off the board.
  function shipCells(start, length, horizontal) {
    const row = Math.floor(start / SIZE);
    const col = start % SIZE;
    const cells = [];
    for (let i = 0; i < length; i++) {
      const r = horizontal ? row : row + i;
      const c = horizontal ? col + i : col;
      if (r >= SIZE || c >= SIZE) return null;
      cells.push(r * SIZE + c);
    }
    return cells;
  }

  // Every placement of a ship of this length that avoids the blocked cells.
  function legalPlacements(length, blocked) {
    const result = [];
    for (let start = 0; start < CELLS; start++) {
      for (const horizontal of [true, false]) {
        const cells = shipCells(start, length, horizontal);
        if (cells && cells.every((c) => !blocked.has(c))) result.push(cells);
      }
    }
    return result;
  }

  // Set of every cell covered by the given ships.
  function occupiedCells(ships) {
    const occupied = new Set();
    for (const ship of ships) for (const c of ship.cells) occupied.add(c);
    return occupied;
  }

  function randomFleet(rng) {
    const random = rng || Math.random;
    for (let attempt = 0; attempt < 1000; attempt++) {
      const occupied = new Set();
      const ships = [];
      let ok = true;
      for (const def of FLEET) {
        const options = legalPlacements(def.length, occupied);
        if (options.length === 0) {
          ok = false;
          break;
        }
        const cells = pick(options, random);
        cells.forEach((c) => occupied.add(c));
        ships.push({ name: def.name, length: def.length, cells, hits: 0, sunk: false });
      }
      if (ok) return ships;
    }
    throw new Error("Could not place a fleet");
  }

  function createBoard(ships) {
    return {
      ships: ships.map((s) => ({ name: s.name, length: s.length, cells: [...s.cells], hits: 0, sunk: false })),
      shots: new Array(CELLS).fill(null), // null, "hit" or "miss"
    };
  }

  // Records a shot on a board. Returns { status, sunk } where status is "hit", "miss", "repeat" or "invalid",
  // and sunk is the ship just sunk (or null).
  function receiveShot(board, index) {
    if (!Number.isInteger(index) || index < 0 || index >= CELLS) {
      return { status: "invalid", sunk: null };
    }
    if (board.shots[index]) {
      return { status: "repeat", sunk: null };
    }
    const ship = board.ships.find((s) => s.cells.includes(index));
    if (!ship) {
      board.shots[index] = "miss";
      return { status: "miss", sunk: null };
    }
    board.shots[index] = "hit";
    ship.hits += 1;
    if (ship.hits === ship.length) {
      ship.sunk = true;
      return { status: "hit", sunk: ship };
    }
    return { status: "hit", sunk: null };
  }

  function allSunk(board) {
    return board.ships.every((s) => s.sunk);
  }

  function untriedCells(board) {
    const cells = [];
    for (let i = 0; i < CELLS; i++) if (!board.shots[i]) cells.push(i);
    return cells;
  }

  // Hit cells on ships that are not yet sunk.
  function woundedCells(board) {
    const cells = [];
    for (const ship of board.ships) {
      if (ship.sunk) continue;
      for (const c of ship.cells) if (board.shots[c] === "hit") cells.push(c);
    }
    return cells;
  }

  function neighbours(index) {
    const row = Math.floor(index / SIZE);
    const col = index % SIZE;
    const result = [];
    if (row > 0) result.push(index - SIZE);
    if (row < SIZE - 1) result.push(index + SIZE);
    if (col > 0) result.push(index - 1);
    if (col < SIZE - 1) result.push(index + 1);
    return result;
  }

  function mediumShot(board, untried, rng) {
    const candidates = new Set();
    for (const hit of woundedCells(board)) {
      for (const n of neighbours(hit)) {
        if (!board.shots[n]) candidates.add(n);
      }
    }
    return candidates.size > 0 ? pick([...candidates], rng) : pick(untried, rng);
  }

  // One random fleet, for the ships still afloat, that fits every known miss and sunk ship,
  // and covers every wounded cell. Returns null when no fit is found.
  function sampleFleet(lengths, blocked, wounded, rng) {
    for (let attempt = 0; attempt < PLACEMENT_TRIES; attempt++) {
      const occupied = new Set(blocked);
      const fleet = [];
      let ok = true;
      for (const length of lengths) {
        const options = legalPlacements(length, occupied);
        if (options.length === 0) {
          ok = false;
          break;
        }
        const cells = pick(options, rng);
        cells.forEach((c) => occupied.add(c));
        fleet.push(cells);
      }
      if (ok && wounded.every((c) => fleet.some((cells) => cells.includes(c)))) return fleet;
    }
    return null;
  }

  function hardShot(board, untried, rng) {
    const lengths = board.ships.filter((s) => !s.sunk).map((s) => s.length);
    const blocked = new Set();
    board.shots.forEach((state, i) => {
      if (state === "miss") blocked.add(i);
    });
    for (const ship of board.ships) if (ship.sunk) for (const c of ship.cells) blocked.add(c);
    const wounded = woundedCells(board);

    const counts = new Array(CELLS).fill(0);
    let samples = 0;
    for (let s = 0; s < HARD_SAMPLES; s++) {
      const fleet = sampleFleet(lengths, blocked, wounded, rng);
      if (!fleet) continue;
      samples += 1;
      for (const cells of fleet) for (const c of cells) counts[c] += 1;
    }
    if (samples === 0) return mediumShot(board, untried, rng);

    let best = -1;
    let bestCells = [];
    for (const i of untried) {
      if (counts[i] > best) {
        best = counts[i];
        bestCells = [i];
      } else if (counts[i] === best) {
        bestCells.push(i);
      }
    }
    return pick(bestCells, rng);
  }

  // The computer's next shot at the player's board. Uses only the shots it has fired and the ships it has sunk.
  function chooseComputerShot(game) {
    const board = game.player;
    const untried = untriedCells(board);
    if (untried.length === 0) return null;
    if (game.difficulty === "easy") return pick(untried, game.rng);
    if (game.difficulty === "medium") return mediumShot(board, untried, game.rng);
    return hardShot(board, untried, game.rng);
  }

  function createGame(options) {
    const difficulty = options.difficulty;
    if (!DIFFICULTIES[difficulty]) {
      throw new Error(`Unknown difficulty: ${difficulty}`);
    }
    const rng = options.rng || Math.random;
    return {
      difficulty,
      rng,
      player: createBoard(options.playerShips), // the computer fires at this board
      computer: createBoard(options.computerShips || randomFleet(rng)), // the player fires at this board
      shotsFired: 0,
      winner: null, // null, "player" or "computer"
    };
  }

  function computerFire(game) {
    const index = chooseComputerShot(game);
    const shot = receiveShot(game.player, index);
    if (allSunk(game.player)) game.winner = "computer";
    return { by: "computer", index, status: shot.status, sunk: shot.sunk ? shot.sunk.name : null };
  }

  // Player fires at the computer's board, then the computer fires back unless the game is over.
  // Returns { status: "invalid" | "repeat" | "over" } without changing the game when the shot is not allowed.
  function playerFire(game, index) {
    if (game.winner) return { status: "over" };
    const shot = receiveShot(game.computer, index);
    if (shot.status === "invalid" || shot.status === "repeat") return { status: shot.status };

    game.shotsFired += 1;
    const playerReport = { by: "player", index, status: shot.status, sunk: shot.sunk ? shot.sunk.name : null };
    if (allSunk(game.computer)) {
      game.winner = "player";
      return { status: "ok", player: playerReport, computer: null, winner: game.winner };
    }
    const computerReport = computerFire(game);
    return { status: "ok", player: playerReport, computer: computerReport, winner: game.winner };
  }

  // Short text for a shot report, for the status line.
  function describeShot(report) {
    const mine = report.by === "player";
    if (report.status === "miss") return mine ? "Miss." : "They missed.";
    if (report.sunk) return mine ? `You sunk their ${report.sunk}!` : `They sunk your ${report.sunk}!`;
    return mine ? "Hit!" : "They hit you.";
  }

  return {
    SIZE,
    CELLS,
    FLEET,
    DIFFICULTIES,
    makeRng,
    shipCells,
    legalPlacements,
    occupiedCells,
    randomFleet,
    createBoard,
    receiveShot,
    allSunk,
    createGame,
    playerFire,
    chooseComputerShot,
    describeShot,
  };
});
