// The tool at /find. A website and an email ask for a run; the page then shows where the request stands and, in the end, its result.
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
const webLink = u => typeof u === "string" && /^https?:\/\//i.test(u);
const host = u => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } };

// One result card. A deep run's card (l.ev) carries several quotes, each with the claim it backs.
function leadHtml(l) {
  if (Array.isArray(l.ev)) {
    return `<article class="lead"><div class="co">${mark(l)}<div><h3>${esc(l.n)}</h3><p class="where">${esc(l.w)}</p></div>${
      l.conf ? `<p class="open">How sure: ${esc(l.conf)}</p>` : ""}</div>${l.head ? `<p class="head">${esc(l.head)}</p>` : ""}${
      l.ev.map(e => `<div class="clip"><span class="claim">${esc(e.claim)}</span><mark>${esc(e.q)}</mark>${
        webLink(e.u) ? `<br><a href="${esc(e.u)}" rel="noopener" target="_blank">Source: ${esc(host(e.u) || "the page")}</a>` : ""}</div>`).join("")
      }<dl>${l.plain ? `<dt>In plain words</dt><dd>${esc(l.plain)}</dd>` : ""}${l.why ? `<dt>Why now</dt><dd>${esc(l.why)}</dd>` : ""}${
      l.who ? `<dt>Who to write to</dt><dd>${esc(l.who)}</dd>` : ""}${l.first ? `<dt>First line</dt><dd class="first">${esc(l.first)}</dd>` : ""}</dl></article>`;
  }
  return `<article class="lead"><div class="co">${mark(l)}<div><h3>${esc(l.n)}</h3><p class="where">${esc(l.w)}</p></div><p class="open">${seen(l)}</p></div><div class="clip">${esc(l.pre || "")}<mark>${esc(l.q)}</mark><br><a href="${esc(l.u)}" rel="noopener" target="_blank">${!l.kind || l.kind === "job" ? "Read their post" : "Read the source"}</a></div>${
       (l.checks || []).length ? `<ul class="checks">${l.checks.map(c => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}<dl><dt>Why now</dt><dd>${esc(l.why)}</dd>${l.pay ? `<dt>They'll pay</dt><dd>${esc(l.pay)} for a person to do it</dd>` : ""}${l.against ? `<dt>The doubt</dt><dd>${esc(l.against)}</dd>` : ""}<dt>Who to write to</dt><dd>${esc(l.who)}</dd>${l.first ? `<dt>First line</dt><dd class="first">${esc(l.first)}</dd>` : ""}</dl></article>`;
}

// A run's state as the page says it: the line to show, where it sits on the strip, whether watching ends.
const DEEP_LINES = {
  queued: "You're in line. Runs go one at a time. The steps show up here once yours starts, so keep this link.",
  not_run: "This request was not run.",
  starting: "Starting",
  ahead: "Another run is ahead of this one. Yours starts when it ends.",
  running: "Searching and reading now. It takes about 5 minutes, then a final check. You can leave and come back to this link.",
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
  return {
    line: DEEP_LINES[slow ? "slow" : p.state] || "",
    stage: bad ? -1 : STAGE[p.state] || 1,
    bad,
    done: bad || p.state === "released",
    pause: p.state === "queued" ? 15000 : slow ? 10000 : 3000,   // how long until the page asks again
  };
}

// The strip above the steps. n is the stage going on now; 4 means all are done, -1 means the run ended without a result.
const STAGES = ["Request received", "In line", "Searching and reading", "Final check"];
function stagesHtml(n) {
  return STAGES.map((label, i) => {
    const c = n < 0 ? (i ? "off" : "done") : i < n ? "done" : i === n ? "now" : "todo";
    return `<li class="${c}"${c === "now" ? ' aria-current="step"' : ""}><span class="dot" aria-hidden="true"></span><span>${label}</span></li>`;
  }).join("");
}

// One step of a run as the console shows it: what was done, and on what.
const VERBS = {Searching: "search", Reading: "read", Submitting: "submit"};
function stepParts(line) {
  const m = String(line ?? "").match(/^([A-Z][a-z]+)(?::\s*|\s+|$)([\s\S]*)$/);
  if (!m || !VERBS[m[1]]) return {verb: "", arg: String(line ?? "")};
  return {verb: VERBS[m[1]], arg: m[2].replace(/^https?:\/\/(www\.)?/i, "")};
}
const stepHtml = line => { const p = stepParts(line); return `<span class="verb">${esc(p.verb)}</span><span class="arg">${esc(p.arg)}</span>`; };

// What the page says when a request is refused.
function requestError(status, data) {
  const e = data && data.error;
  if (status === 400 && e === "domain") return "Type your company's website, like yourcompany.com.";
  if (status === 400) return "That email doesn't look right. Use your work email, like you@yourcompany.com.";
  if (status === 429 && e === "limit") return "That's three requests from you today. Try again tomorrow.";
  if (status === 429) return "The queue is full right now. Try again later.";
  return "Can't reach the server right now. Try again in a minute.";
}

// The visitor's answers as one short note.
const answersNote = list => list.map(a => ({q: String(a.q || "").trim().slice(0, 120), a: String(a.a || "").trim().slice(0, 80)}))
  .filter(a => a.a).map(a => `${a.q} ${a.a}`).join("\n");

if (typeof document === "undefined") { globalThis.__deep = {esc, leadHtml, deepState, stagesHtml, stepParts, stepHtml, requestError, answersNote}; break home; }

const CODES = {k7f2: "clay.com", s3n9: "synthetic.ai"};
const $ = id => document.getElementById(id);
const clean = v => v.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[\/?#].*$/, "");
let token = 0, cur = null;   // token cancels what an older request was doing when a new one starts
let asked = null;            // {email} when the visitor sent a request on this page just now
let deepLink = null;         // {code, dom} when this page was opened through a link with a code

async function api(body) {
  try {
    const r = await fetch("/api/find", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify(body)});
    return {status: r.status, data: await r.json().catch(() => ({}))};
  } catch { return {status: 0, data: {}}; }
}

function reset() {
  token++;
  $("log").hidden = true; $("log").innerHTML = "";
  $("status").hidden = true; $("status").classList.remove("bad"); $("acts").innerHTML = "";
  $("feedbox").hidden = true; $("feed").innerHTML = "";
  $("out").hidden = true; $("msg").hidden = true;
  $("ask").hidden = false; $("done").hidden = true; $("share").hidden = true;
  $("go").disabled = false;
}

function say(text) { $("msg").textContent = text; $("msg").hidden = false; $("go").disabled = false; }

// One line of the log. Returns the row; finish() marks it done.
function step(html, busy = true) {
  const log = $("log"); log.hidden = false;
  const li = document.createElement("li");
  li.className = busy ? "now" : "";
  li.innerHTML = `<span class="tick" aria-hidden="true">${busy ? "…" : "✓"}</span><span>${html}</span>`;
  log.appendChild(li);
  return li;
}
const finish = li => { li.classList.remove("now"); li.querySelector(".tick").textContent = "✓"; };

// Questions written from the visitor's own site. Resolves with the answers given (any may be left blank).
function questions(qs) {
  return new Promise(done => {
    const li = step(`<span class="say">${qs.length === 1 ? "One question" : qs.length === 2 ? "Two questions" : "Three questions"} while you wait</span>`, false);
    const box = document.createElement("div"); box.className = "qs";
    box.innerHTML = qs.map((q, i) => `<fieldset><legend>${esc(q.q)}</legend><div class="chips">${
      q.options.map(o => `<button type="button" class="chip" aria-pressed="false" data-i="${i}">${esc(o)}</button>`).join("")
      }<button type="button" class="chip other" aria-pressed="false" data-i="${i}">Other</button></div><input class="otherin" data-i="${i}" type="text" maxlength="80" placeholder="Your answer" aria-label="Your own answer" hidden></fieldset>`).join("")
      + `<div class="qgo"><button type="button" class="run">Save answers</button><button type="button" class="plain skip">Skip</button></div>`;
    li.lastElementChild.appendChild(box);
    const picked = {};
    box.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
      const i = b.dataset.i, on = b.getAttribute("aria-pressed") !== "true";
      box.querySelectorAll(`.chip[data-i="${i}"]`).forEach(x => x.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", String(on));
      const own = box.querySelector(`.otherin[data-i="${i}"]`);
      own.hidden = !(on && b.classList.contains("other"));
      if (!own.hidden) { own.focus(); picked[i] = own.value.trim(); }
      else if (on) picked[i] = b.textContent; else delete picked[i];
    }));
    box.querySelectorAll(".otherin").forEach(inp => inp.addEventListener("input", () => { picked[inp.dataset.i] = inp.value.trim(); }));
    const end = list => {
      box.remove();
      li.lastElementChild.insertAdjacentHTML("beforeend", list.length
        ? "<br>" + list.map(a => `${esc(a.q)} <b>${esc(a.a)}</b>`).join("<br>") : " (skipped)");
      done(list);
    };
    box.querySelector(".run").addEventListener("click", () => end(Object.keys(picked).filter(i => picked[i]).map(i => ({q: qs[i].q, a: picked[i]}))));
    box.querySelector(".skip").addEventListener("click", () => end([]));
  });
}

function shareLink(path) {
  const el = $("share");
  if (!path) { el.hidden = true; return; }
  const url = location.origin + path;
  el.innerHTML = `Your results have their own page: <a href="${esc(path)}">${esc(url.replace(/^https?:\/\//, ""))}</a> <button class="plain" type="button">Copy link</button>`;
  el.querySelector("button").addEventListener("click", e => navigator.clipboard.writeText(url).then(() => { e.target.textContent = "Copied"; }));
  el.hidden = false;
}

// A result page from the earlier, shorter search: /r/<run id>. Links already sent keep working.
async function sharedPage() {
  const m = location.pathname.match(/^\/r\/([0-9a-f-]{36})$/);
  if (!m) return;
  const {status, data} = await api({action: "saved", run_id: m[1]});
  if (status !== 200) return say("That result page doesn't exist or has expired. Try the tool on your own company.");
  cur = data.domain; $("domain").value = ""; window.__left = data.skipped || [];
  show(data.title || "Companies that need what " + data.domain + " sells", data.leads || [],
    `Found for ${data.domain} on ${data.date}. Each quote is copied word for word from its source. Try it on your own company above.`);
  $("share").hidden = true;
  document.title = "Buyers for " + data.domain + " | Sergey Kudelin";
}

function show(title, leads, sub) {
  $("go").disabled = false;
  $("outTitle").textContent = title;
  $("outSub").textContent = sub;
  $("leads").innerHTML = leads.map(leadHtml).join("");
  const gone = window.__left || [];
  $("left").innerHTML = gone.length ? `<details><summary>Why ${gone.length} others didn't make the list</summary><ul>${gone.map(g => `<li>${esc(g)}</li>`).join("")}</ul></details>` : "";
  $("out").hidden = false;
}

function copyButton(path) {
  if ($("acts").firstChild) return;
  const b = document.createElement("button"); b.type = "button"; b.className = "plain copy"; b.textContent = "Copy the link to this page";
  b.addEventListener("click", () => navigator.clipboard.writeText(location.origin + path).then(() => { b.textContent = "Copied"; }));
  $("acts").appendChild(b);
}
// The run's steps live in a window of fixed height that follows the newest one, unless the visitor has scrolled back.
function feedAdd(line) {
  const feed = $("feed"), follow = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40;
  const li = document.createElement("li"); li.innerHTML = stepHtml(line);
  feed.insertBefore(li, feed.querySelector(".cur"));
  $("feedbox").hidden = false;
  if (follow) feed.scrollTop = feed.scrollHeight;
}
function feedCursor(on) {
  const feed = $("feed"), cur = feed.querySelector(".cur");
  if (on && !cur) { feed.insertAdjacentHTML("beforeend", `<li class="cur"><span class="verb" aria-hidden="true">▍</span><span class="arg">working</span></li>`); $("feedbox").hidden = false; feed.scrollTop = feed.scrollHeight; }
  if (!on && cur) cur.remove();
  const n = feed.querySelectorAll("li:not(.cur)").length;
  $("feedcap").textContent = n === 1 ? "1 step" + (on ? " so far" : "") : `${n} steps` + (on ? " so far" : "");
}
const closeQuestions = () => document.querySelectorAll("#log .qs").forEach(x => x.remove());

// While a request waits in line: read the visitor's site, say what it sells, ask the questions. No search is run here.
async function prepare(dom, email, my) {
  const li = step(`Reading ${esc(dom)}`);
  const {status, data} = await api({action: "start", domain: dom});
  if (my !== token) return;
  if (status !== 200 || !data.sells) { li.remove(); if (!$("log").children.length) $("log").hidden = true; return; }   // the request stands without it
  li.lastElementChild.textContent = `Read ${dom}`; finish(li);
  step(`<span class="say">You sell ${esc(data.sells)}.</span>`, false);
  if (data.read) step(`<span class="say">${esc(data.read)}</span>`, false);
  const qs = data.questions || [];
  if (!qs.length) return;
  const note = answersNote(await questions(qs));
  if (my !== token || !note) return;
  const sent = await api({action: "lead", email, domain: dom, note, kind: "answers"});
  if (my === token && sent.status === 200) step("Saved with your request", false);
}

// Show a run and keep it current. `pressed` is true when the visitor started it on this page just now. Its page: /d/<run id>
async function deepWatch(runId, dom, pressed) {
  reset(); const my = token; cur = dom; if (dom) $("domain").value = dom; $("go").disabled = true;
  if (location.pathname !== "/d/" + runId) history.replaceState(null, "", "/d/" + runId);
  const box = $("status");
  let shown = 0, answered = false, misses = 0, line = "", prepared = false;
  const paint = s => { $("stages").innerHTML = stagesHtml(s.stage); $("state").textContent = line = s.line; box.classList.toggle("bad", s.bad); box.hidden = false; };
  if (pressed) paint(deepState({state: "starting"}));
  for (;;) {
    const {status, data} = await api({action: "deep_progress", run_id: runId});
    if (my !== token) return;
    if (status === 404 && !answered) { reset(); return say("That page doesn't exist. Try the tool on your own company."); }
    let pause = 3000;
    if (status !== 200 && ++misses === 3) { $("state").textContent = DEEP_LINES.offline; box.hidden = false; }
    if (status === 200 && misses) { misses = 0; if (line) $("state").textContent = line; }
    if (status === 200) {   // any other answer: keep what is on the page and ask again
      const s = deepState(data), cold = !answered && !pressed;
      answered = true;
      if (!cur) { cur = data.domain; $("domain").value = data.domain; }
      if (data.state === "released") {
        closeQuestions(); $("acts").innerHTML = ""; feedCursor(false);
        if (cold) { box.hidden = true; $("log").hidden = true; $("log").innerHTML = ""; } else paint(s);
        window.__left = data.skipped || [];
        show(data.title || "Companies that need what " + data.domain + " sells", data.leads || [],
          `Found for ${data.domain} on ${data.date}. Each quote is copied word for word from its source.`);
        shareLink("/d/" + runId);
        document.title = "Buyers for " + data.domain + " | Sergey Kudelin";
        return;
      }
      paint(s);
      for (const l of (data.steps || []).slice(shown)) { feedAdd(l); shown++; }
      if (shown || data.state === "running") feedCursor(data.state === "running");
      if (s.done) { closeQuestions(); $("acts").innerHTML = ""; $("go").disabled = false; return; }
      copyButton("/d/" + runId);
      if (data.state === "queued") $("go").disabled = false;
      if (pressed && asked && !prepared && data.state === "queued") { prepared = true; prepare(cur, asked.email, my); }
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
  asked = null;
  deepWatch(data.run_id, dom, true);
}

async function request(dom, email) {
  reset(); const my = token; cur = dom; $("go").disabled = true;
  const {status, data} = await api({action: "deep_request", domain: dom, email});
  if (my !== token) return;
  if (status !== 200) return say(requestError(status, data));
  asked = {email};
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
