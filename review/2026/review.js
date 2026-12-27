"use strict";
/* Year in Review.
   One canvas holds a dot for every entry published this year. Each chapter with
   a [data-stage] gives the dots a formation (the year, tag rows, a globe, ...);
   chapters without one send them off to be stars, lanterns or nothing.
   Everything else is IntersectionObserver plus CSS. No libraries. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
  // Small seeded generator, so the scatter is the same on every visit.
  let seed = 2026;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  const TAGS = {
    ISSUE: ["issue", "KNOWN ISSUE", "#8a5a1f"], CHANGE: ["change", "CHANGE", "#c9940f"], NEW: ["new", "NEW", "#1f8a4c"],
    NERF: ["nerf", "NERF", "#c0392b"], BUFF: ["buff", "BUFF", "#0f9b8e"], FIX: ["fix", "FIX", "#2b59c3"],
    HOTFIX: ["hotfix", "HOTFIX", "#c2255c"], EXPLOIT: ["exploit", "EXPLOIT", "#7048e8"], DEPRECATED: ["deprecated", "DEPRECATED", "#9c4a4a"],
  };
  // Palette: 0-8 tag colors, then orange, gold, white, blue, warm.
  const PAL = [...Object.values(TAGS).map((t) => t[2]), "#ff6600", "#ffc04d", "#fff8e2", "#9fb2ff", "#ffb45c"];
  const ORANGE = 9, GOLD = 10, WHITE = 11, BLUE = 12, WARM = 13;

  let data = null, N = 0;

  /* ---------- Reveals ---------- */
  const onSee = (els, fn, threshold = 0.25) => {
    const io = new IntersectionObserver((list) => list.forEach((e) => {
      if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); }
    }), { threshold });
    els.forEach((el) => io.observe(el));
  };
  const show = (el) => el.classList.add("in");
  onSee($$(".rv, .diff, .log li, .lanes article, .oil, .tree article"), show);
  onSee($$(".slow"), show, 0.6);

  /* ---------- Split-flap board ---------- */
  const REEL = " ABCDEFGHIJKLMNOPQRSTUVWXYZ'";
  const rows = $$(".row").map((row) => {
    const box = $(".flaps", row);
    const words = [row.dataset.out, row.dataset.via, row.dataset.in].filter(Boolean);
    box.insertAdjacentHTML("beforebegin", `<span class="sr">${words.join(" to ")}</span>`);
    const cells = Array.from({ length: 14 }, (_, i) => {
      const c = document.createElement("span");
      c.className = "flap";
      c.setAttribute("aria-hidden", "true");
      c.textContent = words[0][i] || " ";
      box.append(c);
      return c;
    });
    return { row, words, cells };
  });
  async function flipTo({ cells }, word, minSteps) {
    await Promise.all(cells.map(async (c, i) => {
      await wait(i * 45);
      const goal = word[i] || " ";
      if (!calm) {
        let at = REEL.indexOf(goal) - minSteps - (i % 3) + REEL.length * 2;
        for (let s = 0; s < minSteps + (i % 3); s++) {
          c.textContent = REEL[at++ % REEL.length];
          c.classList.remove("tick"); void c.offsetWidth; c.classList.add("tick");
          await wait(62);
        }
      }
      c.textContent = goal;
      c.classList.toggle("on", goal !== " ");
    }));
  }
  onSee(rows.map((r) => r.row), async (el) => {
    const r = rows.find((x) => x.row === el);
    await wait(700);
    for (const w of r.words.slice(1)) { await flipTo(r, w, 9); await wait(r.words.length > 2 ? 900 : 0); }
    el.classList.add("done");
  }, 0.9);

  /* ---------- Sandbox: the last line does not stop at the border ---------- */
  const pre = $("#sandbox pre");
  const LINES = ["$ run eval --isolated", "agents    ready", "network   blocked", "task      pass the benchmark", "", "looking for a way to pass...", "looking for another way...", ""];
  const LEAK = "found a door that was not on the map";
  async function typeSandbox() {
    pre.textContent = "";
    for (const line of LINES) {
      for (const ch of line) { pre.append(ch); await wait(line[0] === "l" ? 26 : 12); }
      pre.append("\n");
      await wait(120);
    }
    const pad = Math.max(0, Math.floor((pre.clientWidth - 40) / charWidth()) - 14);
    pre.append(" ".repeat(pad));
    const leak = document.createElement("span");
    leak.className = "leak";
    pre.append(leak);
    for (const ch of LEAK) { leak.append(ch); await wait(38); }
  }
  function charWidth() {
    const s = document.createElement("span");
    s.textContent = "0000000000"; pre.append(s);
    const w = s.getBoundingClientRect().width / 10; s.remove();
    return w || 9;
  }
  pre.textContent = LINES.join("\n");
  onSee([pre], typeSandbox, 0.5);

  // Each card stays blank until an escaped cursor reaches it and types it out.
  $$(".esc p").forEach((p) => {
    const text = p.textContent;
    p.innerHTML = '<span class="done"></span><span class="rest"></span>';
    p.firstChild.textContent = calm ? text : "";
    p.lastChild.textContent = calm ? "" : text;
    p.dataset.text = text;
  });
  onSee($$(".esc"), async (card) => {
    const p = $("p", card), text = p.dataset.text;
    if (!calm) {
      const wrap = card.closest(".wrap"), o = wrap.getBoundingClientRect();
      const from = pre.getBoundingClientRect(), to = p.getBoundingClientRect();
      const a = document.createElement("i");
      a.className = "agent";
      a.style.transform = `translate(${from.left - o.left + from.width * 0.8}px, ${from.bottom - o.top - 60}px)`;
      wrap.append(a);
      void a.offsetWidth;
      a.style.transform = `translate(${to.left - o.left}px, ${to.top - o.top + 2}px)`;
      await wait(1000);
      a.remove();
      for (let i = 1; i <= text.length; i += 2) {
        p.firstChild.textContent = text.slice(0, i);
        p.lastChild.textContent = text.slice(i);
        await wait(16);
      }
    }
    p.textContent = text;
    show(card);
  }, 0.35);

  /* ---------- Oil line ---------- */
  (() => {
    // [week, price, label side]; the first two were reported only as "above $100".
    const pts = [[30, 100, "above 100"], [37, 100, "above 100"], [41, 105.3, "105"], [43, 117, "117"], [50, 87, "87"], [51, 83.1, "83"], [52, 91, "91"]];
    const x = (w) => 50 + ((w - 30) / 22) * 800, y = (p) => 260 - ((p - 75) / 47) * 220;
    const small = innerWidth < 760;
    let s = "";
    for (const g of [80, 100, 120]) s += `<line class="grid" x1="50" x2="880" y1="${y(g)}" y2="${y(g)}"/><text class="ax" x="0" y="${y(g) + 5}">${g}</text>`;
    s += `<path pathLength="1" d="M${pts.map((p) => `${x(p[0])} ${y(p[1])}`).join("L")}"/>`;
    pts.forEach(([w, p, label], i) => {
      const low = i === 5;
      if (small && (i === 1 || i === 4)) label = "";
      s += `<g class="pt" style="--at:${(w - 30) / 22}"><circle cx="${x(w)}" cy="${y(p)}" r="6"/><text x="${x(w)}" y="${y(p) + (low ? 32 : -16)}" text-anchor="${i === 0 ? "start" : i === 6 ? "end" : "middle"}"${i === 6 ? ' dx="26"' : ""}>${label}</text></g>`;
    });
    [["Jul", 30], ["Sep", 37], ["Oct", 43], ["Dec", 51]].forEach(([m, w]) => { s += `<text class="ax" x="${x(w)}" y="294" text-anchor="middle">${m}</text>`; });
    $("#oil svg").innerHTML = s;
  })();

  /* ---------- Constellation line ---------- */
  const treePath = $("#tree path");
  let treeLen = 1;
  function layoutTree() {
    const o = $("#tree").getBoundingClientRect();
    const pts = $$("#tree article").map((a) => {
      const r = a.getBoundingClientRect(), s = getComputedStyle(a, "::before");
      return [r.left - o.left + parseFloat(s.left) + 11, r.top - o.top + 17];
    });
    // Two rows: leave the first at the right edge and come back along the second.
    if (innerWidth > 760) pts.splice(4, 0, [o.width + 18, pts[3][1] + 34], [o.width + 18, pts[4][1] - 30]);
    treePath.setAttribute("d", "M" + pts.map((p) => p.join(" ")).join("L"));
    treeLen = treePath.getTotalLength();
    treePath.style.strokeDasharray = treeLen;
  }

  /* ---------- Dots ---------- */
  const canvas = $("#field"), ctx = canvas.getContext("2d", { alpha: false });
  let W = 0, H = 0, dpr = 1;
  let X, Y, S, A, C, FX, FY, FS, FA, DELAY, R1, R2, R3, order, rowOf, slot, stack, tagCount, tagStart, placeMax;
  let mode = "", switchedAt = 0, word = "2026", wave = -1e9, spin = 0.9, spinV = 0, globeFade = 0;
  const section = { list: $$("main > section") };

  function setup() {
    N = data.t.length;
    [X, Y, S, A, FX, FY, FS, FA, DELAY, R1, R2, R3] = Array.from({ length: 12 }, () => new Float32Array(N));
    C = new Uint8Array(N).fill(ORANGE);
    slot = new Uint16Array(N); rowOf = new Uint8Array(N); stack = new Uint16Array(N);
    tagCount = new Array(9).fill(0);
    const perPlace = {};
    for (let k = 0; k < N; k++) {
      R1[k] = rnd(); R2[k] = rnd(); R3[k] = rnd();
      DELAY[k] = rnd();
      rowOf[k] = +data.t[k]; slot[k] = tagCount[rowOf[k]]++;
      const p = data.place[k]; perPlace[p] = perPlace[p] || 0; stack[k] = perPlace[p]++;
      X[k] = R1[k] * innerWidth; Y[k] = R2[k] * innerHeight; S[k] = 2; A[k] = 0;
    }
    placeMax = Math.max(...Object.entries(perPlace).filter(([p]) => p >= 0).map(([, n]) => n));
    order = Array.from({ length: N }, (_, k) => k).sort((a, b) => R3[a] - R3[b]);
    $("#tagRows").innerHTML = data.types.map((t, i) => `<li><span class="tag ${TAGS[t][0]}">${TAGS[t][1]}</span><span class="n">${tagCount[i]}</span></li>`).join("");
    $("#topPlaces").innerHTML = data.places.slice().sort((a, b) => b[3] - a[3]).slice(0, 5)
      .map((p) => `<li><b>${p[3]}</b><span>${p[0].replace(" server", "-wide")}</span></li>`).join("");
    const most = Math.max(...Object.values(data.lanes).flat());
    $$("[data-lane]").forEach((el) => {
      $(".cells", el).innerHTML = data.lanes[el.dataset.lane].map((v, k) => `<i style="--v:${v / most};--k:${k}"></i>`).join("");
    });
  }

  // Any short string as a dot matrix of about N points on a 1000 x 400 plate.
  const wordCache = {};
  function wordPoints(str) {
    if (wordCache[str]) return wordCache[str];
    const c = document.createElement("canvas"); c.width = 1000; c.height = 400;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.font = "900 400px " + getComputedStyle(document.body).fontFamily;
    const m = g.measureText(str), scale = Math.min(1, 960 / m.width);
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.translate(500, 345); g.scale(scale, 1.08);
    g.fillText(str, 0, 0);
    const px = g.getImageData(0, 0, 1000, 400).data;
    let pts = [], step = 4;
    for (; step < 20; step += 0.25) {
      pts = [];
      for (let y = step / 2; y < 400; y += step) for (let x = step / 2; x < 1000; x += step) {
        if (px[((y | 0) * 1000 + (x | 0)) * 4 + 3] > 128) pts.push(x, y);
      }
      if (pts.length / 2 <= N) break;
    }
    return (wordCache[str] = { pts, step, n: pts.length / 2 });
  }

  const out = { x: 0, y: 0, s: 0, a: 0, c: 0 };
  const cosT = Math.cos(0.36), sinT = Math.sin(0.36);
  function project(lat, lon, r) {
    const la = lat * 0.0174533, lo = lon * 0.0174533 + spin;
    const x = Math.cos(la) * Math.sin(lo), y0 = Math.sin(la), z0 = Math.cos(la) * Math.cos(lo);
    const y = y0 * cosT - z0 * sinT, z = y0 * sinT + z0 * cosT;
    return [x * r, -y * r, z];
  }
  let tagBox = null; // recomputed when the stage size changes
  function tagLayout(r) {
    if (tagBox && tagBox.w === r.width && tagBox.h === r.height) return tagBox;
    const small = r.width < 700, left = small ? 94 : 114, rowH = r.height / 9;
    let cell = 12, per = 1;
    for (; cell > 2; cell -= 0.25) {
      per = Math.max(1, Math.floor((rowH - 5) / cell));
      if (Math.ceil(Math.max(...tagCount) / per) * cell <= r.width - left - 44) break;
    }
    tagBox = { w: r.width, h: r.height, left, rowH, cell, per };
    $$("#tagRows .n").forEach((el, i) => { el.style.left = left + Math.ceil(tagCount[i] / per) * cell + 8 + "px"; });
    return tagBox;
  }

  function target(k, r, now) {
    out.c = rowOf[k];
    switch (mode) {
      case "year": case "final": {
        const w = wordPoints(word), i = k;
        const f = r.width / 1000;
        if (i < w.n) {
          out.x = r.left + w.pts[i * 2] * f; out.y = r.top + w.pts[i * 2 + 1] * f; out.a = 1; out.s = w.step * f * 0.74;
          if (mode === "year") out.c = ORANGE;
          else {
            out.c = word === "2027" ? (R1[k] < 0.62 ? GOLD : ORANGE) : WHITE;
            // A ring runs through the number on every note of the song.
            const d = Math.hypot(w.pts[i * 2] - 500, w.pts[i * 2 + 1] - 200), at = (now - wave) * 1.1;
            out.s *= 1 + 0.9 * Math.exp(-Math.pow((d - at) / 60, 2));
          }
        } else { out.x = r.left + r.width * R1[k]; out.y = r.top + r.height * (0.5 + (R2[k] - 0.5) * 2.4); out.a = 0; out.s = 1; out.c = mode === "year" ? ORANGE : WHITE; }
        break;
      }
      case "tags": {
        const b = tagLayout(r), i = slot[k];
        out.x = r.left + b.left + (Math.floor(i / b.per) + 0.5) * b.cell;
        out.y = r.top + b.rowH * (rowOf[k] + 0.5) + ((i % b.per) - (b.per - 1) / 2) * b.cell;
        out.s = b.cell * 0.78; out.a = 1;
        break;
      }
      case "globe": {
        const R = Math.min(r.width, r.height) * 0.335, cx = r.left + r.width / 2, cy = r.top + r.height * 0.55, p = data.place[k];
        out.s = Math.max(2, R / 72);
        if (p < 0) { // no single place: a slow ring around the whole server
          const a = R1[k] * 6.2832 + now * 0.00012, rr = R * (1.5 + R2[k] * 0.16);
          out.x = cx + Math.cos(a) * rr; out.y = cy + Math.sin(a) * rr * 0.26;
          out.a = Math.sin(a) > 0 || Math.abs(Math.cos(a) * rr) > R ? 0.95 : 0;
        } else {
          const q = data.places[p], h = 1.015 + (stack[k] / placeMax) * 0.95;
          const [x, y, z] = project(q[1] + (R1[k] - 0.5) * 3.4, q[2] + (R2[k] - 0.5) * 3.4, R * h);
          out.x = cx + x; out.y = cy + y;
          out.a = z > -0.04 || Math.hypot(x, y) > R ? 1 : 0;
        }
        break;
      }
      case "stars": {
        out.x = R1[k] * W; out.y = (((R2[k] * 1.3 * H - scrollY * 0.03 * (0.3 + R3[k])) % (H * 1.1)) + H * 1.1) % (H * 1.1);
        out.s = 1 + R3[k] * R3[k] * 1.9; out.c = R3[k] > 0.8 ? BLUE : WHITE;
        out.a = k % 3 ? 0 : 0.18 + 0.4 * R3[k] * (0.6 + 0.4 * Math.sin(now * 0.0012 + R1[k] * 40));
        break;
      }
      case "lanterns": {
        const life = (R2[k] + now * 0.0000085 * (0.5 + R3[k])) % 1;
        out.x = (R1[k] + Math.sin(now * 0.0003 + R3[k] * 50) * 0.006) * W; out.y = H * (1.04 - life * 1.1);
        out.s = 2 + R3[k] * 4; out.c = WARM;
        out.a = k % 10 ? 0 : 0.85 * Math.sin(life * Math.PI);
        break;
      }
      default:
        out.x = R1[k] * W; out.y = H * (1.05 + R2[k] * 0.2); out.s = 1.5; out.a = 0;
    }
  }

  function setMode(next, now) {
    if (next === mode) return;
    mode = next;
    morph(now);
    $("#tagRows").classList.toggle("on", next === "tags");
  }
  function morph(now) {
    FX.set(X); FY.set(Y); FS.set(S); FA.set(A);
    switchedAt = now;
  }

  function drawDots(now, stage) {
    const r = stage ? stage.getBoundingClientRect() : null;
    const fast = mode === "final" && word !== "2027";
    const span = calm ? 0 : fast ? 260 : 950, lag = calm ? 0 : fast ? 160 : 650;
    const buckets = PAL.map(() => []);

    globeFade += ((mode === "globe" ? 1 : 0) - globeFade) * 0.08;
    if (globeFade > 0.02 && r && mode === "globe") {
      const R = Math.min(r.width, r.height) * 0.335, cx = r.left + r.width / 2, cy = r.top + r.height * 0.55;
      ctx.globalAlpha = globeFade;
      ctx.fillStyle = "#fff6e0"; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
      ctx.fillStyle = "#9f8148";
      const d = Math.max(1.4, R / 110);
      for (let i = 0; i < data.land.length; i += 2) {
        const [x, y, z] = project(data.land[i], data.land[i + 1], R);
        if (z > 0) ctx.fillRect(cx + x - d / 2, cy + y - d / 2, d, d);
      }
    }
    for (let k = 0; k < N; k++) {
      target(k, r || { left: 0, top: 0, width: W, height: H }, now);
      const t = span ? clamp((now - switchedAt - DELAY[k] * lag) / span) : 1, e = ease(t);
      if (e >= 1) { X[k] = out.x; Y[k] = out.y; S[k] = out.s; A[k] = out.a; }
      else {
        const arc = Math.sin(e * Math.PI) * (R1[k] - 0.5) * (fast ? 30 : 190);
        X[k] = mix(FX[k], out.x, e) + arc; Y[k] = mix(FY[k], out.y, e) - Math.abs(arc) * 0.5;
        S[k] = mix(FS[k], out.s, e); A[k] = mix(FA[k], out.a, e);
      }
      if (e > 0.35) C[k] = out.c;
      if (A[k] > 0.02 && Y[k] > -10 && Y[k] < H + 10) buckets[C[k]].push(k);
    }
    buckets.forEach((list, c) => {
      ctx.fillStyle = PAL[c];
      for (const k of list) { ctx.globalAlpha = A[k]; const s = S[k]; ctx.fillRect(X[k] - s / 2, Y[k] - s / 2, s, s); }
    });
    ctx.globalAlpha = 1;
  }

  /* ---------- Confetti: a small handful ---------- */
  let bits = [];
  const FEST = ["#ff6600", "#ffc04d", "#3ecf7f", "#6f9bff", "#ff5c8a", "#1fd0c0", "#f3efe4"];
  function confetti(n, power) {
    if (calm) return;
    for (let i = 0; i < n; i++) {
      const left = i % 2;
      bits.push({
        x: left ? W * 0.12 : W * 0.88, y: H * 0.78,
        vx: (left ? 1 : -1) * (0.12 + Math.random() * 0.62) * power * Math.min(1, W / 900 + 0.25), vy: -(0.75 + Math.random() * 0.6) * power,
        w: 5 + Math.random() * 5, h: 8 + Math.random() * 8, r: Math.random() * 6.3, vr: (Math.random() - 0.5) * 0.012,
        f: Math.random() * 6.3, c: FEST[i % FEST.length],
      });
    }
  }
  function drawConfetti(dt, now) {
    if (!bits.length) return;
    bits = bits.filter((b) => b.y < H + 30);
    for (const b of bits) {
      b.vy = Math.min(b.vy + 0.0011 * dt, 0.16 + b.w * 0.012); // quick up, slow flutter down
      b.vx *= Math.pow(0.9985, dt);
      b.x += (b.vx + Math.sin(now * 0.003 + b.f) * 0.05) * dt; b.y += b.vy * dt; b.r += b.vr * dt;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.scale(1, Math.cos(now * 0.006 + b.f));
      ctx.fillStyle = b.c; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
    }
  }

  /* ---------- Sound: Auld Lang Syne (traditional), played by a small synth ---------- */
  const soundBtn = $("#sound");
  let soundOn = true, ac = null, master = null, song = null;
  try { soundOn = localStorage.getItem("reviewSound") !== "off"; } catch (e) { /* private mode */ }
  function syncSound() {
    soundBtn.textContent = soundOn ? "Sound on" : "Sound off";
    soundBtn.setAttribute("aria-pressed", soundOn);
    if (master) master.gain.setTargetAtTime(soundOn ? 0.55 : 0, ac.currentTime, 0.05);
  }
  function unlock() { // browsers only allow audio after a click, tap or key
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain();
      const comp = ac.createDynamicsCompressor();
      master.connect(comp).connect(ac.destination);
      master.gain.value = soundOn ? 0.55 : 0;
    }
    if (ac.state === "suspended") ac.resume();
  }
  addEventListener("pointerup", unlock); addEventListener("keydown", unlock);
  soundBtn.addEventListener("click", () => {
    soundOn = !soundOn;
    try { localStorage.setItem("reviewSound", soundOn ? "on" : "off"); } catch (e) { /* private mode */ }
    unlock(); syncSound();
  });
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function tone(bus, type, midi, at, len, vol, attack = 0.005) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = hz(midi);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(bus);
    o.start(at); o.stop(at + len + 0.05);
  }
  function bell(bus, midi, at, vol) {
    tone(bus, "sine", midi + 12, at, 2.2, vol);
    tone(bus, "sine", midi + 24, at, 1.0, vol * 0.35);
    tone(bus, "sine", midi + 31, at, 0.5, vol * 0.16);
  }
  function tick(n) { if (ac && ac.state === "running") bell(master, n > 3 ? 60 : 67, ac.currentTime, 0.12); }
  // [midi, beats]. One pickup beat, then sixteen bars of four.
  const C4 = 60, D = 62, F = 65, G = 67, A4 = 69, C5 = 72, D5 = 74;
  const TUNE = [[C4, 1],
    [F, 1.5], [F, .5], [F, 1], [A4, 1], [G, 1.5], [F, .5], [G, 1], [A4, 1], [F, 1.5], [F, .5], [A4, 1], [C5, 1], [D5, 3], [D5, 1],
    [C5, 1.5], [A4, .5], [A4, 1], [F, 1], [G, 1.5], [F, .5], [G, 1], [A4, 1], [F, 1.5], [D, .5], [D, 1], [C4, 1], [F, 3], [D5, 1],
    [C5, 1.5], [A4, .5], [A4, 1], [F, 1], [G, 1.5], [F, .5], [G, 1], [D5, 1], [C5, 1.5], [A4, .5], [A4, 1], [C5, 1], [D5, 3], [D5, 1],
    [C5, 1.5], [A4, .5], [A4, 1], [F, 1], [G, 1.5], [F, .5], [G, 1], [A4, 1], [F, 1.5], [D, .5], [D, 1], [C4, 1], [F, 4]];
  const TRIAD = { F: [53, 57, 60], C: [52, 55, 60], B: [53, 58, 62] };
  const BASS = { F: 41, C: 36, B: 46 };
  const BARS = ["F", "C", "F", "B", "F", "C", "BC", "F", "F", "C", "F", "B", "F", "C", "BC", "F"];
  function playSong() {
    stopSong();
    if (!ac || ac.state !== "running") return false;
    const beat = 60 / 104, t0 = ac.currentTime + 0.15, bus = ac.createGain(), notes = [];
    bus.connect(master);
    let t = t0;
    for (const [m, b] of TUNE) { bell(bus, m, t, 0.3); tone(bus, "triangle", m, t, b * beat + 0.5, 0.11, 0.02); notes.push(t); t += b * beat; }
    BARS.forEach((bar, i) => {
      const at = t0 + beat * (1 + i * 4), len = (4 / bar.length) * beat;
      [...bar].forEach((c, j) => {
        TRIAD[c].forEach((m) => tone(bus, "triangle", m, at + j * len, len + 0.7, 0.055, 0.12));
        tone(bus, "sine", BASS[c], at + j * len, len + 0.4, 0.2, 0.03);
      });
    });
    song = { bus, notes, next: 0, end: t };
    return true;
  }
  function stopSong() {
    if (!song) return;
    const { bus } = song;
    bus.gain.setTargetAtTime(0, ac.currentTime, 0.25);
    setTimeout(() => bus.disconnect(), 1500);
    song = null;
  }

  /* ---------- Midnight ---------- */
  const finale = $("#finale"), finaleCopy = $("#finaleCopy"), again = $("#again");
  let night = "idle", run = 0; // idle, counting, done
  async function midnight() {
    const id = ++run;
    night = "counting";
    finaleCopy.classList.remove("in");
    for (let n = 10; n >= 1; n--) {
      word = String(n); morph(performance.now());
      $("#clock").textContent = "23:59:" + (60 - n);
      tick(n);
      await new Promise((r) => setTimeout(r, 1000));
      if (id !== run) return;
    }
    night = "done";
    word = "2027"; morph(performance.now());
    $("#clock").textContent = "00:00";
    $("#say").textContent = "Happy New Year. It is 2027.";
    confetti(130, 1);
    const playing = playSong();
    again.textContent = playing ? "Play it again" : "Play the song";
    await new Promise((r) => setTimeout(r, 900));
    if (id === run) finaleCopy.classList.add("in");
  }
  again.addEventListener("click", () => {
    unlock();
    if (again.textContent === "Play the song") {
      setTimeout(() => { if (playSong()) { again.textContent = "Play it again"; confetti(60, 0.9); } }, 120);
    } else midnight();
  });
  addEventListener("visibilitychange", () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });

  /* ---------- Reading a dot ---------- */
  const card = $("#dotCard"), weekCache = {};
  async function openDot(k) {
    let i = 0, sum = 0;
    while (k >= sum + data.weeks[i].n) sum += data.weeks[i++].n;
    const w = data.weeks[i];
    try {
      weekCache[w.id] = weekCache[w.id] || fetch(`../../data/weeks/${w.id}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
      const week = await weekCache[w.id], e = week.sections[data.at[k * 2]].changes[data.at[k * 2 + 1]];
      const tag = TAGS[e.type] || TAGS.CHANGE, p = $("#dotText");
      p.innerHTML = `<span class="tag ${tag[0]}">${tag[1]}</span><br>`;
      p.append(e.text + " ");
      const a = document.createElement("a");
      a.href = `../../#${w.id}`; a.textContent = `${week.version}, ${w.label}`;
      p.append(a);
    } catch (err) {
      delete weekCache[w.id];
      $("#dotText").textContent = "That entry did not load. Check your connection and tap it again.";
    }
    card.hidden = true; void card.offsetWidth; card.hidden = false;
  }
  $("#dotClose").addEventListener("click", () => { card.hidden = true; });
  addEventListener("keydown", (e) => { if (e.key === "Escape") card.hidden = true; });
  $("[data-random]").addEventListener("click", () => data && openDot(Math.floor(Math.random() * N)));
  $$(".stage-tags, .stage-globe").forEach((el) => {
    let sx = 0, sy = 0, lx = 0, down = false;
    const globe = el.classList.contains("stage-globe");
    el.addEventListener("pointerdown", (e) => { down = true; sx = lx = e.clientX; sy = e.clientY; spinV = 0; if (globe) el.setPointerCapture(e.pointerId); });
    el.addEventListener("pointermove", (e) => { if (down && globe) { spinV = (e.clientX - lx) * 0.007; spin += spinV; lx = e.clientX; } });
    el.addEventListener("pointercancel", () => { down = false; });
    el.addEventListener("pointerup", (e) => {
      down = false;
      if (!data || Math.hypot(e.clientX - sx, e.clientY - sy) > 6) return;
      let best = -1, near = 16;
      for (let k = 0; k < N; k++) if (A[k] > 0.5) { const d = Math.hypot(X[k] - e.clientX, Y[k] - e.clientY); if (d < near) { near = d; best = k; } }
      if (best >= 0) openDot(best);
    });
  });

  /* ---------- Scroll: sky, clock, chapters ---------- */
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lerpC = (a, b, t) => a.map((v, i) => Math.round(mix(v, b[i], t)));
  const DUSK = [[0, hex("#fb7a1e")], [0.22, hex("#f58a3c")], [0.36, hex("#8a4a58")], [0.44, hex("#0b0c18")], [1, hex("#0c0d1b")]];
  const ramp = (stops, p) => { let i = 1; while (i < stops.length - 1 && p > stops[i][0]) i++; const [a, b] = [stops[i - 1], stops[i]]; return lerpC(a[1], b[1], clamp((p - a[0]) / (b[0] - a[0]))); };
  const eclipse = $("#eclipse"), skyBox = $(".sky");
  let ecl = 0, sky = "";
  // These start clipped, which an IntersectionObserver reads as "not visible".
  let clipped = $$(".bands li, .toast");
  const skyOf = (s, end) => (s.dataset.bg === "eclipse" ? ramp(DUSK, end ? 1 : 0) : hex(s.dataset.bg));

  function onScroll(now) {
    const mid = H / 2;
    let cur = section.list[0], rect = null;
    for (const s of section.list) { const r = s.getBoundingClientRect(); if (r.top <= mid) { cur = s; rect = r; } }
    rect = rect || cur.getBoundingClientRect();

    // Sky color blends only around the seam between two chapters.
    const i = section.list.indexOf(cur), zone = H * 0.3;
    let c = skyOf(cur, rect.bottom - mid < mid - rect.top);
    if (cur === eclipse) {
      ecl = clamp(-rect.top / (rect.height - H));
      c = ramp(DUSK, ecl);
      const m = ecl < 0.5 ? mix(1.7, 0, clamp(ecl / 0.46)) : mix(0, -1.7, clamp((ecl - 0.66) / 0.34));
      const tot = clamp((0.05 - Math.abs(m)) / 0.05);
      const st = skyBox.style;
      st.setProperty("--mx", m); st.setProperty("--dark", clamp((ecl - 0.2) / 0.2)); st.setProperty("--tot", tot);
      st.setProperty("--gem", clamp(1 - Math.abs(m - 0.055) / 0.06));
      $(".sun").style.opacity = ecl > 0.6 ? 0 : 1;
      $(".eclipse-copy").style.setProperty("--tot", tot);
    } else {
      const prev = section.list[i - 1], next = section.list[i + 1];
      const up = mid - rect.top, dn = rect.bottom - mid;
      if (prev && up < zone) c = lerpC(skyOf(prev, true), c, 0.5 + (up / zone) * 0.5);
      else if (next && dn < zone) c = lerpC(skyOf(next, false), c, 0.5 + (dn / zone) * 0.5);
    }
    clipped = clipped.filter((b) => b.getBoundingClientRect().top > H * 0.88 || show(b));
    // The canvas paints the sky. Styles are only touched when the color really changes.
    const tint = `rgb(${c})`;
    if (tint !== sky) {
      sky = tint;
      skyBox.style.setProperty("--moon", sky);
      $(".bar").style.setProperty("--sky", sky);
      document.body.dataset.tone = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 110 ? "light" : "dark";
    }
    const er = eclipse.getBoundingClientRect(), near = er.top < H && er.bottom > 0;
    if (near !== eclipse.classList.contains("near")) eclipse.classList.toggle("near", near);

    // Clock: 08:00 at the top, 23:59 at the door of the finale.
    if (night === "idle") {
      const p = clamp(scrollY / Math.max(1, finale.offsetTop)), m = Math.min(23 * 60 + 59, Math.round(480 + p * 960));
      const hm = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      if ($("#clock").textContent !== hm) $("#clock").textContent = hm;
    }

    // The big number climbs as it enters.
    const rd = $("#reading"), rr = rd.getBoundingClientRect();
    if (!calm && rr.top < H && rr.bottom > 0) { const v = mix(1, 1.7, clamp((H - rr.top) / (H * 0.62))).toFixed(1); if (rd.textContent !== v) rd.textContent = v; }

    const tr = $("#tree").getBoundingClientRect();
    treePath.style.strokeDashoffset = calm ? 0 : treeLen * (1 - clamp((H * 0.82 - tr.top) / tr.height));

    // Midnight starts by itself once the last chapter fills the screen.
    const ft = finale.getBoundingClientRect().top;
    if (night === "idle" && ft < H * 0.3 && data) midnight();
    else if (night !== "idle" && ft > H * 0.75) { run++; night = "idle"; word = "2026"; stopSong(); finaleCopy.classList.remove("in"); }

    if (!data) return null;
    let next = cur.dataset.field || "none";
    if (cur === eclipse) next = ecl > 0.42 ? "stars" : "none";
    if (cur === finale) next = "final"; else if (night === "idle") word = "2026";
    setMode(next, now);
    if (next !== "tags" && next !== "globe" && !card.hidden) card.hidden = true;
    return $("[data-stage]", cur);
  }

  let last = 0;
  function frame(now) {
    const dt = Math.min(50, now - last); last = now;
    const stage = onScroll(now);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    if (mode === "globe") { spin += calm ? 0 : 0.0018 + spinV; spinV *= 0.94; }
    if (song && ac) {
      while (song && song.next < song.notes.length && ac.currentTime >= song.notes[song.next]) { wave = now; song.next++; }
      if (song && ac.currentTime > song.end) { song = null; if (night === "done") confetti(50, 0.85); }
    }
    if (data) drawDots(now, stage);
    drawConfetti(dt, now);
    requestAnimationFrame(frame);
  }
  function resize() {
    W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    layoutTree();
  }
  addEventListener("resize", resize);

  syncSound();
  resize();
  requestAnimationFrame(frame);
  fetch("data.json?v=1").then((r) => r.json()).then((d) => { data = d; setup(); layoutTree(); })
    .catch(() => { /* the page still reads fine without the dots */ $$(".pin, .hero").forEach((el) => el.classList.add("nodots")); });
})();
