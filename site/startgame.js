/* Start a game: a big push button that opens TwoSheep to make a new game, then sends its link to the group chat.
   The site has no server, so it can't create the game or text anyone itself. Pushing the button opens
   old.twosheep.io in a new tab. When you come back with the game's link, the phone's share sheet opens with
   the message ready (pick the group chat and send). Without a share sheet the message is copied instead. */
(function () {
  const TWOSHEEP = "https://old.twosheep.io/";
  const LINK = /https?:\/\/(?:[a-z]+\.)?twosheep\.io\/\S+/i;

  const message = (link, champ) =>
    [`Catan Night is on.`, champ ? `${champ} won the last one and is taking all challengers.` : "", `Join here: ${link}`]
      .filter(Boolean).join(" ");

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
  }

  function mount(el, { champ } = {}) {
    if (!el) return;
    el.innerHTML = `
      <button type="button" class="start-btn" aria-describedby="start-sub">
        <span class="start-face"><span class="start-label">Start a game</span>
        <span class="start-sub" id="start-sub">Opens TwoSheep, then texts the chat</span></span>
      </button>
      <form class="start-panel" hidden>
        <label for="start-link">Paste the new game's link</label>
        <div class="start-row">
          <input id="start-link" type="url" inputmode="url" autocomplete="off" placeholder="https://old.twosheep.io/…">
          <button type="button" class="start-paste">Paste</button>
        </div>
        <div class="start-row">
          <button type="submit" class="start-send">Send to group chat</button>
          <button type="button" class="start-cancel">Cancel</button>
        </div>
        <p class="start-msg" aria-live="polite"></p>
      </form>`;
    const btn = el.querySelector(".start-btn"), panel = el.querySelector(".start-panel");
    const input = el.querySelector("#start-link"), msg = el.querySelector(".start-msg");
    const say = (t) => { msg.textContent = t; };

    // iOS Safari only shows :active on elements that have a touch listener.
    btn.addEventListener("touchstart", () => {}, { passive: true });

    btn.addEventListener("click", () => {
      window.open(TWOSHEEP, "_blank", "noopener");
      panel.hidden = false;
      say("Make the game on TwoSheep, copy its link, then come back here.");
    });

    // Coming back to this tab: put the cursor in the link box, ready to paste.
    document.addEventListener("visibilitychange", async () => {
      if (!el.isConnected || document.hidden || panel.hidden || input.value) return;
      input.focus();
    });

    el.querySelector(".start-paste").addEventListener("click", async () => {
      try {
        const t = await navigator.clipboard.readText();
        const m = t && t.match(LINK);
        if (m) { input.value = m[0]; say(""); } else say("The clipboard doesn't have a TwoSheep link in it.");
      } catch (e) {
        say("This browser won't let the page read the clipboard. Long-press the box and paste.");
      }
    });

    el.querySelector(".start-cancel").addEventListener("click", () => { panel.hidden = true; input.value = ""; say(""); });

    panel.addEventListener("submit", async (e) => {
      e.preventDefault();
      const m = input.value.match(LINK);
      if (!m) { say("That doesn't look like a TwoSheep link."); input.focus(); return; }
      const text = message(m[0], champ);
      if (navigator.share) {
        try { await navigator.share({ text }); say("Sent. See you at the table."); return; }
        catch (err) { if (err && err.name === "AbortError") { say(""); return; } }
      }
      say(await copy(text) ? "Copied. Paste it in the group chat." : text);
    });
  }

  window.StartGame = { mount };
})();
