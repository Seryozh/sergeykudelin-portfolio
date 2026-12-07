// The pure parts of the page's deep run flow: the copy for each state, and how a result card is drawn.
// Run: node --test tests/deep-page.test.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../home.js", import.meta.url), "utf8");
await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
const { deepState, leadHtml, esc } = globalThis.__deep;

test("each state has its exact line", () => {
  assert.equal(deepState({state: "starting"}).line, "Starting");
  assert.equal(deepState({state: "ahead"}).line, "Another run is ahead of yours.");
  assert.equal(deepState({state: "running"}).line, "Takes about 5 minutes. The result stays at this link.");
  assert.equal(deepState({state: "checking"}).line, "Final check before the result is shown.");
  assert.equal(deepState({state: "checking", slow_check: true}).line, "The final check is taking longer than usual. The result will be at this link.");
  assert.equal(deepState({state: "stopped"}).line, "This run was stopped.");
  assert.equal(deepState({state: "released"}).line, "Done");
  assert.equal(deepState({state: "queued"}).line, "In line. The result will be at this link.");
  assert.equal(deepState({state: "not_run"}).line, "This request was not run.");
  assert.equal(deepState({state: "offline"}).line, "Can't reach the server right now. Still trying.");
});

test("only released, stopped and fallback end the watching", () => {
  for (const s of ["released", "stopped", "fallback", "not_run"]) assert.equal(deepState({state: s}).done, true, s);
  for (const s of ["queued", "starting", "ahead", "running", "checking", "offline", "something new"]) assert.equal(deepState({state: s}).done, false, s);
  assert.equal(deepState({state: "checking", slow_check: true}).done, false);
});

test("no state offers another kind of run, and each says how soon to ask again", () => {
  for (const s of ["stopped", "fallback", "queued", "not_run", "running", "released"]) assert.equal("quick" in deepState({state: s}), false, s);
  assert.equal("answersNote" in globalThis.__deep, false);
  assert.equal("quick" in deepState({state: "checking", slow_check: true}), false);
  assert.equal(deepState({state: "queued"}).pause, 15000);
  assert.equal(deepState({state: "running"}).pause, 3000);
  assert.equal(deepState({state: "checking", slow_check: true}).pause, 10000);
});

test("a run with a question says so, and only while it is going", () => {
  const q = [{q: "Who buys it?", options: []}];
  assert.equal(deepState({state: "running", questions: q}).line, "With no answer in 10 minutes, the search goes on without it.");
  assert.equal(deepState({state: "running", questions: q}).stage, 2);
  assert.equal(deepState({state: "running", questions: []}).line, deepState({state: "running"}).line);
  assert.equal(deepState({state: "checking", questions: q}).line, "Final check before the result is shown.");
});

test("the question box shows the question and each choice as text, with a place for the visitor's own answer", () => {
  const { questionsHtml } = globalThis.__deep;
  const bad = `<img src=x onerror=alert(1)>`;
  const html = questionsHtml([{q: bad, options: [bad, "Founders"]}, {q: "Which regions?", options: []}]);
  assert.ok(!html.includes("<img"), "raw markup got through");
  assert.equal((html.match(/&lt;img src=x onerror=alert\(1\)&gt;/g) || []).length, 2);
  assert.equal((html.match(/<fieldset>/g) || []).length, 2);
  assert.equal((html.match(/class="chip other"/g) || []).length, 1);          // "Other" only where there are choices
  assert.equal((html.match(/class="otherin"/g) || []).length, 2);
  assert.ok(/<input class="otherin" data-i="1"[^>]*maxlength="200"(?![^>]*hidden)/.test(html), "a question with no choices shows its field at once");
  assert.ok(html.includes(">Send answers<") && html.includes(">Skip<"));
});

test("answers are sent as the question's number and the text, blanks left out", () => {
  const { answersPayload } = globalThis.__deep;
  assert.deepEqual(answersPayload({1: " US only ", 0: ""}, 2), [{i: 1, a: "US only"}]);
  assert.deepEqual(answersPayload({0: "A".repeat(300), 1: "b", 5: "out of range"}, 2), [{i: 0, a: "A".repeat(200)}, {i: 1, a: "b"}]);
  assert.deepEqual(answersPayload({}, 2), []);
});

const BAD = `<img src=x onerror=alert(1)>"'&`;

test("a result card shows every field as text, never as markup", () => {
  const html = leadHtml({n: BAD, d: "acme.com", w: BAD, head: BAD, plain: BAD, why: BAD, who: BAD, first: BAD, conf: BAD, logo: "",
    ev: [{claim: BAD, q: BAD, u: "https://acme.com/a?x=<b>&y=\"1\"", t: BAD}]});
  assert.ok(!html.includes("<img src=x"), "raw markup got through");
  assert.ok(!/onerror=alert\(1\)>/.test(html.replace(/&lt;img src=x onerror=alert\(1\)&gt;/g, "")), "markup survived outside an escaped copy");
  assert.equal((html.match(/&lt;img src=x onerror=alert\(1\)&gt;/g) || []).length, 9);
  assert.ok(html.includes(`href="https://acme.com/a?x=&lt;b&gt;&amp;y=&quot;1&quot;"`));
});

test("a source link is drawn only for an http or https address", () => {
  const card = u => leadHtml({n: "Acme", d: "acme.com", w: "acme.com", head: "h", plain: "p", why: "w", who: "", first: "", conf: "low", ev: [{claim: "c", q: "q", u, t: ""}]});
  const proof = u => card(u).split('class="proof"')[1];   // the part after the company's own site link
  assert.ok(proof("https://acme.com/jobs").includes('<a href="https://acme.com/jobs"'));
  for (const u of ["", "javascript:alert(1)", "data:text/html,x", "//evil.example", " https://x.example", undefined, null, 5]) assert.ok(!proof(u).includes("<a "), String(u));
});

test("a deep card shows the headline, the proof and who to write to; empty parts are left out", () => {
  const html = leadHtml({n: "Acme", d: "acme.com", w: "acme.com", head: "The headline", plain: "Plain words", why: "Why now text", who: "", first: "", conf: "medium",
    ev: [{claim: "Claim one", q: "quote one", u: "https://a.example", t: "T"}, {claim: "Claim two", q: "quote two", u: "", t: ""}]});
  for (const s of ["Acme", "The headline", "Claim one", "<blockquote>“quote one”</blockquote>", "<blockquote>“quote two”</blockquote>", "Plain words", "Confidence: medium", ">Proof<"]) assert.ok(html.includes(s), s);
  assert.ok(!html.includes("Contact") && !html.includes("Opening line") && !html.includes("<dl"));
  assert.ok(!html.includes("Why now text"), "the card has one reason, the headline");
});

test("a source link names the site it leads to", () => {
  const html = leadHtml({n: "Acme", d: "acme.com", w: "acme.com", head: "h", plain: "", why: "", who: "", first: "", conf: "low",
    ev: [{claim: "c", q: "q", u: "https://www.Blog.Example.org/post?x=1", t: ""}, {claim: "c", q: "q", u: "http://news.example.com/x", t: ""}]});
  assert.ok(html.includes(">blog.example.org</a>"), html);
  assert.ok(html.includes(">news.example.com</a>"));
});

test("the request errors have plain words", () => {
  const { requestError } = globalThis.__deep;
  assert.equal(requestError(400, {error: "domain"}), "Type your company's website, like yourcompany.com.");
  assert.equal(requestError(400, {error: "email"}), "That email doesn't look right. Use your work email, like you@yourcompany.com.");
  assert.equal(requestError(429, {error: "limit"}), "That's two requests from you today. Try again tomorrow.");
  assert.equal(requestError(429, {error: "full"}), "The queue is full right now. Try again later.");
  assert.equal(requestError(503, {}), "Can't reach the server right now. Try again in a minute.");
  assert.equal(requestError(0, {}), "Can't reach the server right now. Try again in a minute.");
});

test("each state sits at its stage of the strip", () => {
  const at = s => deepState(s).stage;
  assert.deepEqual([at({state: "queued"}), at({state: "starting"}), at({state: "ahead"})], [1, 1, 1]);
  assert.equal(at({state: "running"}), 2);
  assert.equal(at({state: "checking"}), 3);
  assert.equal(at({state: "checking", slow_check: true}), 3);
  assert.equal(at({state: "released"}), 4);
  for (const s of ["not_run", "stopped", "fallback"]) assert.equal(at({state: s}), -1, s);
  for (const s of ["not_run", "stopped", "fallback"]) assert.equal(deepState({state: s}).bad, true, s);
  for (const s of ["queued", "running", "checking", "released"]) assert.equal(deepState({state: s}).bad, false, s);
});

test("the strip marks what is done, what is going on and what is ahead", () => {
  const { stagesHtml } = globalThis.__deep;
  const classes = n => [...stagesHtml(n).matchAll(/<li class="([a-z]*)"/g)].map(m => m[1]);
  assert.deepEqual(classes(1), ["done", "now", "todo", "todo"]);
  assert.deepEqual(classes(2), ["done", "done", "now", "todo"]);
  assert.deepEqual(classes(3), ["done", "done", "done", "now"]);
  assert.deepEqual(classes(4), ["done", "done", "done", "done"]);
  assert.deepEqual(classes(-1), ["done", "off", "off", "off"]);
  for (const label of ["Received", "In line", "Searching", "Final check"]) assert.ok(stagesHtml(1).includes(label), label);
  assert.ok(stagesHtml(2).includes('aria-current="step"'));
});

test("a step is split into what was done and on what", () => {
  const { stepParts } = globalThis.__deep;
  assert.deepEqual(stepParts("Searching: web scraping API customers"), {verb: "Search", arg: "web scraping API customers"});
  assert.deepEqual(stepParts("Reading: https://www.example.com/customers and 2 more"), {verb: "Read", arg: "example.com/customers and 2 more"});
  assert.deepEqual(stepParts("Searching"), {verb: "Search", arg: ""});
  assert.deepEqual(stepParts("Submitting the 5 companies"), {verb: "Submit", arg: "the 5 companies"});
  assert.deepEqual(stepParts("Something else: happened"), {verb: "", arg: "Something else: happened"});
});

test("a step row shows its text as text, never as markup", () => {
  const { stepHtml } = globalThis.__deep;
  assert.equal(stepHtml("Searching: a <b>c"), '<span class="verb">Search</span><span class="arg">a &lt;b&gt;c</span>');
  assert.equal(stepHtml("<img src=x onerror=alert(1)>"), '<span class="verb"></span><span class="arg">&lt;img src=x onerror=alert(1)&gt;</span>');
});

test("a quick-search card is drawn as before", () => {
  const html = leadHtml({n: "Acme", w: "Berlin", q: "the quote", pre: "before ", u: "https://jobs.example/1", posted: "Dec 3", why: "why", who: "who", checks: ["open"], logo: ""});
  assert.equal(html, `<article class="lead"><div class="co"><span class="mono" aria-hidden="true">A</span><div><h3>Acme</h3><p class="where">Berlin</p></div><p class="open">Job post, Dec 3, still open</p></div><div class="clip">before <mark>the quote</mark><br><a href="https://jobs.example/1" rel="noopener" target="_blank">Read their post</a></div><ul class="checks"><li>open</li></ul><dl><dt>Why now</dt><dd>why</dd><dt>Who to write to</dt><dd>who</dd></dl></article>`);
});

test("a deep card names the person and the opening line when the run gave them", () => {
  const html = leadHtml({n: "Acme", d: "acme.com", w: "acme.com", head: "h", plain: "p", who: "Ann, CTO", first: "Ann, a line", conf: "", ev: []});
  assert.ok(html.includes("<dt>Contact</dt><dd>Ann, CTO</dd>"));
  assert.ok(html.includes("<dt>Opening line</dt><dd>Ann, a line</dd>"));
  assert.ok(!html.includes("Confidence") && !html.includes(">Proof<"));
});

test("a deep card links the company's site only when the domain is a plain one", () => {
  const card = d => leadHtml({n: "Acme", d, w: d, head: "h", plain: "", who: "", first: "", conf: "", ev: []});
  assert.ok(card("acme.com").includes('<a href="https://acme.com" rel="noopener" target="_blank">acme.com</a>'));
  for (const d of ["", "javascript:alert(1)", "acme.com/x", "a b.com", '"><b>']) assert.ok(!card(d).includes("<a "), d);
});

test("the counters say how many searches ran and how many pages were read", () => {
  const { countsText } = globalThis.__deep;
  assert.deepEqual(countsText([]), []);
  assert.deepEqual(countsText(["Searching: a"]), ["1 search"]);
  assert.deepEqual(countsText(["Reading: https://a.example"]), ["1 page read"]);
  assert.deepEqual(countsText(["Reading: https://a.example and 3 more", "Searching: a", "Searching: b", "Reading: https://b.example", "Something else"]), ["2 searches", "5 pages read"]);
  assert.deepEqual(countsText(["Reading: https://a.example and 1 more", "Submitting the 5 companies"]), ["2 pages read"]);
});

test("the result is named by how many companies it has and for whom", () => {
  const { resultTitle } = globalThis.__deep;
  assert.equal(resultTitle(5, "acme.com"), "5 companies for acme.com");
  assert.equal(resultTitle(1, "acme.com"), "1 company for acme.com");
  assert.equal(resultTitle(0, "acme.com"), "No companies for acme.com");
});

test("a logo is shown only when it is an image the server packed itself", () => {
  const { logoOk } = globalThis.__deep;
  assert.equal(logoOk("data:image/png;base64,iVBORw0KGgo="), true);
  assert.equal(logoOk("data:image/x-icon;base64,AAABAA=="), true);
  for (const u of ["", null, undefined, 5, "https://evil.example/a.png", "data:text/html;base64,PGI+", "data:image/svg+xml;base64,PHN2Zz4=", "data:image/png;base64,abc\" onerror=\"x"]) assert.equal(logoOk(u), false, String(u));
});

test("a deep card shows two quotes and keeps the rest one press away", () => {
  const ev = n => Array.from({length: n}, (_, i) => ({claim: "c" + i, q: "q" + i, u: "", t: ""}));
  const card = n => leadHtml({n: "Acme", d: "acme.com", w: "acme.com", head: "h", plain: "", who: "", first: "", conf: "", ev: ev(n)});
  assert.ok(!card(2).includes("<details"));
  const five = card(5), [shown, rest] = five.split("<details");
  assert.ok(shown.includes("“q0”") && shown.includes("“q1”") && !shown.includes("“q2”"));
  assert.ok(rest.startsWith(' class="more"><summary>3 more</summary>') && rest.includes("“q2”") && rest.includes("“q4”"));
  assert.ok(card(3).includes("<summary>1 more</summary>"));
});

test("the bar moves with the stage and with each real step, and is full only when the result is out", () => {
  const { barPercent } = globalThis.__deep;
  assert.equal(barPercent(0, []), 4);
  assert.equal(barPercent(1, []), 8);
  assert.equal(barPercent(2, []), 12);
  const steps = ["Searching: a", "Reading: https://a.example and 2 more", "Searching: b", "Reading: https://b.example"];
  let last = barPercent(2, []);
  for (let i = 1; i <= steps.length; i++) { const now = barPercent(2, steps.slice(0, i)); assert.ok(now > last, `step ${i} moves it`); last = now; }
  const many = Array.from({length: 200}, (_, i) => "Searching: " + i);
  assert.ok(barPercent(2, many) <= 88, "searching alone never reaches the end");
  assert.equal(barPercent(2, [...steps, "Submitting the 5 companies"]), 90);
  assert.equal(barPercent(3, steps), 94);
  assert.equal(barPercent(4, steps), 100);
  assert.equal(barPercent(-1, steps), 0);
});

test("esc handles the five characters", () => {
  assert.equal(esc(`<a href="x">'&`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
});
