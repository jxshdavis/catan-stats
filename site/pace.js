/* How long games take (Games page, list view): game length and seconds per turn overall, by table size and by
   player, plus the longest and quickest games. Data: views[view].pace (scripts/pace.py). TwoSheep records only
   when a game started and when it ended, so every number here is for the whole table. */
(function () {
  "use strict";

  Object.assign(window.METHODS, {
    pace: `<p><b>Length</b> runs from TwoSheep's start time to the moment the finished game was saved. <b>Seconds a turn</b> is the length over the number of turns (rolls), for the whole table, setup included.</p>
      <p>TwoSheep doesn't record when each move was made, so there is no time per player. The player rows describe the games each player sat in, not their own turns. <b>Pace</b> is the median, over a player's games, of the game's seconds a turn against the median for games with the same number of seats in this view, since bigger tables take longer a turn.</p>`,
  });

  const mins = (x) => `${Math.round(x)} min`;
  const paceText = (x) => {
    const d = Math.round((x - 1) * 100);
    return d === 0 ? "usual" : `${Math.abs(d)}% ${d > 0 ? "slower" : "quicker"}`;
  };

  (window.Hooks["games-list"] = window.Hooks["games-list"] || []).push({
    html(ctx) {
      const v = ctx.S.pace;
      if (!v || !v.games) return "";
      const gi = Object.fromEntries(ctx.ROOT.views.all.games.map((g) => [g.id, g]));
      const gameLink = (r) => {
        const g = gi[r.id];
        return `<a href="#/game/${encodeURIComponent(r.id)}">${g ? ctx.esc(ctx.gameLabel(g)) : ctx.esc(r.id)}</a>`;
      };
      const list = (rows) => rows.map((r) => `<tr><td>${gameLink(r)}<div class="sub">${r.seats} seats, ${r.turns} turns</div></td>
        <td class="num">${ctx.fmtLength(r.minutes * 60)}</td><td class="num">${Math.round(r.seconds_per_turn)} s</td></tr>`).join("");
      const ps = Object.entries(v.players).sort((a, b) => b[1].games - a[1].games);
      return `<section class="block">
        <h2>How long games take ${ctx.info("pace", "How long games take")}</h2>
        <p class="note">From when each game started on TwoSheep to when it ended. TwoSheep keeps no time for each move, so these are whole-table numbers: nobody's own turns can be timed.</p>
        <div class="tiles">
          <div class="tile"><div class="v">${mins(v.median_minutes)}</div><div class="k">Typical game</div><div class="s">median of ${v.games} ${v.games === 1 ? "game" : "games"}</div></div>
          <div class="tile"><div class="v">${Math.round(v.median_seconds_per_turn)} s</div><div class="k">Typical turn</div><div class="s">median seconds a turn, whole table</div></div>
          <div class="tile"><div class="v">${ctx.num(v.hours, 0)} h</div><div class="k">Played in all</div><div class="s">across these games</div></div>
        </div>
        <h3>By table size</h3>
        <div class="panel table-wrap"><table>
          <thead><tr><th>Seats</th><th class="num">Games</th><th class="num">Typical game</th><th class="num">Seconds a turn</th></tr></thead>
          <tbody>${v.by_seats.map((r) => `<tr><td>${r.seats}</td><td class="num">${r.games}</td><td class="num">${mins(r.median_minutes)}</td><td class="num">${Math.round(r.median_seconds_per_turn)}</td></tr>`).join("")}</tbody>
        </table></div>
        <div class="two-col">
          <div><h3>Longest games</h3><div class="panel table-wrap"><table><tbody>${list(v.longest)}</tbody></table></div></div>
          <div><h3>Quickest games</h3><div class="panel table-wrap"><table><tbody>${list(v.quickest)}</tbody></table></div></div>
        </div>
        <h3>The games each player sat in</h3>
        <p class="note">Pace compares each game's seconds a turn with the usual for its table size: it describes the whole table in that player's games, not the player.</p>
        <div class="panel table-wrap"><table>
          <thead><tr><th>Player</th><th class="num">Games</th><th class="num">Typical game</th><th class="num">Seconds a turn</th><th class="num">Pace</th><th class="num">Hours</th></tr></thead>
          <tbody>${ps.map(([pid, r]) => `<tr><td>${ctx.who(pid)}</td><td class="num">${r.games}</td><td class="num">${mins(r.median_minutes)}</td><td class="num">${Math.round(r.median_seconds_per_turn)}</td><td class="num">${paceText(r.pace)}</td><td class="num">${ctx.num(r.hours, 0)}</td></tr>`).join("")}</tbody>
        </table></div>
      </section>`;
    },
  });
})();
