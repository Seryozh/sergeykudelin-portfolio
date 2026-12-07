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
  $("ask").hidden = false; $("done").hidden = true; $("limit").hidden = true;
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

function limitBox(text) {
  $("ask").hidden = true;
  if (text) $("limitText").textContent = text;
  $("site2").value = cur || $("domain").value;
  $("limit").hidden = false;
  $("go").disabled = false;
}

function removedLine(list) {
  if (!list.length) return "Nothing to leave out: none of them sell what you sell or already use you";
  return `Left out ${list.length}: ` + list.map(esc).join("; ");
}

// ----- built-in examples: saved results, replayed -----
async function example(dom) {
  reset(); const my = token; cur = dom; $("domain").value = dom; $("go").disabled = true;
  api({action: "ping", domain: dom});
  const d = DATA[dom];
  const lines = [
    `Read ${esc(dom)}`, null,
    `Your buyers put it like this: <q class="say">${esc(d.says)}</q>`,
    esc(d.search), esc(d.removed),
    "Checked that every post is still open on the company's own hiring page",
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
    if (data.error === "unreadable") { reset(); return say(`Couldn't read ${dom}. Some sites block readers like this one. Try another address, or one of the examples.`); }
    if (status !== 200) { reset(); return say("Something broke on my side. Try again in a minute."); }
    finish(li);
    run = {id: data.run_id, dom, sells: data.sells, says: data.says};
  } else {
    step(`Read ${esc(dom)}`, false);
  }

  sellsLine(editedSells || run.sells, s => live(dom, s));
  if (!again) { await wait(700); if (my !== token) return; step(`Your buyers put it like this: <q class="say">${esc(run.says)}</q>`, false); }
  await wait(500); if (my !== token) return;

  const li = step("Searching recent job posts from companies that say so");
  const {status, data} = await api({action: "search", run_id: run.id, sells: editedSells || ""});
  if (my !== token) return;
  if (status === 429) { finish(li); return limitBox("This search has used both of its tries. Leave your email and the website, and I'll run it myself and send the results tomorrow morning."); }
  if (status !== 200) { reset(); return say("Something broke on my side. Try again in a minute."); }
  finish(li);
  if (again && data.says) { step(`Your buyers put it like this: <q class="say">${esc(data.says)}</q>`, false); }

  for (const html of [
    `Found ${data.found} posts`,
    removedLine(data.removed || []),
    `Checked that every post is still open on the company's own hiring page${data.closed ? ` (${data.closed} were closed or old)` : ""}`,
  ]) { const s = step(html); await wait(800); if (my !== token) return; finish(s); }

  const leads = data.leads || [];
  if (!leads.length) {
    step("None of the open posts said it clearly enough", false);
    $("go").disabled = false;
    $("outTitle").textContent = "No clear match this month";
    $("outSub").textContent = "Job posts are the signal I trust, and none of the open ones said it plainly. Leave your email and I'll search by hand.";
    $("leads").innerHTML = ""; $("ask").querySelector("h2").textContent = "Want me to look by hand?";
    $("out").hidden = false;
    return;
  }
  const s = step(`Picked the ${leads.length === 5 ? "five" : leads.length} with the clearest need`); await wait(700); finish(s);
  show(data.title || "Companies that need what you sell", leads, "Every quote is from the company's own job post. Checked open just now.");
}

function initial(name) { return esc((name || "?").trim().charAt(0).toUpperCase()); }

function show(title, leads, sub) {
  $("go").disabled = false;
  $("outTitle").textContent = title;
  $("outSub").textContent = sub;
  $("leads").innerHTML = leads.map(l => `<article class="lead"><div class="co">${l.logo
      ? `<img src="${esc(l.logo)}" alt="" width="40" height="40">`
      : `<span class="mono" aria-hidden="true">${initial(l.n)}</span>`}<div><h3>${esc(l.n)}</h3><p class="where">${esc(l.w)}</p></div><p class="open">${l.posted ? "Posted " + esc(l.posted) + ", still open" : "Still open"}</p></div><div class="clip">${esc(l.pre)}<mark>${esc(l.q)}</mark><br><a href="${esc(l.u)}" rel="noopener" target="_blank">Read their post</a></div><dl><dt>Why now</dt><dd>${esc(l.why)}</dd>${l.pay ? `<dt>They'll pay</dt><dd>${esc(l.pay)} for a person to do it</dd>` : ""}<dt>Who to write to</dt><dd>${esc(l.who)}</dd></dl></article>`).join("");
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
prefill(); addEventListener("hashchange", prefill);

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
