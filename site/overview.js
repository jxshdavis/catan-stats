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

  // First successful Pages deployment, 2026-10-11 at 20:04 UTC (run 38170602933).
  // Game dates are calendar dates. Use UTC arithmetic to keep Sundays fixed across DST.
  const DAY = 86400000, LAUNCH = Date.UTC(2026, 9, 11);
  const dayOf = g => Date.parse(g.date + "T00:00:00Z");
  const dateText = (ms, opts) => new Date(ms).toLocaleDateString("en-US", {timeZone:"UTC", ...opts});
  const fullDate = ms => dateText(ms, {month:"short",day:"numeric",year:"numeric"});
  const countText = n => n + (n===1 ? " game" : " games");

  function frequencyBins(days, first, last, monthly) {
    const start = time => {
      const d = new Date(time);
      return monthly ? Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1) : time-d.getUTCDay()*DAY;
    };
    const bins = new Map();
    for(let t=start(first);t<=last;) {
      const d = new Date(t);
      const next = monthly ? Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1) : t+7*DAY;
      bins.set(t,{start:t,end:next,count:0});
      t=next;
    }
    for(const time of days) bins.get(start(time)).count++;
    return [...bins.values()];
  }

  function drawFrequency(c, state) {
    const section=c.main.querySelector("#sec-frequency");
    const plot=section.querySelector(".chart");
    const buttons=section.querySelectorAll("[data-interval]");
    // Keep the same window under all filters, including weeks without a game.
    const all=c.ROOT.views.all.games.map(dayOf), days=c.S.games.map(dayOf);
    const first=Math.min(...all), last=Math.max(...all);
    const before=days.filter(t=>t<LAUNCH).length, since=days.length-before;
    const rate=(n,span)=>(n*7*DAY/span).toFixed(2);
    const summary=section.querySelector(".frequency-summary");
    summary.innerHTML=first<LAUNCH && last>=LAUNCH
      ? `<span>Before launch <b>${rate(before,LAUNCH-first)}</b> games/week · ${countText(before)}</span>
         <span>Since launch <b>${rate(since,last+DAY-LAUNCH)}</b> games/week · ${countText(since)}</span>`
      : countText(days.length);
    const {svgEl, responsive}=c.Charts;

    function render(interval) {
      const monthly=interval==="month", unit=monthly?"month":"week";
      buttons.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.interval===interval)));
      section.querySelector(".frequency-foot").textContent=
        fullDate(first)+" – "+fullDate(last)+" · "+(monthly?"Calendar months":"Weeks start on Sunday")+" · Includes periods with no games";
      const bins=frequencyBins(days,Math.min(first,LAUNCH),Math.max(last,LAUNCH),monthly);
      const start=bins[0].start, end=bins.at(-1).end;
      const peak=Math.max(1,...bins.map(b=>b.count));
      const step=Math.ceil(peak/5), ceiling=Math.ceil(peak/step)*step;
      responsive(plot, width=>{
        const left=26, right=width-6, top=38, bottom=width<520?192:228;
        const x=t=>left+(t-start)/(end-start)*(right-left);
        const y=n=>bottom-n/ceiling*(bottom-top);
        const svg=svgEl("svg",{viewBox:`0 0 ${width} ${bottom+32}`,role:"group",
          "aria-label":`Games per ${unit} from ${fullDate(first)} to ${fullDate(last)}. Site launched ${fullDate(LAUNCH)}. Use the arrow keys to explore.`},plot);
        const text=(x,y,label,anchor="start",cls="")=>{
          svgEl("text",{x,y,"text-anchor":anchor,class:cls},svg).textContent=label;
        };
        const marker=x(LAUNCH), alignLeft=marker>width/2;
        if(width>=600) text(left,17,"Games per "+unit,"start","lbl");
        for(let n=0;n<=ceiling;n+=step) {
          svgEl("line",{x1:left,x2:right,y1:y(n),y2:y(n),stroke:n?"var(--hair)":"var(--axis)"},svg);
          text(left-9,y(n)+4,n,"end");
        }
        // Position calendar labels on the same continuous scale as the launch line.
        const months=(end-start)/(30.44*DAY);
        const stride=[1,2,3,6,12,24,48].find(s=>(right-left)*s/months>=104)||60;
        const edgeLabel=t=>dateText(t,{month:"short",year:"numeric"});
        text(left,bottom+22,edgeLabel(first));
        let lastLabel=left;
        const d=new Date(first);
        for(let m=d.getUTCMonth()+1;;m++) {
          const t=Date.UTC(d.getUTCFullYear(),m,1);
          if(t>last)break;
          if(m%stride!==0 || x(t)-lastLabel<90 || right-x(t)<90)continue;
          text(x(t),bottom+22,m%12===0?edgeLabel(t):dateText(t,{month:"short"}),"middle");
          lastLabel=x(t);
        }
        if(edgeLabel(first)!==edgeLabel(last))text(right,bottom+22,edgeLabel(last),"end");

        const bars=bins.map(({start:a,end:b,count},i)=>{
          const w=x(b)-x(a), gap=Math.min(monthly?4:2,w*.2);
          const lo=Math.max(a,first), hi=Math.min(b-DAY,last);
          const short={month:"short",day:"numeric"};
          const range=lo>hi?"Outside recorded dates":lo===hi?fullDate(lo):dateText(lo,short)+" – "+fullDate(hi);
          const label=countText(count);
          const g=svgEl("g",{class:"frequency-bin",tabindex:i===bins.length-1?0:-1,role:"img",
            "aria-label":range+", "+label,"data-tip":`<b>${range}</b><br>${label}`},svg);
          svgEl("rect",{x:x(a),y:top,width:w,height:bottom-top,class:"frequency-hit"},g);
          if(count)svgEl("rect",{x:x(a)+gap/2,y:y(count),width:w-gap,height:bottom-y(count),
            rx:Math.min(2,w/5),class:"frequency-bar"},g);
          return g;
        });
        svg.addEventListener("keydown",e=>{
          const i=bars.indexOf(e.target);
          if(i<0 || !["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;
          e.preventDefault();
          const n=e.key==="Home"?0:e.key==="End"?bars.length-1:i+(e.key==="ArrowRight"?1:-1);
          if(bars[n]){bars[i].setAttribute("tabindex",-1);bars[n].setAttribute("tabindex",0);bars[n].focus();}
        });
        svgEl("line",{x1:marker,x2:marker,y1:13,y2:bottom+2,class:"launch-line"},svg);
        svgEl("circle",{cx:marker,cy:13,r:3.6,class:"launch-dot"},svg);
        const label=(Math.max(marker,width-marker)<192?"Launch · ":"Site launched · ")+fullDate(LAUNCH);
        text(marker+(alignLeft?-9:9),17,label,alignLeft?"end":"start","launch-label");
      });
    }
    buttons.forEach(b=>b.onclick=()=>render(b.dataset.interval));
    render(state.frequency || "week");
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
        <div id="start-game"></div>
      </aside>
    </div>
    <div id="next-game" hidden>${tonight}</div>
    <section class="block trend-overview">${trend}</section>
    ${recent}
    <section class="block">${calendar}</section>
    ${stories}
    ${records}
    ${awards}
    ${answers}
    <section id="sec-frequency" class="block frequency" aria-labelledby="frequency-heading">
      <div class="frequency-head">
        <h2 id="frequency-heading">Game frequency</h2>
        <div class="seg" role="group" aria-label="Group games by">
          <button type="button" data-interval="week">Weekly</button>
          <button type="button" data-interval="month">Monthly</button>
        </div>
      </div>
      <p class="frequency-summary"></p>
      <div class="chart"></div>
      <p class="frequency-foot"></p>
    </section>`;
  }

  function snapshot(root) {
    return {
      frequency: root.querySelector("[data-interval][aria-pressed=true]")?.dataset.interval,
      game: Number(root.querySelector("#result-body")?.dataset.index || 0),
      expanded: !!root.querySelector(".standings.expanded"),
      tonight: !!root.querySelector("#next-game:not([hidden])"),
      sort: root.querySelector("table.board th[aria-sort]:not([aria-sort=none])")?.dataset.k,
      direction: root.querySelector("table.board")?.dataset.dir
    };
  }

  function attach(c,headline,scope,state) {
    drawFrequency(c,state);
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
