// Homepage tool. The two examples replay saved results (no cost). Any other website runs live through /api/find.
{
const DATA = window.EXAMPLES || {};
const CODES = {k7f2: "clay.com", s3n9: "synthetic.ai"};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
const clean = v => v.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[\/?#].*$/, "");
let token = 0, cur = null;   // token cancels an older run when a new one starts

async function api(body) {
  try {
    const r = await fetch("/api/find", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify(body)});
    return {status: r.status, data: await r.json().catch(() => ({}))};
  } catch { return {status: 0, data: {}}; }
}

function reset() {
  token++;
  $("log").hidden = true; $("log").innerHTML = "";
  $("out").hidden = true; $("msg").hidden = true;
  $("ask").hidden = false; $("done").hidden = true; $("limit").hidden = true; $("share").hidden = true;
  $("go").disabled = false;
}

function say(text) { $("msg").textContent = text; $("msg").hidden = false; $("go").disabled = false; }

// One line of the run log. Returns a function that marks it done.
function step(html, busy = true) {
  const log = $("log"); log.hidden = false;
  const li = document.createElement("li");
  li.className = busy ? "now" : "";
  li.innerHTML = `<span class="tick" aria-hidden="true">${busy ? "…" : "✓"}</span><span>${html}</span>`;
  log.appendChild(li);
  return li;
}
const finish = li => { li.classList.remove("now"); li.querySelector(".tick").textContent = "✓"; };

function sellsLine(sells, onEdit) {
  const li = step(`<span class="say">You sell ${esc(sells)}.</span><button class="plain edit" type="button">Not quite? Edit</button>`, false);
  li.querySelector(".edit").addEventListener("click", () => {
    if (li.querySelector(".fix")) return;
    const f = document.createElement("form"); f.className = "fix";
    f.innerHTML = `<input type="text" aria-label="What you sell" maxlength="200"><button type="submit">Search again</button>`;
    const input = f.querySelector("input"); input.value = sells;
    li.lastElementChild.appendChild(f); input.focus();
    f.addEventListener("submit", e => { e.preventDefault(); onEdit(input.value.trim() || sells); });
  });
}

// Questions built from the visitor's own site. Resolves with the answers picked (any may be left blank).
function questions(qs) {
  return new Promise(done => {
    const li = step(`<span class="say">${qs.length === 1 ? "One question" : qs.length === 2 ? "Two questions" : "Three questions"} so I look for the right companies</span>`, false);
    const box = document.createElement("div"); box.className = "qs";
    box.innerHTML = qs.map((q, i) => `<fieldset><legend>${esc(q.q)}</legend><div class="chips">${
      q.options.map(o => `<button type="button" class="chip" aria-pressed="false" data-i="${i}">${esc(o)}</button>`).join("")
      }<button type="button" class="chip other" aria-pressed="false" data-i="${i}">Other</button></div><input class="otherin" data-i="${i}" type="text" maxlength="100" placeholder="Your answer" aria-label="Your own answer" hidden></fieldset>`).join("")
      + `<div class="qgo"><button type="button" class="run">Search job posts</button><button type="button" class="plain skip">Skip</button></div>`;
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
    box.querySelector(".chip").focus({preventScroll: true});
  });
}

function limitBox(text) {
  $("ask").hidden = true;
  if (text) $("limitText").textContent = text;
  $("site2").value = cur || $("domain").value;
  $("limit").hidden = false;
  $("go").disabled = false;
}

function removedLine(list) {
  if (!list.length) return "Nothing to leave out";
  return `Left out ${list.length}: ` + list.map(esc).join("; ");
}

// ----- built-in examples: saved results, replayed -----
async function example(dom) {
  reset(); window.__left = []; const my = token; cur = dom; $("domain").value = dom; $("go").disabled = true;
  api({action: "ping", domain: dom});
  const d = DATA[dom];
  const lines = [
    `Read ${esc(dom)}`, null,
    `How your buyer would say it in a job post: <q class="say">${esc(d.says)}</q>`,
    esc(d.search), esc(d.removed),
    "Checked each one is still open on the company's own job page",
    "Picked the five with the clearest need"];
  for (const html of lines) {
    if (my !== token) return;
    if (html === null) { sellsLine(d.sells, s => live(dom, s)); await wait(900); continue; }
    const li = step(html); await wait(1000); finish(li);
  }
  if (my !== token) return;
  show(d.title, d.leads, "Every quote is from the company's own job post. Checked open on Dec 6.");
}

// ----- live run -----
let run = null;   // {id, dom, sells}

async function live(dom, editedSells) {
  const again = editedSells && run && run.dom === dom;
  reset(); const my = token; cur = dom; $("domain").value = dom; $("go").disabled = true;

  if (!again) {
    const li = step(`Reading ${esc(dom)}`);
    const {status, data} = await api({action: "start", domain: dom});
    if (my !== token) return;
    if (status === 429) { $("log").hidden = true; return limitBox(data.limit === "global"
      ? "That's all the searches I can run today. Leave your email and the website, and I'll run it myself and send the results tomorrow morning."
      : null); }
    if (data.error === "bad_domain") { reset(); return say(`Couldn't find a website at ${dom}. Check the address, or try one of the examples.`); }
    if (data.error === "not_a_business") { reset(); return say(`${dom} doesn't say what it sells, so I can't tell who would buy. Try your company's main website.`); }
    if (data.error === "unreadable") { reset(); return say(`Couldn't read ${dom}. Some sites block readers like this one. Try another address, or one of the examples.`); }
    if (status !== 200) { reset(); return say("Something broke on my side. Try again in a minute."); }
    finish(li);
    run = {id: data.run_id, dom, sells: data.sells, says: data.says, read: data.read, qs: data.questions || [], answers: []};
  } else {
    step(`Read ${esc(dom)}`, false);
  }

  sellsLine(editedSells || run.sells, s => live(dom, s));
  if (!again) { await wait(700); if (my !== token) return; if (run.read) step(`<span class="say">${esc(run.read)}</span>`, false); }
  if (!again && run.qs.length) {
    await wait(400); if (my !== token) return;
    run.answers = await questions(run.qs);
    if (my !== token) return;
  }
  await wait(300); if (my !== token) return;

  // The research runs on the server for 2-3 minutes; its steps arrive here as it goes.
  const li = step("Researching the way I would by hand. Takes 2 to 3 minutes; the steps show up below.");
  finish(li);
  const busy = step("Working");
  let shown = 0;
  const pull = async () => {
    const p = await api({action: "progress", run_id: run.id});
    if (my !== token) return;
    for (const line of (p.data.log || []).slice(shown)) {
      const row = step(esc(line), false); $("log").insertBefore(row, busy); shown++;
    }
  };
  const timer = setInterval(pull, 3000);
  const {status, data} = await api({action: "agent", run_id: run.id, sells: editedSells || "", answers: run.answers});
  clearInterval(timer);
  if (my !== token) return;
  await pull(); busy.remove();
  if (status === 429) { finish(li); return limitBox("This search has used both of its tries. Leave your email and the website, and I'll run it myself and send the results tomorrow morning."); }
  if (status !== 200) { reset(); return say("Something broke on my side. Try again in a minute."); }
  if (again && data.says) { step(`How your buyer would say it in a job post: <q class="say">${esc(data.says)}</q>`, false); }

  const summary = data.agent ? [
    `Looked at ${data.looked_at} sources`,
    removedLine(data.removed || []),
  ] : [
    `Found ${data.found} posts`,
    removedLine(data.removed || []),
    `Checked each one is still open on the company's own job page${data.closed ? ` (${data.closed} were closed or too old)` : ""}`,
  ];
  for (const html of summary) { const s = step(html); await wait(600); if (my !== token) return; finish(s); }

  const leads = data.leads || [];
  if (!leads.length) {
    step("Nothing I could prove word for word", false);
    $("go").disabled = false;
    $("outTitle").textContent = "No clear match this month";
    $("outSub").textContent = (data.note ? data.note + " " : (data.conflict ? data.conflict + " " : "")) + "I only show companies I can prove with their own words and a date. Leave your email and I'll look by hand.";
    $("leads").innerHTML = ""; $("ask").querySelector("h2").textContent = "Want me to look by hand?";
    $("out").hidden = false;
    return;
  }
  const s = step(`Picked the ${leads.length === 5 ? "five" : leads.length} with the clearest need`); await wait(700); finish(s);
  shareLink(data.share); window.__left = data.removed || [];
  show(data.title || "Companies that need what you sell", leads, "Each quote is copied word for word from its source, and every job post was checked open just now. For a longer list I'd check by hand, leave your email below.");
}

function initial(name) { return esc((name || "?").trim().charAt(0).toUpperCase()); }

function shareLink(path) {
  const el = $("share");
  if (!path) { el.hidden = true; return; }
  const url = location.origin + path;
  el.innerHTML = `Your results have their own page: <a href="${esc(path)}">${esc(url.replace(/^https?:\/\//, ""))}</a> <button class="plain" type="button">Copy link</button>`;
  el.querySelector("button").addEventListener("click", e => navigator.clipboard.writeText(url).then(() => { e.target.textContent = "Copied"; }));
  el.hidden = false;
}

// A shared result page: /r/<run id>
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

const KIND = {news: "News", discussion: "Discussion", company: "Their site", page: "Their site", web: "Web page", reviews: "Review", code: "Code thread", tenders: "Tender", filings: "Filing"};
function seen(l) {
  if (!l.kind || l.kind === "job") return l.posted ? "Job post, " + esc(l.posted) + ", still open" : "Job post, still open";
  return esc(KIND[l.kind] || "Source") + (l.posted ? ", " + esc(l.posted) : "");
}

function show(title, leads, sub) {
  $("go").disabled = false;
  $("outTitle").textContent = title;
  $("outSub").textContent = sub;
  $("leads").innerHTML = leads.map(l => `<article class="lead"><div class="co">${l.logo
      ? `<img src="${esc(l.logo)}" alt="" width="40" height="40">`
      : `<span class="mono" aria-hidden="true">${initial(l.n)}</span>`}<div><h3>${esc(l.n)}</h3><p class="where">${esc(l.w)}</p></div><p class="open">${seen(l)}</p></div><div class="clip">${esc(l.pre || "")}<mark>${esc(l.q)}</mark><br><a href="${esc(l.u)}" rel="noopener" target="_blank">${!l.kind || l.kind === "job" ? "Read their post" : "Read the source"}</a></div>${
       (l.checks || []).length ? `<ul class="checks">${l.checks.map(c => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}<dl><dt>Why now</dt><dd>${esc(l.why)}</dd>${l.pay ? `<dt>They'll pay</dt><dd>${esc(l.pay)} for a person to do it</dd>` : ""}${l.against ? `<dt>The doubt</dt><dd>${esc(l.against)}</dd>` : ""}<dt>Who to write to</dt><dd>${esc(l.who)}</dd>${l.first ? `<dt>First line</dt><dd class="first">${esc(l.first)}</dd>` : ""}</dl></article>`).join("");
  const gone = window.__left || [];
  $("left").innerHTML = gone.length ? `<details><summary>Why ${gone.length} others didn't make the list</summary><ul>${gone.map(g => `<li>${esc(g)}</li>`).join("")}</ul></details>` : "";
  $("out").hidden = false;
}

function go(dom) {
  if (!dom) return say("Type your company's website, like yourcompany.com.");
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(dom)) return say(`"${dom}" doesn't look like a website. Try something like yourcompany.com.`);
  if (DATA[dom]) return example(dom);
  live(dom);
}

function prefill() {
  const q = new URLSearchParams(location.search).get("r") || location.hash.slice(1);
  if (CODES[q]) { reset(); $("domain").value = CODES[q]; $("domain").focus(); }
}
prefill(); addEventListener("hashchange", prefill); sharedPage();

$("q").addEventListener("submit", e => { e.preventDefault(); go(clean($("domain").value)); });
document.querySelectorAll("[data-ex]").forEach(b => b.addEventListener("click", () => example(b.dataset.ex)));

async function sendLead(form, body, ok) {
  const btn = form.querySelector("button"); btn.disabled = true;
  const {status} = await api({action: "lead", ...body});
  btn.disabled = false;
  if (status === 200) return ok();
  const p = form.querySelector(".err") || form.appendChild(Object.assign(document.createElement("p"), {className: "err"}));
  p.textContent = status === 400 ? "That email doesn't look right." : "Couldn't save that. Email me at kudelin.dev@gmail.com instead.";
}

$("askForm").addEventListener("submit", e => {
  e.preventDefault();
  const email = $("email").value.trim();
  sendLead(e.target, {email, domain: cur || "", note: $("extra").value.trim(), kind: "next20"}, () => {
    $("ask").hidden = true;
    $("doneText").textContent = `I'll send them to ${email} within a day.`;
    $("done").hidden = false;
  });
});
$("limitForm").addEventListener("submit", e => {
  e.preventDefault();
  const email = $("email2").value.trim(), site = clean($("site2").value);
  sendLead(e.target, {email, domain: site, kind: "limit"}, () => {
    $("limit").innerHTML = `<h2>Got it</h2><p>Results for ${esc(site)} go to ${esc(email)} tomorrow morning.</p>`;
  });
});
}
