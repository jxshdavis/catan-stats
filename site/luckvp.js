/* Dice luck and victory points (Luck page): one dot per player per decoded game, relative dice luck at the table
   (0 = coldest dice that game, 100 = hottest) against final VP, with the least-squares line. Pick a player to
   color their games and draw their own line. Data: views[view].insights.luck_vp (scripts/insights.py luck_vp). */
(function () {
  "use strict";

  Object.assign(window.METHODS, {
    luck_vp: `<p><b>Dice luck</b> in a game is a player's cards from dice divided by their expected cards: what their settlements and cities would have produced with average rolls, skipping the hex under the robber. <b>Relative dice luck</b> rescales that within each game, across every seat including guests and bots: the coldest dice at the table are 0, the hottest 100, and everyone else sits in proportion. If the whole table ran exactly the same, everyone gets 50.</p>
      <p><b>VP</b> is the player's final score. Games are played to different targets (10 to 14), so a game to 14 can put a loser above a game-to-10 winner.</p>
      <p>The line is the least-squares fit and r the Pearson correlation, over the dots shown. The dots of one game are tied together (one is always 0 and one 100), so these are descriptive, with no interval. Dots are nudged up or down by up to a fifth of a VP so equal scores don't hide each other; the numbers in the tooltips and the table are exact.</p>`,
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
      const X = (x) => m.l + (x / 100) * (W - m.l - m.r);
      const Y = (y) => H - m.b - (y / top) * (H - m.t - m.b);
      const svg = el("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img",
        "aria-label": `Scatter plot of relative dice luck, 0 to 100, against final VP for ${D.points.length} player games` }, host);
      for (let v = 0; v <= top; v += 2) {
        el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: "var(--hair)", "stroke-width": 1 }, svg);
        el("text", { x: m.l - 8, y: Y(v), "text-anchor": "end", "dominant-baseline": "central", "font-size": 12, fill: "var(--muted)" }, svg).textContent = v;
      }
      for (const v of [0, 25, 50, 75, 100]) {
        el("text", { x: X(v), y: H - m.b + 16, "text-anchor": v === 0 ? "start" : v === 100 ? "end" : "middle", "font-size": 12, fill: "var(--muted)" }, svg).textContent = v;
      }
      el("text", { x: m.l, y: H - 6, "font-size": 12, fill: "var(--muted)" }, svg).textContent = "← coldest dice at the table";
      el("text", { x: W - m.r, y: H - 6, "text-anchor": "end", "font-size": 12, fill: "var(--muted)" }, svg).textContent = "hottest →";
      el("text", { x: m.l + 4, y: m.t, "font-size": 12, fill: "var(--muted)", "dominant-baseline": "central" }, svg).textContent = "VP";
      const sel = picked && D.points.some((p) => p.pid === picked) ? picked : null;
      const dots = el("g", {}, svg);
      const order = sel ? D.points.filter((p) => p.pid !== sel).concat(D.points.filter((p) => p.pid === sel)) : D.points;
      const placed = order.map((p) => ({ p, cx: X(p.x), cy: Y(p.y + jitter(p)) }));
      for (const { p, cx, cy } of placed) {
        const mine = sel && p.pid === sel;
        el("circle", { cx, cy, r: mine ? 5 : 4,
          fill: mine ? ctx.color(p.pid) : sel ? "var(--axis)" : "var(--data)",
          "fill-opacity": mine ? 0.95 : sel ? 0.5 : 0.45,
          stroke: mine ? "var(--surface)" : "none", "stroke-width": mine ? 1.5 : 0 }, dots);
      }
      const line = (f, color, dash) => {
        if (!f) return;
        const y0 = f.intercept, y1 = f.intercept + f.slope * 100;
        el("line", { x1: X(0), y1: Y(y0), x2: X(100), y2: Y(y1), stroke: "var(--surface)", "stroke-width": 5, "stroke-linecap": "round" }, svg);
        el("line", { x1: X(0), y1: Y(y0), x2: X(100), y2: Y(y1), stroke: color, "stroke-width": 2, "stroke-linecap": "round", ...(dash ? { "stroke-dasharray": "6 4" } : {}) }, svg);
      };
      line(D.fit, "var(--ink)", !!sel);
      if (sel) line(D.players[sel], ctx.color(sel), false);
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
        ctx.Charts.Tip.show(`<b>${ctx.esc(nm(q.p.pid))}</b>, ${g ? ctx.esc(ctx.gameLabel(g)) : ctx.esc(q.p.id)}<br>${q.p.won ? "Won" : "Lost"} with ${q.p.y} VP<br>Relative dice luck ${Math.round(q.p.x)} of 100 (${ctx.num(q.p.ratio, 2)}× expected cards)`, e.clientX, e.clientY);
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
      const rows = pids.map((pid) => { const x = D.players[pid]; return [ctx.who(pid), x.n, ctx.num(x.mean_vp, 1), ctx.fmtSigned(x.slope * 100, 1), ctx.num(x.r, 2)]; });
      return `<section class="block">
        <h2>Dice luck and victory points ${ctx.info("luck_vp", "Dice luck and victory points")}</h2>
        <p class="note"><b>How to read:</b> one dot per player per game. Left to right is how lucky their dice were compared with the rest of that table: 0 is the coldest dice at the table that game and 100 the hottest, measured as cards from dice against what their buildings should have produced. Up is the VP they finished with. The black line is the trend over every dot: from the coldest dice to the hottest it rises ${ctx.num(f.slope * 100, 1)} VP (r = ${ctx.num(f.r, 2)}, ${f.n} dots). Pick a player to color their games and add their own line; point at a dot for the game, click it to open the game.</p>
        <div class="chips" role="group" aria-label="Highlight a player" id="lv-chips">${chip(null, "Everyone", !picked)}${pids.map((pid) => chip(pid, ctx.esc(ctx.P[pid] ? ctx.P[pid].name : pid), picked === pid)).join("")}</div>
        <div class="panel"><div class="chart" id="lv-chart"></div>
          <p class="note" style="margin:4px 0 0">Vertical: final VP, nudged by up to a fifth of a point so equal scores stay visible.</p>
          ${ctx.tableView([{ label: "Player" }, { label: "Games", num: true }, { label: "Average VP", num: true }, { label: "VP, coldest to hottest", num: true }, { label: "r", num: true }], rows, "Show as table, by player")}</div>
      </section>`;
    },
    draw(ctx) {
      const D = (ctx.S.insights || {}).luck_vp, host = document.getElementById("lv-chart");
      if (!D || !host) return;
      draw(ctx, host, D);
      const chips = document.getElementById("lv-chips");
      if (chips) chips.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-lv]");
        if (!b) return;
        picked = b.dataset.lv || null;
        chips.querySelectorAll("button").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
        draw(ctx, host, D);
      });
    },
  });
})();
