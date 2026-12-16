/* Standings, latest results and charts on the overview. */
(() => {
  "use strict";
  const { icon } = window.Night;
  function spark(p, color) {
    const h = p.standing_history;
    if (!h?.length) return "–";
    const values = [0, ...h.map(v => v.above_expected)].slice(-17);
    const lo = Math.min(...values), span = Math.max(1, Math.max(...values)-lo);
    const points = values.map((v,i) => `${(2+92*i/(values.length-1)).toFixed(1)},${(26-(v-lo)*22/span).toFixed(1)}`);
    const [x,y] = points.at(-1).split(",");
    return `<svg class="trend-line" viewBox="0 0 98 30" role="img" aria-label="Wins above expected from ${values[0]} to ${values.at(-1)}" style="color:${color}">
      <polygon points="2,29 ${points.join(" ")} 94,29" fill="currentColor" opacity=".08"/>
      <polyline points="${points.join(" ")}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${x}" cy="${y}" r="2.8" fill="currentColor"/></svg>`;
  }

  function result(c,g,headline) {
    const rows = g.players.slice().sort((a,b)=>a.rank-b.rank);
    const max = Math.max(1,...rows.map(p=>p.vp));
    const href = "#/game/"+encodeURIComponent(g.id);
    const meta = [g.type_label?.split(": ").at(-1), g.turns && g.turns+" turns",
                  g.duration_seconds && Math.round(g.duration_seconds/60)+" min"].filter(Boolean);
    return `<div class="result-date">Game ${g.number}<span>·</span>${c.fmtDate(g.date)}</div>
      <h3><a href="${href}">${headline(g)}</a></h3>
      <div class="result-bars" aria-label="Final scores">${rows.map(p=>`<div class="result-row">
        ${c.who(p.player)}
        <div class="result-meter"><i style="background:${c.color(p.player)};width:${p.vp/max*100}%"></i></div>
        <b>${p.vp} <small>VP</small></b></div>`).join("")}</div>
      <div class="result-meta">${c.esc(meta.join(" · "))}</div>
      <a class="open-game" href="${href}">View game ${icon("right",16)}</a>`;
  }

  function render(c, {table,copy,note,recent,trend,calendar,stories,awards,records,answers,tonight}) {
    const browse = c.S.games.length>1;
    return `<div class="dash">
      <section class="standings" aria-label="Leaderboard">
        <div class="section-heading">
          <h2>Leaderboard</h2>
          <div class="table-actions">${copy}<a href="#/players/h2h">Head to head ${icon("right",15)}</a></div>
        </div>
        <div class="board-body">
          <div class="table-wrap">${table}</div>
          <div class="ranking-note"><span>${icon("info",16)}<span>Score is wins <a href="#/about">above expected</a>.</span></span>
            <button type="button" class="show-stats" aria-expanded="false">More stats ${icon("down",15)}</button>
          </div>
          <div class="extra-info" hidden>${note}</div>
        </div>
      </section>
      <aside class="result-col">
        <section class="result">
          <div class="section-heading">
            <h2 id="result-title">Latest game</h2>
            ${browse?`<div class="stepper">
              <button type="button" aria-label="Older game" data-step="1">${icon("prev",17)}</button>
              <button type="button" aria-label="Newer game" data-step="-1" disabled>${icon("next",17)}</button>
            </div>`:""}
          </div>
          <div id="result-body" aria-live="polite"></div>
        </section>
        <button class="tonight-open" type="button" aria-expanded="false" aria-controls="next-game">
          ${icon("players",17)} Tonight’s table ${icon("down",15)}
        </button>
      </aside>
    </div>
    <div id="next-game" hidden>${tonight}</div>
    <section class="block trend-overview">${trend}</section>
    ${recent}
    <section class="block">${calendar}</section>
    ${stories}
    ${records}
    ${awards}
    ${answers}`;
  }

  function snapshot(root) {
    return {
      game: Number(root.querySelector("#result-body")?.dataset.index || 0),
      expanded: !!root.querySelector(".standings.expanded"),
      tonight: !!root.querySelector("#next-game:not([hidden])"),
      sort: root.querySelector("table.board th[aria-sort]:not([aria-sort=none])")?.dataset.k,
      direction: root.querySelector("table.board")?.dataset.dir
    };
  }

  function attach(c,headline,scope,state) {
    const root=c.main, standings=root.querySelector(".standings");
    const one = q => root.querySelector(q);
    const more=one(".show-stats");
    more.onclick=()=>{
      const open=standings.classList.toggle("expanded");
      more.setAttribute("aria-expanded",String(open));
      more.firstChild.nodeValue = open ? "Fewer stats " : "More stats ";
      one(".extra-info").hidden=!open;
      if (!open) {
        const sorted=one('th.extra[aria-sort]:not([aria-sort="none"])');
        if (sorted) one('th[data-k="rank"] button').click();
        one(".table-wrap").scrollLeft=0;
      }
    };
    if (state.expanded) more.click();
    let index=state.game || 0;
    const steps=root.querySelectorAll("[data-step]");
    const update=()=>{
      const el=one("#result-body");
      el.dataset.index=index;
      el.innerHTML=result(c,c.S.games[index],headline);
      one("#result-title").textContent=index===0?"Latest game":"Past game";
      scope(el);
      steps.forEach(b=>{ const n=index+Number(b.dataset.step); b.disabled=n<0||n>=c.S.games.length; });
    };
    steps.forEach(b=>b.onclick=()=>{index+=Number(b.dataset.step);update();});
    update();
    const next=one("#next-game"), trigger=one(".tonight-open");
    if (state.tonight) {
      next.hidden=false;
      trigger.setAttribute("aria-expanded","true");
    }
    trigger.onclick=()=>{
      next.hidden=!next.hidden;
      trigger.setAttribute("aria-expanded",String(!next.hidden));
      if (!next.hidden) next.scrollIntoView({block:"nearest"});
    };
  }
  window.Overview = { spark, render, attach, snapshot };
})();
