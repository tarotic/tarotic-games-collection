const test = require("node:test");
const assert = require("node:assert/strict");
const B = require("./battleship-core.js");

const at = (row, col) => row * 10 + col;

// Fleet with each ship in its own row, from the top: Carrier row 0, Battleship row 1, and so on.
function rowFleet() {
  return B.FLEET.map((def, i) => ({
    name: def.name,
    length: def.length,
    cells: Array.from({ length: def.length }, (_, c) => at(i, c)),
  }));
}

test("shipCells runs across or down and refuses to leave the board", () => {
  assert.deepEqual(B.shipCells(at(0, 0), 3, true), [at(0, 0), at(0, 1), at(0, 2)]);
  assert.deepEqual(B.shipCells(at(0, 0), 3, false), [at(0, 0), at(1, 0), at(2, 0)]);
  assert.equal(B.shipCells(at(0, 8), 3, true), null);
  assert.equal(B.shipCells(at(8, 0), 3, false), null);
});

test("randomFleet places all five ships, each with the right length, without overlap", () => {
  const fleet = B.randomFleet(B.makeRng(7));
  assert.deepEqual(
    fleet.map((s) => [s.name, s.length]),
    B.FLEET.map((d) => [d.name, d.length])
  );
  const all = fleet.flatMap((s) => s.cells);
  assert.equal(new Set(all).size, all.length);
  assert.equal(all.length, 17);
  for (const c of all) assert.ok(c >= 0 && c < 100);
});

test("randomFleet is reproducible for the same seed", () => {
  assert.deepEqual(B.randomFleet(B.makeRng(42)), B.randomFleet(B.makeRng(42)));
});

test("receiveShot distinguishes miss, hit, repeat and invalid, and reports a sinking", () => {
  const board = B.createBoard(rowFleet());
  assert.equal(B.receiveShot(board, at(9, 9)).status, "miss");
  assert.equal(B.receiveShot(board, at(9, 9)).status, "repeat");
  assert.equal(B.receiveShot(board, 100).status, "invalid");
  assert.equal(B.receiveShot(board, at(0, 0)).status, "hit");

  // Destroyer is row 4, cells 0 and 1.
  assert.equal(B.receiveShot(board, at(4, 0)).sunk, null);
  const sunk = B.receiveShot(board, at(4, 1));
  assert.equal(sunk.status, "hit");
  assert.equal(sunk.sunk.name, "Destroyer");
  assert.equal(B.allSunk(board), false);
});

test("allSunk is true only after every ship is sunk", () => {
  const board = B.createBoard(rowFleet());
  for (const ship of rowFleet()) {
    for (const c of ship.cells) B.receiveShot(board, c);
  }
  assert.equal(B.allSunk(board), true);
});

test("playerFire ignores repeat shots without spending a turn", () => {
  const game = B.createGame({ difficulty: "easy", playerShips: rowFleet(), computerShips: rowFleet(), rng: B.makeRng(1) });
  assert.equal(B.playerFire(game, at(9, 9)).status, "ok");
  const shotsBefore = game.shotsFired;
  assert.equal(B.playerFire(game, at(9, 9)).status, "repeat");
  assert.equal(game.shotsFired, shotsBefore);
});

test("the computer fires back after each player shot until the game ends", () => {
  const game = B.createGame({ difficulty: "easy", playerShips: rowFleet(), computerShips: rowFleet(), rng: B.makeRng(3) });
  const result = B.playerFire(game, at(9, 9));
  assert.equal(result.computer.by, "computer");
  assert.equal(game.player.shots[result.computer.index] !== null, true);
  assert.equal(game.winner, null);
});

test("the player wins on the last sinking and the computer does not fire back", () => {
  const game = B.createGame({ difficulty: "easy", playerShips: rowFleet(), computerShips: rowFleet(), rng: B.makeRng(5) });
  // Sink the first four computer ships and leave one Destroyer cell afloat.
  for (const ship of game.computer.ships.slice(0, 4)) for (const c of ship.cells) B.receiveShot(game.computer, c);
  B.receiveShot(game.computer, at(4, 0));

  const result = B.playerFire(game, at(4, 1));
  assert.equal(result.computer, null);
  assert.equal(result.winner, "player");
  assert.equal(game.winner, "player");
  assert.equal(game.player.shots.filter((s) => s !== null).length, 0);
  assert.equal(B.playerFire(game, at(9, 9)).status, "over");
});

test("the computer wins when it sinks the last player ship", () => {
  // rng always returns 0, so the easy computer takes the first untried cell.
  const game = B.createGame({ difficulty: "easy", playerShips: rowFleet(), computerShips: rowFleet(), rng: () => 0 });
  // Mark every player cell as shot except (4,0), sinking the first four ships and leaving the Destroyer one hit short.
  for (let i = 0; i < 100; i++) {
    if (i !== at(4, 0)) B.receiveShot(game.player, i);
  }
  // Hit (4,1) by the loop above; (4,0) is the only untried cell left, so the computer's next shot sinks the Destroyer.
  assert.equal(game.player.ships[4].hits, 1);

  const result = B.playerFire(game, at(9, 9));
  assert.equal(result.computer.index, at(4, 0));
  assert.equal(result.computer.sunk, "Destroyer");
  assert.equal(result.winner, "computer");
  assert.equal(game.winner, "computer");
});

test("describeShot names the ship when a sinking happens", () => {
  assert.equal(B.describeShot({ by: "player", status: "miss", sunk: null }), "Miss.");
  assert.equal(B.describeShot({ by: "player", status: "hit", sunk: null }), "Hit!");
  assert.equal(B.describeShot({ by: "player", status: "hit", sunk: "Cruiser" }), "You sunk their Cruiser!");
  assert.equal(B.describeShot({ by: "computer", status: "hit", sunk: "Destroyer" }), "They sunk your Destroyer!");
  assert.equal(B.describeShot({ by: "computer", status: "miss", sunk: null }), "They missed.");
});

test("createGame rejects unknown difficulties", () => {
  assert.throws(() => B.createGame({ difficulty: "impossible", playerShips: rowFleet() }));
});

test("easy computer picks only untried cells", () => {
  const game = B.createGame({ difficulty: "easy", playerShips: rowFleet(), computerShips: rowFleet(), rng: B.makeRng(11) });
  for (let i = 0; i < 99; i++) game.player.shots[i] = "miss";
  assert.equal(B.chooseComputerShot(game), 99);
});

test("medium computer follows up a wounded ship on a neighbouring cell", () => {
  const game = B.createGame({ difficulty: "medium", playerShips: rowFleet(), computerShips: rowFleet(), rng: B.makeRng(13) });
  // Hit the middle of the Battleship (row 1, cells 0 to 3) at (1,1), wounding it.
  B.receiveShot(game.player, at(1, 1));
  for (let i = 0; i < 20; i++) {
    const shot = B.chooseComputerShot(game);
    const neighbour = [at(0, 1), at(2, 1), at(1, 0), at(1, 2)].includes(shot);
    assert.ok(neighbour, `expected a neighbour of (1,1), got ${shot}`);
    game.rng = B.makeRng(100 + i);
  }
});

test("hard computer fires at an untried cell after a hit", () => {
  const game = B.createGame({ difficulty: "hard", playerShips: rowFleet(), computerShips: rowFleet(), rng: B.makeRng(17) });
  B.receiveShot(game.player, at(4, 0));
  const shot = B.chooseComputerShot(game);
  assert.equal(game.player.shots[shot], null);
});

test("hard computer never fires at a known miss or a sunk ship's cells", () => {
  const game = B.createGame({ difficulty: "hard", playerShips: rowFleet(), computerShips: rowFleet(), rng: B.makeRng(19) });
  B.receiveShot(game.player, at(9, 9));
  for (let i = 0; i < 30; i++) {
    const shot = B.chooseComputerShot(game);
    assert.equal(game.player.shots[shot], null);
    B.receiveShot(game.player, shot);
  }
});

test("a full game against each difficulty ends with a winner and no repeat shots", () => {
  for (const difficulty of Object.keys(B.DIFFICULTIES)) {
    const rng = B.makeRng(23);
    const game = B.createGame({ difficulty, playerShips: B.randomFleet(rng), computerShips: B.randomFleet(rng), rng });
    let guard = 0;
    while (!game.winner && guard < 200) {
      const untried = game.computer.shots.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0);
      const result = B.playerFire(game, untried[Math.floor(rng() * untried.length)]);
      assert.equal(result.status, "ok");
      guard += 1;
    }
    assert.ok(game.winner === "player" || game.winner === "computer", `${difficulty} game did not finish`);
    assert.ok(guard <= 100, `${difficulty} game took ${guard} rounds`);
  }
});
