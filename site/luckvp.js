/* Dice luck and victory points (Luck page): one dot per player per decoded game, dice luck in standard deviations
   above or below the table's average that game, against final VP, with the least-squares line. Pick a player to
   color their games and draw their own line. Data: views[view].insights.luck_vp (scripts/insights.py luck_vp). */
(function () {
  "use strict";

  Object.assign(window.METHODS, {
    luck_vp: `<p><b>Dice luck</b> in a game is a player's cards from dice divided by their expected cards: what their settlements and cities would have produced with average rolls, skipping the hex under the robber. 1.00 is exactly par.</p>
      <p><b>Against the table.</b> Each game's table average is the plain mean of that ratio over every seat, guests and bots included. A dot's position is the player's ratio minus that average, divided by one standard deviation.</p>
      <p><b>The standard deviation</b> is one number for every game, so the scale means the same thing everywhere: the pooled spread of dice luck around each game's own average, √(Σ squared deviations from the game mean ÷ Σ (seats − 1)) over all decoded games. A game where everyone ran alike puts everyone near 0; a lopsided one spreads them out. Filtered views keep the all-games value.</p>
      <p><b>VP</b> is the player's final score. Games are played to different targets (10 to 14), so a game to 14 can put a loser above a game-to-10 winner.</p>
      <p>The line is the least-squares fit and r the Pearson correlation, over the dots shown. The dots of one game are tied together through its average, so these are descriptive, with no interval. Dots are nudged up or down by up to a fifth of a VP so equal scores don't hide each other; the numbers in the tooltips and the table are exact.</p>`,
  });

  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  // A fixed nudge per dot (from its game and player), so the picture is the same on every visit.
  const jitter = (p) => {
    let h = 2166136261;
    for (const ch of p.id + "|" + p.pid) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return (((h >>> 0) % 1000) / 1000 - 0.5) * 0.4;
  };
  let picked = null; // player id or null for everyone; kept while moving between pages

  function draw(ctx, host, D) {
    const nm = (pid) => (ctx.P[pid] ? ctx.P[pid].name : pid);
    let lastW = 0;
    const render = () => {
      const W = Math.floor(host.clientWidth);
      if (W < 200 || W === lastW) return;
      lastW = W;
      host.innerHTML = "";
      const H = Math.max(260, Math.min(420, Math.round(W * 0.55)));
      const m = { l: 34, r: 12, t: 12, b: 44 };
      const top = Math.max(14, D.max_vp);
      const R = Math.max(3, Math.ceil(Math.max(...D.points.map((p) => Math.abs(p.x)))));
      const X = (x) => m.l + ((x + R) / (2 * R)) * (W - m.l - m.r);
      const Y = (y) => H - m.b - (y / top) * (H - m.t - m.b);
      const svg = el("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img",
        "aria-label": `Scatter plot of dice luck in standard deviations from the table average against final VP for ${D.points.length} player games` }, host);
      for (let v = 0; v <= top; v += 2) {
        el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: "var(--hair)", "stroke-width": 1 }, svg);
        el("text", { x: m.l - 8, y: Y(v), "text-anchor": "end", "dominant-baseline": "central", "font-size": 12, fill: "var(--muted)" }, svg).textContent = v;
      }
      el("line", { x1: X(0), x2: X(0), y1: m.t, y2: H - m.b, stroke: "var(--axis)", "stroke-width": 1 }, svg);
      for (let v = -R; v <= R; v++) {
        el("text", { x: X(v), y: H - m.b + 16, "text-anchor": v === -R ? "start" : v === R ? "end" : "middle", "font-size": 12, fill: "var(--muted)" }, svg).textContent = v === 0 ? "table avg" : `${v > 0 ? "+" : "−"}${Math.abs(v)}`;
      }
      el("text", { x: m.l, y: H - 6, "font-size": 12, fill: "var(--muted)" }, svg).textContent = "← colder than the table (SD)";
      el("text", { x: W - m.r, y: H - 6, "text-anchor": "end", "font-size": 12, fill: "var(--muted)" }, svg).textContent = "hotter (SD) →";
      el("text", { x: m.l + 4, y: m.t, "font-size": 12, fill: "var(--muted)", "dominant-baseline": "central" }, svg).textContent = "VP";
      const sel = picked && D.points.some((p) => p.pid === picked) ? picked : null;
      const dots = el("g", {}, svg);
      // Draw order: everyone else, then the picked player's losses, then wins on top.
      const rank = (p) => (sel && p.pid !== sel ? 0 : p.won ? 2 : 1);
      const order = D.points.slice().sort((a, b) => rank(a) - rank(b));
      const placed = order.map((p) => ({ p, cx: X(p.x), cy: Y(p.y + jitter(p)) }));
      for (const { p, cx, cy } of placed) {
        // Everyone: wins gold, losses slate. A player picked: their wins filled and losses as rings, in their
        // own color (a player color can be close to gold), and everyone else gray.
        const mine = sel && p.pid === sel;
        if (mine) el("circle", { cx, cy, r: p.won ? 5 : 4.25,
          fill: p.won ? ctx.color(p.pid) : "var(--surface)", "fill-opacity": p.won ? 0.95 : 0.6,
          stroke: p.won ? "var(--surface)" : ctx.color(p.pid), "stroke-width": p.won ? 1 : 1.75 }, dots);
        else el("circle", { cx, cy, r: 4,
          fill: sel ? "var(--axis)" : p.won ? "var(--win)" : "var(--data)",
          "fill-opacity": sel ? 0.5 : p.won ? 0.9 : 0.45 }, dots);
      }
      // Each line spans only the x range of its own dots.
      const line = (f, color, dash, ps) => {
        if (!f) return;
        const xs = ps.map((p) => p.x), a = Math.min(...xs), b = Math.max(...xs);
        const y0 = f.intercept + f.slope * a, y1 = f.intercept + f.slope * b;
        el("line", { x1: X(a), y1: Y(y0), x2: X(b), y2: Y(y1), stroke: "var(--surface)", "stroke-width": 5, "stroke-linecap": "round" }, svg);
        el("line", { x1: X(a), y1: Y(y0), x2: X(b), y2: Y(y1), stroke: color, "stroke-width": 2, "stroke-linecap": "round", ...(dash ? { "stroke-dasharray": "6 4" } : {}) }, svg);
      };
      line(D.fit, "var(--ink)", !!sel, D.points);
      if (sel) line(D.players[sel], ctx.color(sel), false, D.points.filter((p) => p.pid === sel));
      // Hover: the nearest dot within 14px.
      const ring = el("circle", { r: 7, fill: "none", stroke: "var(--ink)", "stroke-width": 1.5, visibility: "hidden" }, svg);
      const gi = Object.fromEntries(ctx.ROOT.views.all.games.map((g) => [g.id, g]));
      const hit = el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "transparent" }, svg);
      const near = (e) => {
        const b = svg.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top;
        let best = null, bd = 14 * 14;
        for (const q of placed) {
          if (sel && q.p.pid !== sel) continue;
          const d = (q.cx - mx) ** 2 + (q.cy - my) ** 2;
          if (d < bd) { bd = d; best = q; }
        }
        return best;
      };
      hit.addEventListener("pointermove", (e) => {
        const q = near(e);
        if (!q) { ring.setAttribute("visibility", "hidden"); ctx.Charts.Tip.hide(); return; }
        ring.setAttribute("cx", q.cx); ring.setAttribute("cy", q.cy); ring.setAttribute("visibility", "visible");
        const g = gi[q.p.id];
        ctx.Charts.Tip.show(`<b>${ctx.esc(nm(q.p.pid))}</b>, ${g ? ctx.esc(ctx.gameLabel(g)) : ctx.esc(q.p.id)}<br>${q.p.won ? "Won" : "Lost"} with ${q.p.y} VP<br>Dice luck ${ctx.fmtSigned(q.p.x, 1)} SD against the table<br>${ctx.num(q.p.ratio, 2)}× expected cards, table average ${ctx.num(q.p.table, 2)}×`, e.clientX, e.clientY);
      });
      hit.addEventListener("pointerleave", () => { ring.setAttribute("visibility", "hidden"); ctx.Charts.Tip.hide(); });
      hit.addEventListener("click", (e) => { const q = near(e); if (q) location.hash = `#/game/${encodeURIComponent(q.p.id)}`; });
      hit.style.cursor = "pointer";
    };
    render();
    if ("ResizeObserver" in window) new ResizeObserver(render).observe(host);
  }

  (window.Hooks.findings = window.Hooks.findings || []).push({
    html(ctx) {
      const D = (ctx.S.insights || {}).luck_vp;
      if (!D || !D.fit || !D.points.length) return null;
      const f = D.fit;
      const pids = Object.keys(D.players).sort((a, b) => D.players[b].n - D.players[a].n);
      const chip = (pid, label, on) => `<button type="button" class="chip${on ? " on" : ""}" data-lv="${pid || ""}" aria-pressed="${on}">${label}</button>`;
      const rows = pids.map((pid) => { const x = D.players[pid]; return [ctx.who(pid), x.n, ctx.num(x.mean_vp, 1), ctx.fmtSigned(x.slope, 1), ctx.num(x.r, 2)]; });
      return `<section class="block">
        <h2>Dice luck and victory points ${ctx.info("luck_vp", "Dice luck and victory points")}</h2>
        <p class="note"><b>How to read:</b> one dot per player per game. Up is the VP they finished with. Left to right is how lucky their dice were compared with the rest of that table, in standard deviations: 0 is the table's average that game, +1 is one SD hotter, −1 one SD colder. Luck here is cards from dice against what their buildings should have produced, and one SD is ${ctx.num(D.sd * 100, 0)}% of expected cards (e.g. ${ctx.num(1 + D.sd, 2)}× expected at a table averaging 1.00×). The black line is the trend over every dot: each SD hotter than the table goes with ${ctx.num(f.slope, 1)} more VP (r = ${ctx.num(f.r, 2)}, ${f.n} dots). Gold dots are wins and blue-gray dots losses. Pick a player to color their games and add their own line: their wins are filled dots and their losses rings; point at a dot for the game, click it to open the game.</p>
        <div class="chips" role="group" aria-label="Highlight a player" id="lv-chips">${chip(null, "Everyone", !picked)}${pids.map((pid) => chip(pid, ctx.esc(ctx.P[pid] ? ctx.P[pid].name : pid), picked === pid)).join("")}</div>
        <div class="panel"><div class="lv-key" id="lv-key" aria-hidden="true"></div>
          <div class="chart" id="lv-chart"></div>
          <p class="note" style="margin:4px 0 0">Vertical: final VP, nudged by up to a fifth of a point so equal scores stay visible.</p>
          ${ctx.tableView([{ label: "Player" }, { label: "Games", num: true }, { label: "Average VP", num: true }, { label: "VP per SD", num: true }, { label: "r", num: true }], rows, "Show as table, by player")}</div>
      </section>`;
    },
    draw(ctx) {
      const D = (ctx.S.insights || {}).luck_vp, host = document.getElementById("lv-chart");
      if (!D || !host) return;
      draw(ctx, host, D);
      const keyLoss = () => {
        const k = document.getElementById("lv-key");
        if (!k) return;
        const c = picked ? ctx.color(picked) : null;
        k.innerHTML = c ? `<span><i style="background:${c}"></i>Won</span><span><i style="border:1.75px solid ${c}"></i>Lost</span><span><i style="background:var(--axis)"></i>Everyone else</span>`
          : `<span><i style="background:var(--win)"></i>Won</span><span><i style="background:var(--data);opacity:.6"></i>Lost</span>`;
      };
      keyLoss();
      const chips = document.getElementById("lv-chips");
      if (chips) chips.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-lv]");
        if (!b) return;
        picked = b.dataset.lv || null;
        chips.querySelectorAll("button").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
        keyLoss();
        draw(ctx, host, D);
      });
    },
  });
})();
