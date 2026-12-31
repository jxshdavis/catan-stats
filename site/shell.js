/* Shared navigation. History is a standalone document, so its links target index.html. */
(() => {
  "use strict";
  const paths = {
    home: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
    players: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1a6.5 5 0 0 1 13 0v1M16 5a3.3 3.3 0 0 1 0 6.4M18 14.5Q22 16 21.5 20"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.05M16 8h.05M12 12h.05M8 16h.05M16 16h.05" stroke-width="2.7"/>',
    chart: '<path d="M3 3v18h18M7 15l5-6 4 3 5-7"/>',
    bars: '<path d="M4 20v-7M12 20V4M20 20V9" stroke-width="3"/>',
    history: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h6M12 7v5l3 2"/>',
    moon: '<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
    search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    prev: '<path d="m15 6-6 6 6 6"/>',
    next: '<path d="m9 6 6 6-6 6"/>',
    right: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1"/>',
    filter: '<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
    highlight: '<circle cx="10" cy="8" r="4"/><path d="M3 21v-1a7 6 0 0 1 12-4m4-6v6m-3-3h6"/>',
    trophy: '<path d="M6 4h12v3c0 5-2.5 8-6 8s-6-3-6-8zM6 6H2c0 4 1.8 6 5.4 6M18 6h4c0 4-1.8 6-5.4 6M12 15v4m-4 2h8m-6-1 2-2 2 2"/>',
    medal: '<path d="m5 3 4 7M10 3l2 4 2-4h5l-4 7M5 3h5"/><circle cx="12" cy="15" r="6"/><path d="m12 13 1 2h1l-1 1v1l-1-.5-1 .5v-1l-1-1h1z"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M10 9v11"/>',
    cards: '<rect x="9" y="3" width="12" height="17" rx="2"/><path d="M6 6 3 7l2 14h9M15 8v6m-3-3h6"/>',
    book: '<path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/>',
    robber: '<circle cx="12" cy="6" r="3"/><path d="M10 9c-6 3-2 7-5 11h14c-3-4 1-8-5-11"/>',
    trade: '<path d="M3 8h17l-4-4M21 16H4l4 4"/>',
    star: '<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
    crown: '<path fill="#e7ab39" stroke="#c88b1e" stroke-width="1.2" d="M2 6l5.8 4L12 3l4.2 7L22 6l-2 11H4zM5 20h14"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>'
  };
  const icon = (name, size=18) => `<svg class="cn-icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
  const root = document.getElementById("topbar");
  const historyPage = root.hasAttribute("data-history");
  const dest = historyPage ? "index.html" : "";
  const items = [
    ["", "Overview","home","leaderboard"],["players","Players","players"],["games","Games","dice"],
    ["history.html","History","history"]
  ];
  const topics = [
    ["questions","All questions","book"], ["openings","Openings","compass"],["luck","Dice & luck","dice"],
    ["robber","Robber","robber"],["trading","Trading","trade"],["winning","Winning","trophy"],
    ["devcards","Dev cards","cards"],["wrapped.html","Wrapped","star"],["about","How it works","info"]
  ];
  const link = ([key,title,ico,id]) =>
    `<a href="${key.endsWith(".html") ? key : dest+"#/"+key}" data-nav="${id || key}"${historyPage && key==="history.html"?' aria-current="page"':""}>${icon(ico,20)}${title}</a>`;
  root.innerHTML = `
    <div class="cn-bar wrap">
      <a class="cn-brand" href="${dest}#/"><img src="mark.svg" width="36" height="40" alt=""><span id="site-title">Faralon Stats</span></a>
      <nav class="cn-nav" aria-label="Main">
        ${items.slice(0,3).map(link).join("")}
        <button type="button" id="insights-btn" aria-controls="topics-pop" aria-expanded="false">${icon("bars",20)}Insights${icon("down",15)}</button>
        ${link(items[3])}
      </nav>
      <div class="cn-menu" id="topics-pop" hidden>
        <div class="cn-menu-head">Insights<button type="button" aria-label="Close insights">${icon("close")}</button></div>
        <nav aria-label="Insights">${topics.map(link).join("")}</nav>
      </div>
      <div class="cn-tools">
        ${historyPage ? "" : `<button id="search-btn" type="button" aria-label="Search players, questions and games" aria-haspopup="dialog">${icon("search",18)}<span>Search</span><kbd>/</kbd></button>`}
        <button class="theme-btn" id="theme-btn" type="button" aria-label="Switch color theme">${icon("moon",20)}${icon("sun",20)}</button>
      </div>
    </div>`;
  const trigger = document.getElementById("insights-btn");
  const popup = document.getElementById("topics-pop");
  const close = (focus=false) => {
    popup.hidden = true;
    trigger.setAttribute("aria-expanded","false");
    if (focus) trigger.focus({preventScroll:true});
  };
  trigger.addEventListener("click", () => {
    if (!popup.hidden) return close();
    popup.hidden = false;
    trigger.setAttribute("aria-expanded","true");
    popup.querySelector("a").focus({preventScroll:true});
  });
  popup.querySelector("button").onclick = () => close(true);
  document.addEventListener("click", e => {
    if (!popup.hidden && !trigger.contains(e.target) && (!popup.contains(e.target) || e.target.closest("a"))) close();
  });
  document.addEventListener("focusin", e => {
    if (!popup.hidden && !popup.contains(e.target) && !trigger.contains(e.target)) close();
  });
  document.addEventListener("keydown", e => {
    if (!popup.hidden && e.key==="Escape") close(true);
  });
  window.addEventListener("hashchange", () => close());
  window.Night = {
    icon,
    active() {
      trigger.classList.toggle("current", !!popup.querySelector("[aria-current]"));
    }
  };
})();
