/* The board after setup and at the end of the game, after the race on the game page: hexes by resource with their
   numbers, and every seat's settlements, cities, roads and ships in that game's piece colors.
   Data: data/boards.js (window.CATAN_BOARDS, from data/boards.json), loaded the first time a game page opens.
   Coordinates are the decoder's: hexes [x, y] (cube, z = -x - y), corners [x, y, z] summing to 1 or 2. TwoSheep
   draws the board pointy-top with y as the row (down) and x running left to right, and so does this. */
(function () {
  "use strict";
  if (!document.querySelector('link[href="board.css"]')) {
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.href = "board.css";
    document.head.appendChild(l);
  }

  const TERRAIN = { 0: "desert", 1: "wood", 2: "brick", 3: "sheep", 4: "wheat", 5: "ore", 6: "gold", 7: "fog" };
  const LABEL = { wood: "Wood", brick: "Brick", sheep: "Sheep", wheat: "Wheat", ore: "Ore", gold: "Gold", desert: "Desert", fog: "Fog" };
  const SQ3 = Math.sqrt(3);
  const px = (x, y) => [SQ3 * (x + y / 2), 1.5 * y];
  // A corner is the average of the three hexes it touches: v minus (s/3, s/3, s/3), s = 1 or 2.
  const cornerPx = (v) => { const s = v[0] + v[1] + v[2]; return px(v[0] - s / 3, v[1] - s / 3); };
  const HEX = Array.from({ length: 6 }, (_, k) => [Math.cos(Math.PI / 6 + k * Math.PI / 3), Math.sin(Math.PI / 6 + k * Math.PI / 3)]);
  const f = (n) => +n.toFixed(3);
  const pts = (cx, cy, list, r = 1) => list.map(([a, b]) => `${f(cx + a * r)},${f(cy + b * r)}`).join(" ");
  const SETTLEMENT = [[-0.22, 0.2], [0.22, 0.2], [0.22, -0.06], [0, -0.27], [-0.22, -0.06]];
  const CITY = [[-0.34, 0.23], [0.34, 0.23], [0.34, -0.08], [0.06, -0.08], [0.06, -0.18], [-0.14, -0.35], [-0.34, -0.18]];

  let loading = null;
  function load() {
    if (window.CATAN_BOARDS) return Promise.resolve(window.CATAN_BOARDS);
    if (!loading) {
      loading = new Promise((resolve) => {
        const s = document.createElement("script");
        s.src = "data/boards.js";
        s.onload = () => resolve(window.CATAN_BOARDS || {});
        s.onerror = () => { loading = null; resolve({}); };
        document.head.appendChild(s);
      });
    }
    return loading;
  }

  function svg(b, colors, label) {
    const tc = (seat) => `var(--tc-${colors[seat - 1] || "black"})`;
    const xs = [], ys = [];
    const grow = ([x, y], m) => { xs.push(x - m, x + m); ys.push(y - m, y + m); };
    b.hexes.forEach(([x, y]) => grow(px(x, y), 1));
    b.routes.forEach((r) => { grow(cornerPx(r.slice(0, 3)), 0.2); grow(cornerPx(r.slice(3, 6)), 0.2); });
    if (b.pirate) grow(px(...b.pirate), 0.4);
    const x0 = Math.min(...xs) - 0.1, y0 = Math.min(...ys) - 0.1, w = Math.max(...xs) + 0.1 - x0, h = Math.max(...ys) + 0.1 - y0;

    const hexes = b.hexes.map(([x, y, t, n]) => {
      const [cx, cy] = px(x, y), res = TERRAIN[t] || "fog";
      const tok = n && t !== 7 ? `<circle class="bd-tok" cx="${f(cx)}" cy="${f(cy)}" r="0.37"/>
        <text class="bd-num${n === 6 || n === 8 ? " hot" : ""}" x="${f(cx)}" y="${f(cy)}">${n}</text>` : "";
      return `<polygon class="bd-hex bd-${res}" points="${pts(cx, cy, HEX, 0.97)}" style="fill:var(--bd-${res})"><title>${LABEL[res]}${n && t !== 7 ? " " + n : ""}</title></polygon>${tok}`;
    }).join("");
    const routes = b.routes.map((r) => {
      const [ax, ay] = cornerPx(r.slice(0, 3)), [bx, by] = cornerPx(r.slice(3, 6));
      const k = 0.2, x1 = ax + (bx - ax) * k, y1 = ay + (by - ay) * k, x2 = bx - (bx - ax) * k, y2 = by - (by - ay) * k;
      const d = `x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"`;
      return `<line class="bd-edge-bg" ${d}/><line class="bd-edge${r[7] ? " ship" : ""}" ${d} style="stroke:${tc(r[6])}"/>`;
    }).join("");
    const buildings = b.buildings.map(([x, y, z, seat, kind]) => {
      const [cx, cy] = cornerPx([x, y, z]);
      return `<polygon class="bd-piece" points="${pts(cx, cy, kind === 2 ? CITY : SETTLEMENT)}" style="fill:${tc(seat)}"/>`;
    }).join("");
    // The robber stands left of the number token, or in the middle of a hex without one (desert, sea).
    const tokenAt = new Set(b.hexes.filter((hx) => hx[3] && hx[2] !== 7).map((hx) => hx[0] + "," + hx[1]));
    const marker = (h, what) => {
      if (!h) return "";
      const [hx, hy] = px(h[0], h[1]), cx = tokenAt.has(h[0] + "," + h[1]) ? hx - 0.58 : hx, cy = hy + 0.1;
      return `<g class="bd-robber"><title>${what}</title><circle cx="${f(cx)}" cy="${f(cy - 0.27)}" r="0.11"/><path d="M${f(cx - 0.16)},${f(cy + 0.12)} Q${f(cx)},${f(cy - 0.36)} ${f(cx + 0.16)},${f(cy + 0.12)} Z"/></g>`;
    };
    return `<svg class="bd-svg" viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(h)}" role="img" aria-label="${label}">
      ${hexes}${routes}${buildings}${marker(b.robber, "Robber")}${marker(b.pirate, "Pirate")}</svg>`;
  }

  function render(ctx, g, el, entry) {
    const seen = new Set();
    [entry.start, entry.end].forEach((b) => b && b.hexes.forEach((hx) => seen.add(TERRAIN[hx[2]] || "fog")));
    const order = ["wood", "brick", "sheep", "wheat", "ore", "gold", "desert", "fog"].filter((r) => seen.has(r));
    const nameOf = (pid) => {
      if (String(pid).startsWith("guest-")) return "Guest";
      if (String(pid).startsWith("bot-")) return "Bot";
      return ctx.P[pid] ? ctx.P[pid].name : pid;
    };
    // Seats in finishing order, so the key reads like the scores.
    const rank = Object.fromEntries(g.players.map((r) => [r.player, r.rank]));
    const seats = entry.seats.map((pid, i) => ({ pid, color: entry.colors[i] }))
      .sort((a, b) => (rank[a.pid] || 99) - (rank[b.pid] || 99));
    const fig = (b, cap, label) => (b ? `<figure class="bd-fig"><figcaption>${cap}</figcaption>${svg(b, entry.colors, label)}</figure>` : "");
    el.innerHTML = `<div class="bd-pair">
        ${fig(entry.start, "After setup", "The board after setup")}
        ${fig(entry.end, g.turns ? `End of game, turn ${g.turns}` : "End of game", "The board at the end of the game")}
      </div>
      <ul class="legend bd-key">${order.map((r) => `<li><span class="sw box bd-sw-${r}" style="--c:var(--bd-${r})"></span>${LABEL[r]}</li>`).join("")}</ul>
      <ul class="legend bd-key">${seats.map((s) => `<li><span class="sw box" style="--c:var(--tc-${s.color})"></span>${ctx.esc(nameOf(s.pid))}</li>`).join("")}
        <li class="bd-note">Small house a settlement, large a city, dashes a ship. The figure is the robber, or on the sea the pirate. Red numbers roll most often.</li></ul>`;
  }

  // It sits after the race on the page, above closeness and the deep stats (gamePage in app.js). The section is there
  // from the start so the page's side menu lists it; it is removed if the game turns out to have no board.
  (window.Hooks.game = window.Hooks.game || []).push({
    html(ctx, g) {
      return g.twosheep_id ? `<section class="block" data-title="The board">
        <h2>The board</h2>
        <p class="note">Every hex with its number, and each player's pieces in the colors they played that game.</p>
        <div class="bd" id="bd-${ctx.esc(g.id)}"></div></section>` : "";
    },
    draw(ctx, g) {
      if (!g.twosheep_id) return;
      load().then((boards) => {
        const el = document.getElementById(`bd-${g.id}`), entry = boards[g.id];
        if (el && entry) render(ctx, g, el, entry);
        else if (el) el.closest("section").remove();  // the side menu renames the section's id, so find it this way
      });
    },
  });
})();
