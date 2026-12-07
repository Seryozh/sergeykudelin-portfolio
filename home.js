// The tool on the homepage. A website and an email ask for a run; the page then shows where the request stands and, in the end, its result.
home: {
// ----- pure helpers (no page needed; tests/deep-page.test.mjs loads them) -----
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initial = name => esc((name || "?").trim().charAt(0).toUpperCase());
const KIND = {news: "News", discussion: "Discussion", company: "Their site", page: "Their site", web: "Web page", reviews: "Review", code: "Code thread", tenders: "Tender", filings: "Filing"};
function seen(l) {
  if (!l.kind || l.kind === "job") return l.posted ? "Job post, " + esc(l.posted) + ", still open" : "Job post, still open";
  return esc(KIND[l.kind] || "Source") + (l.posted ? ", " + esc(l.posted) : "");
}
const mark = l => l.logo ? `<img src="${esc(l.logo)}" alt="" width="40" height="40">` : `<span class="mono" aria-hidden="true">${initial(l.n)}</span>`;
// A logo comes from the server as a small image packed into the address itself. Anything else is not shown.
const logoOk = u => typeof u === "string" && /^data:image\/(png|jpeg|gif|webp|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+\/]+=*$/.test(u);
const plainDomain = d => typeof d === "string" && /^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(d);
const webLink = u => typeof u === "string" && /^https?:\/\//i.test(u);
const host = u => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } };

// One result card. A deep run's card (l.ev): who the company is, why it needs the product, the quotes that prove it, who to write to.
function leadHtml(l) {
  if (Array.isArray(l.ev)) {
    const site = plainDomain(l.d) ? `<a href="https://${esc(l.d)}" rel="noopener" target="_blank">${esc(l.w || l.d)}</a>` : esc(l.w);
    const quotes = l.ev.map(e => `<div class="ev"><p class="claim">${esc(e.claim)}</p><blockquote>“${esc(e.q)}”</blockquote>${
      webLink(e.u) ? `<a href="${esc(e.u)}" rel="noopener" target="_blank">${esc(host(e.u) || "the page")}</a>` : ""}</div>`);
    const proof = quotes.slice(0, 2).join("") + (quotes.length > 2 ? `<details class="more"><summary>${quotes.length - 2} more</summary>${quotes.slice(2).join("")}</details>` : "");
    const next = (l.who ? `<div><dt>Contact</dt><dd>${esc(l.who)}</dd></div>` : "") + (l.first ? `<div class="line"><dt>Opening line</dt><dd>${esc(l.first)}</dd></div>` : "");
    return `<article class="lead deep"><div class="who">${mark(l)}<h3>${esc(l.n)}</h3><p class="where">${site}</p>${
      l.conf ? `<p class="conf">Confidence: ${esc(l.conf)}</p>` : ""}</div><div class="what">${
      l.head ? `<p class="head">${esc(l.head)}</p>` : ""}${l.plain ? `<p class="plain">${esc(l.plain)}</p>` : ""}${
      proof ? `<div class="proof"><h4>Proof</h4>${proof}</div>` : ""}${next ? `<dl class="next">${next}</dl>` : ""}</div></article>`;
  }
  return `<article class="lead"><div class="co">${mark(l)}<div><h3>${esc(l.n)}</h3><p class="where">${esc(l.w)}</p></div><p class="open">${seen(l)}</p></div><div class="clip">${esc(l.pre || "")}<mark>${esc(l.q)}</mark><br><a href="${esc(l.u)}" rel="noopener" target="_blank">${!l.kind || l.kind === "job" ? "Read their post" : "Read the source"}</a></div>${
       (l.checks || []).length ? `<ul class="checks">${l.checks.map(c => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}<dl><dt>Why now</dt><dd>${esc(l.why)}</dd>${l.pay ? `<dt>They'll pay</dt><dd>${esc(l.pay)} for a person to do it</dd>` : ""}${l.against ? `<dt>The doubt</dt><dd>${esc(l.against)}</dd>` : ""}<dt>Who to write to</dt><dd>${esc(l.who)}</dd>${l.first ? `<dt>First line</dt><dd class="first">${esc(l.first)}</dd>` : ""}</dl></article>`;
}

// A run's state as the page says it: the line to show, where it sits on the strip, whether watching ends.
const DEEP_LINES = {
  queued: "In line. The result will be at this link.",
  not_run: "This request was not run.",
  starting: "Starting",
  ahead: "Another run is ahead of yours.",
  running: "Takes about 5 minutes. The result stays at this link.",
  asking: "With no answer in 10 minutes, the search goes on without it.",
  checking: "Final check before the result is shown.",
  slow: "The final check is taking longer than usual. The result will be at this link.",
  stopped: "This run was stopped.",
  released: "Done",
  offline: "Can't reach the server right now. Still trying.",
  fallback: "This run did not finish.",
};
const STAGE = {queued: 1, starting: 1, ahead: 1, running: 2, checking: 3, released: 4};
const ENDED_BADLY = ["not_run", "stopped", "fallback"];
function deepState(p) {
  const slow = p.state === "checking" && p.slow_check === true, bad = ENDED_BADLY.includes(p.state);
  const asking = p.state === "running" && Array.isArray(p.questions) && p.questions.length > 0;
  return {
    line: DEEP_LINES[slow ? "slow" : asking ? "asking" : p.state] || "",
    stage: bad ? -1 : STAGE[p.state] || 1,
    bad,
    done: bad || p.state === "released",
    pause: p.state === "queued" ? 15000 : slow ? 10000 : 3000,   // how long until the page asks again
  };
}

// The strip above the steps. n is the stage going on now; 4 means all are done, -1 means the run ended without a result.
const STAGES = ["Received", "In line", "Searching", "Final check"];
function stagesHtml(n) {
  return STAGES.map((label, i) => {
    const c = n < 0 ? (i ? "off" : "done") : i < n ? "done" : i === n ? "now" : "todo";
    return `<li class="${c}"${c === "now" ? ' aria-current="step"' : ""}>${label}</li>`;
  }).join("");
}

// One step of a run as the page shows it: what was done, and on what.
const VERBS = {Searching: "Search", Reading: "Read", Submitting: "Submit"};
function stepParts(line) {
  const m = String(line ?? "").match(/^([A-Z][a-z]+)(?::\s*|\s+|$)([\s\S]*)$/);
  if (!m || !VERBS[m[1]]) return {verb: "", arg: String(line ?? "")};
  return {verb: VERBS[m[1]], arg: m[2].replace(/^https?:\/\/(www\.)?/i, "")};
}
const stepHtml = line => { const p = stepParts(line); return `<span class="verb">${esc(p.verb)}</span><span class="arg">${esc(p.arg)}</span>`; };

// The two counters beside the steps. A reading step names one page and says how many more came with it.
function workDone(steps) {
  let searches = 0, read = 0, submitted = false;
  for (const line of steps) {
    const p = stepParts(line);
    if (p.verb === "Search") searches++;
    if (p.verb === "Read") read += 1 + Number((p.arg.match(/ and (\d+) more$/) || [0, 0])[1]);
    if (p.verb === "Submit") submitted = true;
  }
  return {searches, read, submitted};
}
function countsText(steps) {
  const {searches, read} = workDone(steps);
  return [searches && `${searches} ${searches === 1 ? "search" : "searches"}`, read && `${read} ${read === 1 ? "page" : "pages"} read`].filter(Boolean);
}

// How full the bar is, 0 to 100. The stage sets where it stands and each search or page read moves it a little further;
// it slows down as the work piles up, since nobody knows how many steps a run takes. Only a result that is out fills it.
function barPercent(stage, steps) {
  if (stage < 0) return 0;
  if (stage >= 4) return 100;
  if (stage === 3) return 94;
  if (stage < 2) return stage === 1 ? 8 : 4;
  const w = workDone(steps);
  if (w.submitted) return 90;
  return Math.round((12 + 76 * (1 - Math.exp(-(w.searches + w.read) / 14))) * 10) / 10;
}

const resultTitle = (n, domain) => `${n === 0 ? "No companies" : n === 1 ? "1 company" : n + " companies"} for ${domain}`;

// What the page says when a request is refused.
function requestError(status, data) {
  const e = data && data.error;
  if (status === 400 && e === "domain") return "Type your company's website, like yourcompany.com.";
  if (status === 400) return "That email doesn't look right. Use your work email, like you@yourcompany.com.";
  if (status === 429 && e === "limit") return "That's two requests from you today. Try again tomorrow.";
  if (status === 429) return "The queue is full right now. Try again later.";
  return "Can't reach the server right now. Try again in a minute.";
}

// The run's questions as a form: the choices as buttons, and a field for the visitor's own words.
function questionsHtml(qs) {
  return qs.map((q, i) => {
    const opts = q.options || [];
    const chips = opts.length ? `<div class="chips">${
      opts.map(o => `<button type="button" class="chip" aria-pressed="false" data-i="${i}">${esc(o)}</button>`).join("")
      }<button type="button" class="chip other" aria-pressed="false" data-i="${i}">Other</button></div>` : "";
    return `<fieldset><legend>${esc(q.q)}</legend>${chips}<input class="otherin" data-i="${i}" type="text" maxlength="200" placeholder="Your answer" aria-label="Your own answer"${opts.length ? " hidden" : ""}></fieldset>`;
  }).join("") + `<div class="qgo"><button type="button" class="run">Send answers</button><button type="button" class="plain skip">Skip</button></div><p class="qerr" hidden></p>`;
}

// What is sent back: the number of each answered question and the text. n is how many questions there were.
const answersPayload = (picked, n) => Object.keys(picked).map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < n).sort((a, b) => a - b)
  .map(i => ({i, a: String(picked[i] ?? "").trim().slice(0, 200)})).filter(x => x.a);

if (typeof document === "undefined") { globalThis.__deep = {esc, leadHtml, deepState, stagesHtml, stepParts, stepHtml, countsText, barPercent, resultTitle, logoOk, requestError, questionsHtml, answersPayload}; break home; }

const CODES = {k7f2: "clay.com", s3n9: "synthetic.ai"};
const $ = id => document.getElementById(id);
const clean = v => v.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[\/?#].*$/, "");
const HOME_TITLE = $("titleText").textContent;
let token = 0, cur = null;   // token cancels what an older request was doing when a new one starts
let deepLink = null;         // {code, dom} when this page was opened through a link with a code

async function api(body) {
  try {
    const r = await fetch("/api/find", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify(body)});
    return {status: r.status, data: await r.json().catch(() => ({}))};
  } catch { return {status: 0, data: {}}; }
}

// The page is one of three things: the form ("start"), a run, or a result. The heading names what is on screen.
function view(name, title) {
  document.body.dataset.view = name;
  $("q").hidden = name !== "start";
  $("titleText").textContent = title;
}
function titleLogo(src) {
  const img = $("titleLogo"), ok = logoOk(src);
  if (ok) img.src = src; else img.removeAttribute("src");
  img.hidden = !ok;
}

function reset() {
  token++;
  view("start", HOME_TITLE); titleLogo("");
  $("status").hidden = true; $("status").classList.remove("bad"); $("acts").innerHTML = "";
  $("run").hidden = true; $("feed").innerHTML = ""; $("counts").innerHTML = "";
  $("bar").hidden = false; barSet(0);
  qClear();
  $("out").hidden = true; $("msg").hidden = true;
  $("ask").hidden = false; $("done").hidden = true; $("share").innerHTML = "";
  $("go").disabled = false;
}

function say(text) { $("msg").textContent = text; $("msg").hidden = false; $("go").disabled = false; }

// The run's questions sit under the status line. Send and Skip each post once; the box then turns into a short note.
function qClear() { const box = $("qs"); box.hidden = true; box.innerHTML = ""; delete box.dataset.open; }
function qNote(text, list = []) {
  const box = $("qs"); delete box.dataset.open; box.hidden = false;
  box.innerHTML = `<p class="qnote">${esc(text)}${list.map(a => `<br>${esc(a.q)} <b>${esc(a.a)}</b>`).join("")}</p>`;
}
function askBox(qs, runId, my) {
  const box = $("qs"); box.innerHTML = questionsHtml(qs); box.dataset.open = "1"; box.hidden = false;
  const picked = {};
  box.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
    const i = b.dataset.i, on = b.getAttribute("aria-pressed") !== "true";
    box.querySelectorAll(`.chip[data-i="${i}"]`).forEach(x => x.setAttribute("aria-pressed", "false"));
    b.setAttribute("aria-pressed", String(on));
    const own = box.querySelector(`.otherin[data-i="${i}"]`);
    own.hidden = !(on && b.classList.contains("other"));
    if (!own.hidden) { own.focus(); picked[i] = own.value; }
    else if (on) picked[i] = b.textContent; else delete picked[i];
  }));
  box.querySelectorAll(".otherin").forEach(inp => inp.addEventListener("input", () => { picked[inp.dataset.i] = inp.value; }));
  const lock = off => box.querySelectorAll("button, input").forEach(x => { x.disabled = off; });
  const send = async list => {
    lock(true);
    const {status} = await api({action: "deep_answer", run_id: runId, answers: list});
    if (my !== token || !box.dataset.open) return;
    if (status === 200) return qNote(list.length ? "Answers sent." : "Skipped. The search goes on.", list.map(a => ({q: qs[a.i].q, a: a.a})));
    if (status === 409) return qNote("The search already went on without answers.");
    lock(false);
    const err = box.querySelector(".qerr"); err.textContent = "Couldn't send that. Try again."; err.hidden = false;
  };
  box.querySelector(".run").addEventListener("click", () => send(answersPayload(picked, qs.length)));
  box.querySelector(".skip").addEventListener("click", () => send([]));
}

// One button that copies this page's address. It is added once to the place given.
function copyLink(el, path) {
  if (el.firstChild) return;
  const b = document.createElement("button"); b.type = "button"; b.className = "plain copy"; b.textContent = "Copy link";
  b.addEventListener("click", () => navigator.clipboard.writeText(location.origin + path).then(() => { b.textContent = "Copied"; }));
  el.appendChild(b);
}

// A result page from the earlier, shorter search: /r/<run id>. Links already sent keep working.
async function sharedPage() {
  const m = location.pathname.match(/^\/r\/([0-9a-f-]{36})$/);
  if (!m) return;
  const {status, data} = await api({action: "saved", run_id: m[1]});
  if (status !== 200) return say("That result page doesn't exist or has expired.");
  cur = data.domain; $("domain").value = ""; window.__left = data.skipped || [];
  show(data.domain, data.leads || [], data.date);
}

function show(domain, leads, date) {
  const title = resultTitle(leads.length, domain);
  view("result", title);
  $("status").hidden = true;
  $("outSub").textContent = date ? `Found on ${date}.` : "";
  $("leads").innerHTML = leads.map(leadHtml).join("");
  const gone = window.__left || [];
  $("left").innerHTML = gone.length ? `<details><summary>${gone.length} left out</summary><ul>${gone.map(g => `<li>${esc(g)}</li>`).join("")}</ul></details>` : "";
  if (!$("email").value) $("email").value = $("mail").value.trim();
  $("out").hidden = false;
  document.title = title + " | Sergey Kudelin";
}

// The bar under the stages. It only moves forward.
function barSet(pct) {
  $("barFill").style.width = pct + "%";
  $("bar").setAttribute("aria-valuenow", String(Math.round(pct)));
}
// The counters. A number that changed gets a short pop.
function countsShow(texts) {
  const box = $("counts");
  while (box.children.length > texts.length) box.lastChild.remove();
  texts.forEach((t, i) => {
    const p = box.children[i] || box.appendChild(document.createElement("p"));
    if (p.textContent === t) return;
    p.textContent = t; p.classList.remove("pop"); void p.offsetWidth; p.classList.add("pop");
  });
}

// The run's steps, newest on top, in a window of fixed height.
function feedAdd(line) {
  const li = document.createElement("li"); li.innerHTML = stepHtml(line);
  $("feed").prepend(li); $("feed").scrollTop = 0;
  $("run").hidden = false;
}
const closeQuestions = () => { if ($("qs").dataset.open) qClear(); };

// Show a run and keep it current. `pressed` is true when the visitor started it on this page just now. Its page: /d/<run id>
async function deepWatch(runId, dom, pressed) {
  reset(); const my = token; cur = dom; if (dom) $("domain").value = dom; $("go").disabled = true;
  view("run", dom || "");
  if (location.pathname !== "/d/" + runId) history.replaceState(null, "", "/d/" + runId);
  const box = $("status"), steps = [];
  let answered = false, misses = 0, line = "", asked = false, wantLogo = true, full = 0, live = false;
  const paint = s => {
    $("stages").innerHTML = stagesHtml(s.stage); $("state").textContent = line = s.line; box.classList.toggle("bad", s.bad); box.hidden = false;
    $("bar").hidden = s.bad;
    full = Math.max(full, barPercent(s.stage, steps)); barSet(full);
  };
  if (pressed) paint(deepState({state: "starting"}));
  for (;;) {
    const {status, data} = await api(wantLogo ? {action: "deep_progress", run_id: runId, logo: true} : {action: "deep_progress", run_id: runId});
    if (my !== token) return;
    if (status === 404 && !answered) { reset(); return say("That page doesn't exist."); }
    let pause = 3000;
    if (status !== 200 && ++misses === 3) { $("state").textContent = DEEP_LINES.offline; box.hidden = false; }
    if (status === 200 && misses) { misses = 0; if (line) $("state").textContent = line; }
    if (status === 200) {   // any other answer: keep what is on the page and ask again
      const s = deepState(data);
      answered = true;
      if (wantLogo) { wantLogo = false; titleLogo(data.logo); }
      if (!cur) { cur = data.domain; $("domain").value = data.domain; $("titleText").textContent = data.domain; }
      if (data.state === "released") {
        closeQuestions();
        if (live) {   // the visitor watched it run: let the bar reach the end before the result takes its place
          paint(s); $("acts").innerHTML = "";
          await new Promise(r => setTimeout(r, 1100));
          if (my !== token) return;
        }
        window.__left = data.skipped || [];
        show(data.domain, data.leads || [], data.date);
        copyLink($("share"), "/d/" + runId);
        return;
      }
      for (const l of (data.steps || []).slice(steps.length)) { feedAdd(l); steps.push(l); }
      paint(s); live = !s.done;
      countsShow(countsText(steps));
      const qs = data.state === "running" ? data.questions || [] : [];
      if (s.done) { closeQuestions(); $("acts").innerHTML = `<a href="/">New search</a>`; return; }
      copyLink($("acts"), "/d/" + runId);
      if (qs.length && !asked) { asked = true; askBox(qs, runId, my); }
      if (!qs.length && $("qs").dataset.open) qNote("The search went on without answers.");
      pause = s.pause;
    }
    await new Promise(r => setTimeout(r, pause));
    if (my !== token) return;
  }
}

// A link with a code needs no email.
async function deep() {
  const {code, dom} = deepLink;
  reset(); const my = token; cur = dom; $("domain").value = dom; $("go").disabled = true;
  const {status, data} = await api({action: "deep_start", code});
  if (my !== token) return;
  if (status !== 200) return say("Can't start this one right now. Try again in a minute.");
  deepWatch(data.run_id, dom, true);
}

async function request(dom, email) {
  reset(); const my = token; cur = dom; $("go").disabled = true;
  const {status, data} = await api({action: "deep_request", domain: dom, email});
  if (my !== token) return;
  if (status !== 200) return say(requestError(status, data));
  deepWatch(data.run_id, data.domain, true);
}

function deepPage() {
  const m = location.pathname.match(/^\/d\/([0-9a-f-]{36})$/);
  if (m) deepWatch(m[1], "", false);
}

function go(dom) {
  if (!dom) return say("Type your company's website, like yourcompany.com.");
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(dom)) return say(`"${dom}" doesn't look like a website. Try something like yourcompany.com.`);
  if (deepLink && dom === deepLink.dom) return deep();
  const email = $("mail").value.trim();
  if (!email) { say("Add your work email, like you@yourcompany.com."); $("mail").focus(); return; }
  request(dom, email);
}

// The email field is not needed when the website in the field is the one a coded link was made for.
const needMail = () => { $("mailField").hidden = !!(deepLink && clean($("domain").value) === deepLink.dom); };

async function prefill() {
  const q = new URLSearchParams(location.search).get("r") || location.hash.slice(1);
  if (CODES[q]) { reset(); $("domain").value = CODES[q]; $("domain").focus(); return; }
  if (!/^[a-z0-9]{6,40}$/i.test(q || "")) return;
  const {status, data} = await api({action: "deep_peek", code: q});
  if (status !== 200 || !data.domain) return;
  deepLink = {code: q.toLowerCase(), dom: data.domain};
  if (data.run_id) { deepWatch(data.run_id, data.domain, false); needMail(); return; }
  reset(); $("domain").value = data.domain; needMail(); $("go").focus();
}
prefill(); addEventListener("hashchange", prefill); sharedPage(); deepPage();

$("domain").addEventListener("input", needMail);
$("q").addEventListener("submit", e => { e.preventDefault(); go(clean($("domain").value)); });

$("askForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target, btn = form.querySelector("button"), email = $("email").value.trim();
  btn.disabled = true;
  const {status} = await api({action: "lead", email, domain: cur || "", note: $("extra").value.trim(), kind: "next20"});
  btn.disabled = false;
  if (status === 200) { $("ask").hidden = true; $("doneText").textContent = `I'll send them to ${email} within a day.`; $("done").hidden = false; return; }
  const p = form.querySelector(".err") || form.appendChild(Object.assign(document.createElement("p"), {className: "err"}));
  p.textContent = status === 400 ? "That email doesn't look right." : "Couldn't save that. Email me at kudelin.dev@gmail.com instead.";
});
}
