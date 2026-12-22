const test = require("node:test");
const assert = require("node:assert/strict");
const game = require("../assets/js/fan-catch-core");

test("the first bouquet rises from the crowd and lands at center", () => {
  const r = game.createRound();
  game.step(r, 0);
  const item = r.items[0];
  assert.equal(item.kind, "flowers");
  assert.ok(game.position(item, item.flight / 2).y < 0.25);
  assert.equal(game.position(item, item.flight).x, 0.5);
  assert.equal(game.step(r, item.flight)[0].delta, 10);
  assert.equal(r.caught, 1);
});

test("a streak doubles at five, triples at ten and resets on a miss", () => {
  const r = game.createRound();
  const run = dt => game.step(r, dt, 0, () => 0.5);
  while (r.caught < 5 && r.time < game.duration) run(0.01);
  assert.equal(game.multiplier(r.streak), 2);
  assert.equal(r.score, 10 + 15 + 25 + 10 + 20);
  while (r.caught < 11 && r.time < game.duration) run(0.01);
  assert.equal(game.multiplier(r.streak), 3);
  game.move(r, 1);
  run(1.25);
  assert.equal(r.streak, 0);
  assert.equal(r.bestStreak, 11);
});

test("tomatoes cost points but never make a score negative", () => {
  const r = game.createRound();
  r.next = Infinity;
  r.score = 25;
  r.streak = 4;
  r.items = [1, 2].map(flight => ({ kind: "tomato", x: 0.5, start: 0, flight }));
  assert.equal(game.step(r, 1)[0].delta, -20);
  assert.equal(r.streak, 0);
  assert.equal(game.step(r, 1)[0].delta, -5);
  assert.equal(r.score, 0);
});

test("both input methods stay on stage and every throw finishes before timeout", () => {
  const r = game.createRound();
  game.move(r, -1);
  assert.equal(r.x, r.width / 2);
  game.step(r, 1, 1);
  assert.equal(r.x, 1 - r.width / 2);
  while (r.time < game.duration) {
    game.step(r, 0.05);
    for (const item of r.items) {
      assert.ok(item.x >= 0 && item.x <= 1);
      assert.ok(item.start + item.flight <= game.duration);
    }
  }
  assert.equal(r.items.length, 0);
  assert.deepEqual(game.step(r, 1, -1), []);
  assert.equal(r.time, game.duration);
});
