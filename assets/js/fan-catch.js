(() => {
  "use strict";
  const game = document.getElementById("catch-game");
  const get = name => document.getElementById("catch-" + name);
  const canvas = get("board");
  const ctx = canvas.getContext("2d");
  const stage = canvas.parentElement;
  const artists = [...game.querySelectorAll("[data-artist]")];
  const images = Object.fromEntries([...game.querySelectorAll("[data-item]")].map(img => [img.dataset.item, img]));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const recordKey = "mm.fanCatch.best";
  const keys = new Set();
  let artist, accent, round, width, height, previous, frameId, audio;
  let itemSize, arcScale;
  let mode = "picker";
  let best = 0;
  let effects = [];

  try { best = Number(localStorage.getItem(recordKey)) || 0; } catch {}
  get("best").textContent = best;

  function select(button) {
    artist = button.dataset.artist;
    for (const option of artists) option.setAttribute("aria-pressed", option === button);
    const style = getComputedStyle(button);
    accent = style.getPropertyValue("--accent").trim();
    game.style.setProperty("--accent", accent);
    game.style.setProperty("--position", style.getPropertyValue("--position"));
    get("start").querySelector("span").textContent = artist;
  }

  for (const button of artists) button.onclick = () => select(button);
  select(artists[0]);

  function tone(hz, end, length = 0.15) {
    if (!audio || get("sound").getAttribute("aria-pressed") !== "true") return;
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    oscillator.frequency.setValueAtTime(hz, now);
    oscillator.frequency.exponentialRampToValueAtTime(end, now + length);
    volume.gain.setValueAtTime(0.08, now);
    volume.gain.exponentialRampToValueAtTime(0.001, now + length);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + length);
  }

  get("sound").hidden = !window.AudioContext;
  get("sound").onclick = () => {
    const enabled = get("sound").getAttribute("aria-pressed") !== "true";
    if (enabled) {
      audio ||= new AudioContext();
      audio.resume();
    }
    get("sound").setAttribute("aria-pressed", enabled);
    tone(440, 880);
  };

  function fitStage() {
    const rect = stage.getBoundingClientRect();
    if (rect.top < 70 || rect.bottom > innerHeight) {
      stage.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  function resize() {
    if (!round || canvas.hidden) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Compress the arc on short screens so its peak stays below the HUD.
    itemSize = Math.min(76, width * 0.155, height * 0.17);
    const clearance = get("stats").offsetHeight + 18 + itemSize / 2;
    arcScale = Math.min(1, (0.85 - clearance / height) / 0.63);
    round.width = Math.min(0.26, Math.max(0.16, 100 / width));
    FanCatch.move(round, round.x);
    if (mode === "play") fitStage();
    render();
  }
  new ResizeObserver(resize).observe(stage);

  function drawBox() {
    const w = round.width * width;
    const h = Math.min(height * 0.125, w * 0.47);
    ctx.save();
    ctx.translate(round.x * width, height * 0.85);
    ctx.scale(w / 160, h / 54);
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#1b0c43";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-80, 3);
    ctx.lineTo(-68, -9);
    ctx.lineTo(68, -9);
    ctx.lineTo(80, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    const gloss = ctx.createLinearGradient(0, 3, 0, 54);
    gloss.addColorStop(0, "#ffffff");
    gloss.addColorStop(0.12, accent);
    gloss.addColorStop(0.45, accent);
    gloss.addColorStop(1, "#4c198f");
    ctx.fillStyle = gloss;
    ctx.beginPath();
    ctx.moveTo(-79, 3);
    ctx.lineTo(79, 3);
    ctx.lineTo(69, 51);
    ctx.lineTo(-69, 51);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.fillRect(-13, 4, 26, 46);
    ctx.fillRect(-78, 10, 156, 3);
    ctx.fillStyle = "#ff268b";
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.bezierCurveTo(-18, -1, -34, 25, 0, 43);
    ctx.bezierCurveTo(34, 25, 18, -1, 0, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function screenY(y) {
    return (0.85 + (y - 0.85) * arcScale) * height;
  }

  function drawItem(item) {
    const { t, x, y } = FanCatch.position(item, round.time);
    const size = itemSize * (0.55 + 0.52 * t);
    const color = item.kind === "tomato" ? "#ff414c" : item.kind === "star" ? "#ffdc57" : "#78faff";
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    // The ring marks the landing point, even before the gift reaches its peak.
    ctx.globalAlpha = 0.4 + t * 0.6;
    ctx.beginPath();
    ctx.ellipse(item.x * width, height * 0.85, 10 + size * 0.36, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (!reduced.matches) {
      for (let i = 1; i <= 6; i++) {
        const trail = FanCatch.position(item, round.time - 0.023 * i);
        if (trail.t < 0) break;
        ctx.fillStyle = color;
        ctx.globalAlpha = (7 - i) / 10;
        ctx.beginPath();
        ctx.arc(trail.x * width + Math.sin(i * 4) * 5, screenY(trail.y), (7 - i) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.translate(x * width, screenY(y));
    if (!reduced.matches) ctx.rotate((item.x > item.from ? 1 : -1) * (t - 0.8) * 1.4);
    const image = images[item.kind];
    if (image.naturalWidth) ctx.drawImage(image, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  function drawFeedback(event) {
    const age = (round.time - event.time) / 0.68;
    const good = event.delta > 0;
    ctx.save();
    ctx.translate(Math.max(36, Math.min(width - 36, event.x * width)), height * 0.81);
    ctx.globalAlpha = 1 - age * age;
    if (!reduced.matches) {
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        const r = (30 + 60 * age) * (1 + (i % 2) * 0.35);
        ctx.fillStyle = good ? [accent, "#fff", "#ffda57"][i % 3] : "#ff5d6f";
        ctx.fillRect(r * Math.cos(a), r * Math.sin(a) - 40 * age, 4, 7);
      }
      ctx.translate(0, -age * 58);
    }
    ctx.font = "800 " + Math.min(25, width * 0.054) + "px system-ui";
    ctx.textAlign = "center";
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1d0a39";
    ctx.fillStyle = good ? "#ffeb87" : "#ff92a0";
    const label = !event.hit ? "Miss" : good ? "+" + event.delta : event.delta || "Oops";
    ctx.strokeText(label, 0, 0);
    ctx.fillText(label, 0, 0);
    if (event.bonus) {
      ctx.fillStyle = "#fff";
      ctx.strokeText(event.bonus, 0, -28);
      ctx.fillText(event.bonus, 0, -28);
    }
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    drawBox();
    for (let i = round.items.length - 1; i >= 0; i--) drawItem(round.items[i]);
    for (const event of effects) drawFeedback(event);
  }

  function updateStats() {
    get("score").textContent = round.score;
    get("streak").textContent = round.streak + " · " + FanCatch.multiplier(round.streak) + "×";
    get("time").textContent = Math.ceil(FanCatch.duration - round.time) + "s";
  }

  function frame(now) {
    const direction = Number(keys.has("ArrowRight") || keys.has("d")) - Number(keys.has("ArrowLeft") || keys.has("a"));
    const second = Math.floor(round.time);
    const events = FanCatch.step(round, Math.max(0, now - previous) / 1000, direction);
    previous = now;
    effects = effects.filter(event => round.time - event.time < 0.68);
    for (const event of events) {
      const bonus = round.streak === 5 || round.streak === 10 ? FanCatch.multiplier(round.streak) + "×" : "";
      effects.push({ ...event, time: round.time, bonus });
      if (event.delta > 0) tone(440 + (round.streak % 5) * 70, event.kind === "star" ? 1760 : 880);
      else tone(230, 90);
    }
    if (events.length || second !== Math.floor(round.time)) updateStats();
    render();
    if (round.time >= FanCatch.duration) showResult(true);
    else frameId = requestAnimationFrame(frame);
  }

  function showResult(finished) {
    if (mode !== "play") return;
    mode = finished ? "finished" : "paused";
    cancelAnimationFrame(frameId);
    keys.clear();
    const record = finished && round.score > best;
    if (record) {
      best = round.score;
      get("best").textContent = best;
      try { localStorage.setItem(recordKey, best); } catch {}
    }
    if (finished) tone(440, 1320, 0.5);
    get("pause").hidden = true;
    get("stats").hidden = true;
    get("record").hidden = false;
    get("result").hidden = false;
    canvas.inert = true;
    get("title").textContent = finished ? (record ? "New best!" : "Show over!") : "Paused";
    get("summary").textContent = artist + " · " + round.score + " points · " + round.caught + " caught · Best streak " + round.bestStreak;
    get("next").textContent = finished ? "Play again" : "Resume";
    get("next").focus({ preventScroll: true });
  }

  function play() {
    if (mode !== "paused") {
      round = FanCatch.createRound();
      effects = [];
    }
    mode = "play";
    get("record").hidden = true;
    get("picker").hidden = true;
    get("result").hidden = true;
    get("stats").hidden = false;
    get("pause").hidden = false;
    canvas.hidden = false;
    canvas.inert = false;
    resize();
    updateStats();
    canvas.focus({ preventScroll: true });
    previous = performance.now();
    frameId = requestAnimationFrame(frame);
  }

  get("start").onclick = get("next").onclick = play;
  get("pause").onclick = () => showResult(false);
  get("back").onclick = () => {
    mode = "picker";
    canvas.hidden = get("result").hidden = true;
    get("picker").hidden = false;
    artists.find(button => button.dataset.artist === artist).focus({ preventScroll: true });
  };
  window.addEventListener("blur", () => showResult(false));
  document.addEventListener("visibilitychange", () => { if (document.hidden) showResult(false); });

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }
  document.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const key = keyName(event);
    if (key === "p" && mode === "paused" && !event.repeat) play();
    else if (mode === "play") {
      if ((key === "Escape" || key === "p") && !event.repeat) showResult(false);
      if (["a", "d", "ArrowLeft", "ArrowRight"].includes(key)) {
        event.preventDefault();
        keys.add(key);
      }
    }
  });
  document.addEventListener("keyup", event => keys.delete(keyName(event)));

  function point(event) {
    if (mode !== "play" || !event.isPrimary) return;
    FanCatch.move(round, (event.clientX - canvas.getBoundingClientRect().left) / width);
  }
  canvas.onpointerdown = event => {
    canvas.setPointerCapture(event.pointerId);
    point(event);
  };
  canvas.onpointermove = event => {
    if (event.pointerType === "mouse" || canvas.hasPointerCapture(event.pointerId)) point(event);
  };
})();
