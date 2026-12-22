// Horizontal positions are fractions of the stage. Times are in seconds.
const FanCatch = (() => {
  "use strict";

  const duration = 45;
  const points = { flowers: 10, letter: 15, bear: 25, star: 50, tomato: -20 };
  const gifts = ["flowers", "letter", "bear", "flowers", "bear", "letter", "star"];

  function createRound() {
    return {
      time: 0, next: 0, wave: 0, x: 0.5, width: 0.18, items: [],
      score: 0, caught: 0, streak: 0, bestStreak: 0
    };
  }

  function multiplier(streak) {
    return Math.min(3, 1 + Math.floor(streak / 5));
  }

  function launch(round, random) {
    const start = round.next;
    const pace = start / duration;
    const flight = 2.05 - 0.7 * pace;
    round.next += 1.22 - 0.64 * pace;
    if (start + flight > duration) return;

    function toss(kind, x) {
      const from = Math.max(0.06, Math.min(0.94, x + (random() - 0.5) * 0.36));
      round.items.push({ kind, x, from, start, flight });
    }

    // Give the player a free opening catch, then mix up the gifts and sides.
    const target = round.wave === 0 ? 0.5 : 0.09 + random() * 0.82;
    const kind = round.wave < 3 ? gifts[round.wave] : gifts[Math.floor(random() * gifts.length)];
    toss(kind, target);
    // A tomato always lands well clear of the gift in the same wave.
    if (round.wave >= 3 && round.wave % (pace > 0.6 ? 2 : 3) === 0) {
      toss("tomato", target + (target < 0.5 ? 1 : -1) * (0.29 + 0.1 * random()));
    }
    round.wave++;
  }

  function position(item, time) {
    const t = (time - item.start) / item.flight;
    return {
      t,
      x: item.from + (item.x - item.from) * t,
      // A throw starts in the crowd, peaks above it, then reaches the box.
      y: 0.64 + 0.21 * t - 2.06 * t * (1 - t)
    };
  }

  function land(round, item) {
    const hit = Math.abs(item.x - round.x) <= round.width / 2 + 0.012;
    const bad = item.kind === "tomato";
    if (!hit && bad) return;
    let delta = 0;
    if (hit && !bad) {
      round.caught++;
      round.streak++;
      round.bestStreak = Math.max(round.bestStreak, round.streak);
      delta = points[item.kind] * multiplier(round.streak);
    } else {
      round.streak = 0;
      if (bad) delta = Math.max(-round.score, points.tomato);
    }
    round.score += delta;
    return { kind: item.kind, x: item.x, hit, delta };
  }

  function move(round, x) {
    const edge = round.width / 2;
    round.x = Math.max(edge, Math.min(1 - edge, x));
  }

  function step(round, dt, direction = 0, random = Math.random) {
    const events = [];
    if (round.time >= duration) return events;
    round.time = Math.min(duration, round.time + dt);
    move(round, round.x + direction * dt * 1.18);
    while (round.next <= round.time) launch(round, random);
    while (round.items.length && round.items[0].start + round.items[0].flight <= round.time) {
      const event = land(round, round.items.shift());
      if (event) events.push(event);
    }
    return events;
  }

  return { duration, points, createRound, multiplier, position, move, step };
})();

if (typeof module === "object") module.exports = FanCatch;
