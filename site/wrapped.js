// Catan Wrapped 2025 (wrapped-2025.html; later years are their own page, wrapped.html): each player's year at the table and the table's finale, as phone-sized cards.
// Story shows one card at a time (tap the sides, or use the arrow keys); All cards lays a reel out at once.
// The cards' markup, styles and view logic come from wrapped-cards.js, which wrapped-2025/port_to_site.py
// generates from the Wrapped canvas. This file only draws them and moves between them.
//
// Links: #jd (JD's reel), #jd/7 (its 7th card), #jd/all (every card), #table (the finale). With no hash the
// page opens on the player highlighted on the main site, or the finale.
(function () {
  "use strict";
  const YEARS = window.CATAN_WRAPPED || {};
  const C = window.WRAPPED_CARDS;
  const page = document.getElementById("wr-page");
  const status = document.getElementById("wr-status");
  const year = YEARS["2025"] ? "2025" : "";
  if (!year || !C) {
    page.innerHTML = '<p class="wr-empty">No Wrapped yet. It comes out in December.</p>';
    return;
  }
  const D = YEARS[year];
  document.getElementById("wr-year").textContent = year;
  const css = document.createElement("style");
  css.textContent = C.css;
  document.head.appendChild(css);

  // ---- Drawing: the canvas markup uses {{path}} holes, <sc-if value> and <sc-for list as>, nothing else.
  const fragment = (html) => { const t = document.createElement("template"); t.innerHTML = html; return t.content; };
  const TPL = { reel: fragment(C.reel), finale: fragment(C.finale) };
  const get = (scope, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), scope);
  const fill = (s, scope) => s.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, p) => { const v = get(scope, p); return v == null ? "" : String(v); });
  const value = (s, scope) => { const m = /^\{\{\s*([\w.]+)\s*\}\}$/.exec((s || "").trim()); return m ? get(scope, m[1]) : s; };

  function draw(from, scope, into) {
    for (const n of from.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) {
        // Like the canvas, drop the line breaks between tags; keep every other bit of text.
        if (!(n.data.includes("\n") && !n.data.trim())) into.appendChild(document.createTextNode(fill(n.data, scope)));
        continue;
      }
      if (n.nodeType !== Node.ELEMENT_NODE) continue;
      const tag = n.localName;
      if (tag === "sc-if") {
        if (value(n.getAttribute("value"), scope)) draw(n, scope, into);
        continue;
      }
      if (tag === "sc-for") {
        const as = n.getAttribute("as");
        for (const item of value(n.getAttribute("list"), scope) || []) draw(n, Object.assign({}, scope, { [as]: item }), into);
        continue;
      }
      const el = document.createElementNS(n.namespaceURI, tag);
      for (const a of n.attributes) el.setAttribute(a.name, fill(a.value, scope));
      draw(n, scope, el);
      into.appendChild(el);
    }
  }

  // ---- Which reel, card and view.
  // The regulars in the data's order, then anyone else (cameos), as the canvas lists them.
  const order = (D.order || []).concat(Object.keys(D.players).filter((k) => !(D.order || []).includes(k)));
  const ids = {};
  order.forEach((id) => { ids[D.players[id].name.toLowerCase()] = id; });
  function fallback() {
    let hl = "";
    try { hl = localStorage.getItem("hl") || ""; } catch (e) { /* storage blocked */ }
    return D.players[hl] ? D.players[hl].name.toLowerCase() : "table";
  }
  function parse() {
    const [w, c] = decodeURIComponent(location.hash.replace(/^#\/?/, "")).toLowerCase().split("/");
    return { who: w === "table" || ids[w] ? w : fallback(), all: c === "all", i: Math.max(0, (parseInt(c, 10) || 1) - 1) };
  }

  // The canvas's own view logic, run as the canvas runs it: phone mode shows one card, strip mode all of them.
  function model(who, i, all) {
    const mode = all ? "strip" : "phone";
    if (who === "table") {
      const L = new C.Finale({ mode });
      L.state = { data: D, i };
      const g = L.renderVals().g;
      return { tpl: TPL.finale, scope: { g }, n: g.segs.length, label: "The table" };
    }
    const id = ids[who];
    const L = new C.Reel({ player: D.players[id].name, mode });
    L.state = { data: D, who: id, i };
    const v = L.renderVals().v;
    return { tpl: TPL.reel, scope: { v }, n: v.segs.length, label: D.players[id].name };
  }

  // On a phone the chip row is swapped for one select (wrapped.css), so the header stays one row. It is built once
  // and kept, so it keeps focus when choosing a player redraws the page.
  const pick = document.getElementById("wr-pick");
  const sel = document.createElement("label");
  sel.className = "wr-sel";
  sel.innerHTML = '<i aria-hidden="true"></i><span aria-hidden="true"></span><select aria-label="Whose Wrapped"></select>';
  const select = sel.querySelector("select");
  const selName = sel.querySelector("span");
  select.addEventListener("change", () => { location.hash = "#" + select.value + (at && at.all ? "/all" : ""); });
  pick.appendChild(sel);

  function chips(cur, all) {
    for (const old of pick.querySelectorAll(".wr-chip")) old.remove();
    const list = order.map((id) => ({ key: D.players[id].name.toLowerCase(), name: D.players[id].name, c: D.players[id].pc }))
      .concat([{ key: "table", name: "The table", c: "#e3b23c" }]);
    if (select.options.length !== list.length) {
      select.textContent = "";
      for (const p of list) select.add(new Option(p.name, p.key));
    }
    select.value = cur;
    const now = list.find((p) => p.key === cur) || list[0];
    sel.style.setProperty("--c", now.c);
    selName.textContent = now.name;
    for (const p of list) {
      const a = document.createElement("a");
      a.className = "wr-chip";
      a.href = "#" + p.key + (all ? "/all" : "");
      a.style.setProperty("--c", p.c);
      a.innerHTML = '<i aria-hidden="true"></i>';
      a.append(p.name);
      if (p.key === cur) a.setAttribute("aria-current", "page");
      pick.appendChild(a);
    }
    const view = document.getElementById("wr-view");
    view.textContent = "";
    for (const [isAll, name] of [[false, "Story"], [true, 'All<span class="wr-long"> cards</span>']]) {
      const a = document.createElement("a");
      a.className = "wr-chip wr-chip-view";
      a.href = "#" + cur + (isAll ? "/all" : "");
      a.innerHTML = name;
      if (isAll === all) a.setAttribute("aria-current", "page");
      view.appendChild(a);
    }
  }

  // ---- Story: one card, scaled to fit the screen, with tap zones and a progress bar.
  let at = null;  // {who, all, i, n} on screen
  let shell = "";  // the reel and view the story shell was built for
  const el = {};

  function buildStory() {
    page.innerHTML =
      '<div class="wr-story">' +
      '<div class="wr-progress" aria-hidden="true"></div>' +
      '<div class="wr-stage" role="group" aria-roledescription="card">' +
      '<div class="wr-fit wr-cards"></div>' +
      '<button class="wr-tap wr-prev" type="button" aria-label="Previous card"></button>' +
      '<button class="wr-tap wr-next" type="button" aria-label="Next card"></button>' +
      "</div>" +
      '<p class="wr-hint">Tap the right side for the next card, the left to go back. Arrow keys work too.</p>' +
      "</div>";
    for (const k of ["progress", "stage", "fit", "prev", "next"]) el[k] = page.querySelector(".wr-" + k);
    el.prev.addEventListener("click", () => go(-1));
    el.next.addEventListener("click", () => go(1));
  }

  function render() {
    const s = parse();
    const m = model(s.who, s.i, s.all);
    const i = Math.min(s.i, m.n - 1);
    at = { who: s.who, all: s.all, i, n: m.n };
    chips(s.who, s.all);
    document.title = `${m.label} · Catan Wrapped ${year}`;
    if (s.all) {
      shell = "";
      const cards = document.createDocumentFragment();
      draw(m.tpl, m.scope, cards);
      const grid = document.createElement("div");
      grid.className = "wr-grid";
      for (const card of [...cards.children]) {
        const cell = document.createElement("div");
        cell.className = "wr-cell wr-cards";
        cell.appendChild(card);
        grid.appendChild(cell);
      }
      page.textContent = "";
      page.appendChild(grid);
      status.textContent = `${m.label}: all ${m.n} cards`;
    } else {
      if (shell !== s.who) { buildStory(); shell = s.who; }
      el.fit.textContent = "";  // a fresh card, so its charts animate in again
      draw(m.tpl, m.scope, el.fit);
      el.progress.innerHTML = Array.from({ length: m.n }, (_, j) => `<i${j <= i ? ' class="on"' : ""}></i>`).join("");
      el.stage.setAttribute("aria-label", `${m.label}, card ${i + 1} of ${m.n}`);
      el.prev.disabled = i === 0;
      el.next.disabled = i === m.n - 1;
      status.textContent = `${m.label}, card ${i + 1} of ${m.n}`;
    }
    fit();
  }

  function go(d) {
    if (!at || at.all) return;
    const i = Math.max(0, Math.min(at.n - 1, at.i + d));
    if (i === at.i) return;
    history.replaceState(null, "", `#${at.who}/${i + 1}`);  // one history entry per reel, not per card
    render();
  }

  // Scale cards to the screen: story fits one card in the window; All cards only shrinks them on a phone.
  // On a phone (the 560px layout in wrapped.css) the story reserves only what is really around the card, measured:
  // the progress bar and the bottom padding. The side gutter is 8px a side there, 12px elsewhere.
  const phone = matchMedia("(max-width: 560px)");
  function fit() {
    if (!at) return;
    const top = document.querySelector(".wr-top").offsetHeight;
    const gutter = phone.matches ? 16 : 24;
    let around = 70;
    if (phone.matches && !at.all) {
      const story = page.querySelector(".wr-story");
      around = story.offsetHeight - el.stage.offsetHeight + 4;  // + a little air under the card
    }
    const s = at.all ? Math.min(1, (innerWidth - gutter) / 360)
      : Math.max(0.45, Math.min(1.25, (innerWidth - gutter) / 360, (innerHeight - top - around) / 640));
    document.documentElement.style.setProperty("--s", s.toFixed(3));
  }

  addEventListener("resize", fit);
  addEventListener("hashchange", render);
  addEventListener("keydown", (e) => {
    if (!at || at.all || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    if (k === "ArrowRight" || (k === " " && e.target === document.body)) go(1);
    else if (k === "ArrowLeft") go(-1);
    else if (k === "Home") go(-at.n);
    else if (k === "End") go(at.n);
    else return;
    e.preventDefault();
  });
  render();
})();
