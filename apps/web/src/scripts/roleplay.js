// Practising a Wegwijs conversation as a role play, on the reader's own device (nothing is recorded or sent).
// The reader picks a role: the other speakers' lines are shown and spoken with a Dutch voice (when the browser has one),
// and for each of the reader's own lines only the meaning is shown, so they say the Dutch aloud first and then reveal
// it. "Together" is for two (or three) people on one phone: every line is someone's turn, passed on line by line.
// The lines are read from the conversation on the page (.ww-dialogue .ww-line); interface text comes in data-vars.
(() => {
  const vars = JSON.parse(document.currentScript.dataset.vars);
  const box = document.querySelector("[data-roleplay]");
  if (!box) return;
  const lines = [...document.querySelectorAll(".ww-dialogue .ww-line")].map((li) => ({
    who: Number(li.dataset.who),
    name: li.querySelector(".ww-who")?.textContent || "",
    nl: (li.querySelector(".ww-nl")?.textContent || "").trim(),
    meaning: li.querySelector(".meaning"),
  }));
  if (!lines.length) return;
  box.hidden = false;
  const stage = box.querySelector(".rp-stage");
  const roleBtns = [...box.querySelectorAll("[data-rp-role]")];
  const synth = window.speechSynthesis;
  const voice = () => synth?.getVoices().find((v) => v.lang.toLowerCase().replace("_", "-").startsWith("nl"));
  const say = (text) => {
    const v = voice();
    if (!v || !window.SpeechSynthesisUtterance) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v;
    u.lang = v.lang;
    u.rate = 0.85;
    synth.speak(u);
  };
  const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const button = (text, cls, fn) => {
    const b = el("button", cls, text);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  };

  let role = null, step = 0, shown = false;
  const mine = (l) => role === "all" || l.who === role;

  const stop = () => {
    synth?.cancel();
    role = null;
    stage.hidden = true;
    stage.replaceChildren();
    roleBtns.forEach((b) => b.setAttribute("aria-pressed", "false"));
  };
  const finish = () => {
    const actions = el("p", "rp-actions");
    stage.replaceChildren(el("p", "rp-done", vars.done), actions);
    actions.append(button(vars.again, "btn btn-red", () => start(role)), button(vars.stop, "btn btn-outline", stop));
    actions.firstChild.focus();
  };
  const render = () => {
    const l = lines[step];
    if (!l) return finish();
    const turn = mine(l);
    const line = el("div", "rp-line");
    line.dataset.who = String(l.who);
    line.append(el("p", "rp-step", fmt(vars.step, { n: step + 1, m: lines.length })));
    line.append(el("p", "ww-who", turn ? (role === "all" ? fmt(vars.turnOf, { name: l.name }) : vars.yourTurn) : l.name));
    const nl = el("p", "rp-nl", turn && !shown ? "…" : l.nl);
    nl.lang = "nl";
    nl.dir = "ltr";
    if (turn && !shown) nl.classList.add("rp-hidden");
    line.append(nl);
    if (l.meaning) line.append(l.meaning.cloneNode(true));
    if (turn && !shown) line.append(el("p", "rp-say", vars.sayIt));
    const actions = el("p", "rp-actions");
    if (turn && !shown) {
      actions.append(button(vars.reveal, "btn btn-red", () => { shown = true; render(); say(l.nl); }));
    } else {
      actions.append(button(step + 1 < lines.length ? vars.next : vars.finish, "btn btn-red", () => { step++; shown = false; render(); const n = lines[step]; if (n && !mine(n)) say(n.nl); }));
      if (voice()) actions.append(button(vars.listen, "btn btn-outline", () => say(l.nl)));
    }
    actions.append(button(vars.stop, "btn btn-outline", stop));
    stage.replaceChildren(line, actions);
    actions.firstChild.focus({ preventScroll: true });
  };
  const start = (r) => {
    role = r;
    step = 0;
    shown = false;
    stage.hidden = false;
    roleBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rpRole === String(r))));
    render();
    stage.scrollIntoView({ block: "nearest" });
    if (!mine(lines[0])) say(lines[0].nl);
  };
  roleBtns.forEach((b) => b.addEventListener("click", () => start(b.dataset.rpRole === "all" ? "all" : Number(b.dataset.rpRole))));
  addEventListener("pagehide", () => synth?.cancel());
})();
