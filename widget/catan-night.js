// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-green; icon-glyph: trophy;

/*
 * Faralon Stats widget, for Scriptable (free on the App Store).
 *
 * Shows the Faralon Stats leaderboard and the latest game, on the home screen (small, medium, large) or the lock
 * screen. To highlight your own row: long-press the widget, Edit Widget, and type your initials (say JD) in
 * Parameter. Tapping the widget opens the site; in the medium and large sizes, tapping the latest game opens
 * its page.
 *
 * It reads data/widget.json from the site, which every build writes (scripts/widget.py in the catan-stats
 * repo), so new games show up once the site has deployed and iOS refreshes the widget. iOS decides when that
 * is, usually within the hour. With no connection it shows the last data it loaded.
 */

const SITE = "https://jxshdavis.github.io/catan-stats/";
const DATA_URL = SITE + "data/widget.json";
const SCHEMA = 1; // the newest widget.json this script understands (widget.SCHEMA in scripts/widget.py)
const CACHE_FILE = "catan-night-widget.json";
const REFRESH_MINUTES = 60;

const TAGS = { comeback: "Comeback", close: "Close game", blowout: "Blowout", late: "Pulled away late", solid: "Solid win" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ---- Data ------------------------------------------------------------------------------------------------

async function load() {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.documentsDirectory(), CACHE_FILE);
  try {
    const req = new Request(DATA_URL);
    req.timeoutInterval = 20;
    const doc = await req.loadJSON();
    if (!doc || typeof doc.schema !== "number" || !Array.isArray(doc.leaderboard)) throw new Error("not widget data");
    fm.writeString(path, JSON.stringify(doc));
    return { doc, offline: false };
  } catch (err) {
    if (fm.fileExists(path)) return { doc: JSON.parse(fm.readString(path)), offline: true };
    throw err;
  }
}

// The player named in the widget's Parameter field, by initials or player id, any case.
function findMe(doc) {
  const want = String(args.widgetParameter || "").trim().toLowerCase();
  if (!want) return { me: null, missing: null };
  const me = doc.leaderboard.find((p) => String(p.id).toLowerCase() === want || String(p.name).toLowerCase() === want);
  return { me: me || null, missing: me ? null : args.widgetParameter.trim() };
}

// ---- Formatting (the same as the site) -------------------------------------------------------------------

const signed = (x, d = 1) => {
  const a = Math.abs(x).toFixed(d);
  return (+a === 0 ? "" : x > 0 ? "+" : "−") + a;
};
// A game's date (YYYY-MM-DD, a calendar date, so no time zone).
const shortDate = (iso) => {
  const [, m, d] = String(iso || "").slice(0, 10).split("-").map(Number);
  return m && d ? `${MONTHS[m - 1]} ${d}` : "";
};
// A moment, such as when the site was built, on the phone's own calendar.
const localDate = (stamp) => {
  const t = new Date(stamp);
  return isNaN(t) ? "" : `${MONTHS[t.getMonth()]} ${t.getDate()}`;
};
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const winnerName = (g) => (g.finish[0] || {}).name || g.winner;
const headline = (g) => g.headline || `${winnerName(g)} won game ${g.number}`;
const score = (g) => `${g.finish[0] ? g.finish[0].vp : "?"} to ${g.finish[1] ? g.finish[1].vp : "?"}`;

// The site's light and dark colors, from widget.json (read from site/styles.css by the build).
function palette(doc) {
  const t = doc.theme || {}, L = t.light || {}, D = t.dark || {};
  const pair = (light, dark) => Color.dynamic(new Color(light), new Color(dark));
  const theme = (key, light, dark) => pair(L[key] || light, D[key] || dark);
  return {
    page: theme("page", "#faf9f6", "#141413"),
    ink: theme("ink", "#161514", "#edebe5"),
    ink2: theme("ink-2", "#4b4945", "#b9b5ac"),
    muted: theme("muted", "#7a776f", "#8d897f"),
    hair: theme("hair", "#e6e3dc", "#2a2926"),
    good: theme("good", "#006300", "#0ca30c"),
    accent: theme("tc-orange", "#c86b4f", "#c67838"),
    player: (p) => {
      const [light, dark] = p.color || [];
      return pair(light || "#7a776f", dark || light || "#8d897f");
    },
  };
}

// ---- Pieces ----------------------------------------------------------------------------------------------

function text(stack, str, font, color, opts = {}) {
  const t = stack.addText(String(str));
  t.font = font;
  if (color) t.textColor = color;
  if (opts.lines) t.lineLimit = opts.lines;
  if (opts.shrink) t.minimumScaleFactor = opts.shrink;
  if (opts.center) t.centerAlignText();
  return t;
}

const serif = (size) => new Font("Georgia-Bold", size);
const caption = (stack, str, c) => text(stack, str.toUpperCase(), Font.semiboldSystemFont(10), c.muted, { lines: 1, shrink: 0.8 });

function flame(stack, c, size) {
  const sym = SFSymbol.named("flame.fill");
  if (!sym) return;
  const img = stack.addImage(sym.image);
  img.imageSize = new Size(size, size);
  img.tintColor = c.accent;
}

// Places moved since the last game, as on the site's leaderboard.
function moveMark(stack, p, c, size) {
  if (p.move === null || p.move === undefined) text(stack, "new", Font.mediumSystemFont(size), c.muted);
  else if (p.move > 0) text(stack, `▲${p.move}`, Font.mediumSystemFont(size), c.good);
  else if (p.move < 0) text(stack, `▼${-p.move}`, Font.mediumSystemFont(size), c.muted);
}

function row(parent, p, c, me, opts) {
  const r = parent.addStack();
  r.layoutHorizontally();
  r.centerAlignContent();
  r.spacing = 5;
  r.setPadding(1, 4, 1, 4);
  if (me && p.id === me.id) {
    r.backgroundColor = c.hair;
    r.cornerRadius = 4;
  }
  text(r, String(p.rank), Font.mediumMonospacedSystemFont(opts.size), c.muted);
  const dot = r.addStack();
  dot.size = new Size(7, 7);
  dot.cornerRadius = 3.5;
  dot.backgroundColor = c.player(p);
  text(r, p.name, Font.semiboldSystemFont(opts.size), c.ink, { lines: 1, shrink: 0.7 });
  if (p.on_fire) flame(r, c, opts.size - 2);
  if (opts.move) moveMark(r, p, c, opts.size - 3);
  r.addSpacer();
  if (opts.record) text(r, `${p.wins} of ${p.games}`, Font.regularMonospacedSystemFont(opts.size - 3), c.muted);
  text(r, signed(p.above), Font.mediumMonospacedSystemFont(opts.size), p.above > 0 ? c.good : c.ink2);
}

// The top n, with your own row in place of the last one when you aren't among them.
function pick(board, me, n) {
  const top = board.slice(0, n);
  if (!me || top.some((p) => p.id === me.id)) return top;
  return [...board.slice(0, n - 1), me];
}

function latestBlock(parent, g, c, size) {
  const b = parent.addStack();
  b.layoutVertically();
  b.spacing = 2;
  b.url = SITE + "#/game/" + encodeURIComponent(g.id);
  caption(b, `Game ${g.number} · ${shortDate(g.date)}`, c);
  if (g.tag) text(b, TAGS[g.tag] || g.tag, Font.semiboldSystemFont(11), c.accent);
  text(b, headline(g), serif(size), c.ink, { lines: size >= 17 ? 2 : 3, shrink: 0.8 });
  text(b, g.finish.map((r) => `${r.name} ${r.vp}`).join(" · "), Font.regularSystemFont(11), c.ink2, { lines: 1, shrink: 0.7 });
  return b;
}

function rule(parent, c) {
  const r = parent.addStack();
  r.size = new Size(0, 1);
  r.backgroundColor = c.hair;
  r.addSpacer();
}

// ---- Sizes -----------------------------------------------------------------------------------------------

function small(w, doc, c, me, note) {
  const g = doc.latest;
  caption(w, [doc.title, note].filter(Boolean).join(" · "), c);
  w.addSpacer(4);
  if (g) {
    if (g.tag) text(w, TAGS[g.tag] || g.tag, Font.semiboldSystemFont(11), c.accent);
    text(w, `${winnerName(g)} won game ${g.number}`, serif(16), c.ink, { lines: 2, shrink: 0.8 });
    text(w, `${shortDate(g.date)} · ${score(g)}`, Font.regularSystemFont(11), c.ink2, { lines: 1 });
  }
  w.addSpacer();
  const list = w.addStack();
  list.layoutVertically();
  list.spacing = 2;
  const rows = me && me.rank !== 1 ? [doc.leaderboard[0], me] : doc.leaderboard.slice(0, 2);
  rows.forEach((p) => row(list, p, c, me, { size: 12 }));
}

function medium(w, doc, c, me, note) {
  const h = w.addStack();
  h.layoutHorizontally();
  h.spacing = 14;
  const left = h.addStack();
  left.layoutVertically();
  left.size = new Size(140, 0);
  if (doc.latest) latestBlock(left, doc.latest, c, 15);
  left.addSpacer();
  const right = h.addStack();
  right.layoutVertically();
  right.spacing = 1;
  caption(right, ["Leaderboard", note].filter(Boolean).join(" · "), c);
  right.addSpacer(3);
  pick(doc.leaderboard, me, 5).forEach((p) => row(right, p, c, me, { size: 12 }));
  right.addSpacer();
}

function large(w, doc, c, me, note, updated) {
  const head = w.addStack();
  head.layoutHorizontally();
  head.centerAlignContent();
  caption(head, doc.title, c);
  head.addSpacer();
  caption(head, plural(doc.games, "game"), c);
  w.addSpacer(8);
  if (doc.latest) latestBlock(w, doc.latest, c, 18);
  w.addSpacer(10);
  rule(w, c);
  w.addSpacer(8);
  const list = w.addStack();
  list.layoutVertically();
  list.spacing = 3;
  doc.leaderboard.slice(0, 8).forEach((p) => row(list, p, c, me, { size: 13, move: true, record: true }));
  w.addSpacer();
  text(w, [`Updated ${updated}`, note].filter(Boolean).join(" · "), Font.regularSystemFont(9), c.muted, { lines: 1 });
}

// Lock screen: iOS draws these in its own tint, so they set no colors.
function accessory(w, family, doc, me) {
  const lead = doc.leaderboard[0], g = doc.latest;
  const mine = (p) => `#${p.rank} ${p.name} ${signed(p.above)}`;
  if (family === "accessoryInline") {
    const parts = me ? [mine(me)] : [];
    if (lead && (!me || me.id !== lead.id)) parts.push(`${lead.name} leads`);
    else if (g) parts.push(`${winnerName(g)} won game ${g.number}`);
    w.addText(parts.join(" · ") || doc.title);
    return;
  }
  if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const p = me || lead;
    w.addSpacer();
    text(w, `#${p.rank}`, Font.boldRoundedSystemFont(20), null, { center: true, lines: 1, shrink: 0.6 });
    text(w, p.name, Font.semiboldSystemFont(11), null, { center: true, lines: 1, shrink: 0.6 });
    w.addSpacer();
    return;
  }
  // accessoryRectangular
  text(w, doc.title, Font.semiboldSystemFont(13), null, { lines: 1 });
  text(w, mine(lead), Font.mediumSystemFont(13), null, { lines: 1, shrink: 0.8 });
  if (me && me.id !== lead.id) text(w, mine(me), Font.mediumSystemFont(13), null, { lines: 1, shrink: 0.8 });
  else if (g) text(w, `${winnerName(g)} won game ${g.number}`, Font.regularSystemFont(13), null, { lines: 1, shrink: 0.8 });
}

// ---- Main ------------------------------------------------------------------------------------------------

// A widget with just a line of text; `short` is for the lock screen, where there's little room.
function message(str, short) {
  const w = new ListWidget();
  w.url = SITE;
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  const family = config.widgetFamily || "medium";
  if (family === "accessoryInline") {
    w.addText(short);
    return w;
  }
  const lock = family.startsWith("accessory");
  text(w, lock ? short : str, Font.mediumSystemFont(lock ? 12 : 13), null, { shrink: 0.7 });
  return w;
}

function render(doc, offline) {
  const family = config.widgetFamily || "medium";
  const w = new ListWidget();
  w.url = SITE;
  w.refreshAfterDate = new Date(Date.now() + REFRESH_MINUTES * 60 * 1000);
  if (!doc.leaderboard.length) return message(`${doc.title}: no games yet`, "No games yet");
  const { me, missing } = findMe(doc);
  if (family.startsWith("accessory")) {
    accessory(w, family, doc, me);
    return w;
  }
  const c = palette(doc);
  w.backgroundColor = c.page;
  const updated = localDate(doc.generated_at);
  const note = offline ? `offline, as of ${updated}` : missing ? `no player “${missing}”` : "";
  const draw = { small, medium, large, extraLarge: large }[family] || medium;
  draw(w, doc, c, me, note, updated);
  return w;
}

async function main() {
  let w;
  try {
    const { doc, offline } = await load();
    w = doc.schema > SCHEMA
      ? message("This widget needs a newer script. Ask for the latest Faralon Stats widget.", "Widget needs update")
      : render(doc, offline);
  } catch (err) {
    console.error(err);
    w = message("Couldn't load Faralon Stats. The widget will try again soon.", "Faralon Stats offline");
  }
  if (config.runsInWidget) Script.setWidget(w);
  else await w.presentMedium(); // a preview when the script is run in the app
  Script.complete();
}

await main();
