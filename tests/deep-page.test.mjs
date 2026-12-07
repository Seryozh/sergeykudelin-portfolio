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
  assert.equal(deepState({state: "ahead"}).line, "Another run is ahead of this one. Yours starts when it ends.");
  assert.equal(deepState({state: "running"}).line, "This is the deep run. It takes about 5 minutes, then a final check. You can leave and come back to this link.");
  assert.equal(deepState({state: "checking"}).line, "Final check before the result is shown.");
  assert.equal(deepState({state: "checking", slow_check: true}).line, "The final check is taking longer than usual. The result will be at this link.");
  assert.equal(deepState({state: "stopped"}).line, "This run was stopped.");
  assert.equal(deepState({state: "released"}).line, "Done");
  assert.equal(deepState({state: "offline"}).line, "Can't reach the server right now. Still trying.");
});

test("only released, stopped and fallback end the watching", () => {
  for (const s of ["released", "stopped", "fallback"]) assert.equal(deepState({state: s}).done, true, s);
  for (const s of ["starting", "ahead", "running", "checking", "offline", "something new"]) assert.equal(deepState({state: s}).done, false, s);
  assert.equal(deepState({state: "checking", slow_check: true}).done, false);
});

test("the quick version is offered on a stop, a slow check and a fallback, and nowhere else", () => {
  assert.equal(deepState({state: "stopped"}).quick, true);
  assert.equal(deepState({state: "fallback"}).quick, true);
  assert.equal(deepState({state: "checking", slow_check: true}).quick, true);
  for (const s of ["starting", "ahead", "running", "checking", "released"]) assert.equal(deepState({state: s}).quick, false, s);
});

test("no line of copy mentions a person or an approval", () => {
  for (const p of [{state: "starting"}, {state: "ahead"}, {state: "running"}, {state: "checking"}, {state: "checking", slow_check: true}, {state: "stopped"}, {state: "fallback"}, {state: "released"}, {state: "offline"}]) {
    assert.doesNotMatch(deepState(p).line, /sergey|approv|review|human|person|instant|telegram/i);
  }
});

const BAD = `<img src=x onerror=alert(1)>"'&`;

test("a result card shows every field as text, never as markup", () => {
  const html = leadHtml({n: BAD, d: "acme.com", w: BAD, head: BAD, plain: BAD, why: BAD, who: BAD, first: BAD, conf: BAD, logo: "",
    ev: [{claim: BAD, q: BAD, u: "https://acme.com/a?x=<b>&y=\"1\"", t: BAD}]});
  assert.ok(!html.includes("<img src=x"), "raw markup got through");
  assert.ok(!/onerror=alert\(1\)>/.test(html.replace(/&lt;img src=x onerror=alert\(1\)&gt;/g, "")), "markup survived outside an escaped copy");
  assert.equal((html.match(/&lt;img src=x onerror=alert\(1\)&gt;/g) || []).length, 10);
  assert.ok(html.includes(`href="https://acme.com/a?x=&lt;b&gt;&amp;y=&quot;1&quot;"`));
});

test("a source link is drawn only for an http or https address", () => {
  const card = u => leadHtml({n: "Acme", d: "acme.com", w: "acme.com", head: "h", plain: "p", why: "w", who: "", first: "", conf: "low", ev: [{claim: "c", q: "q", u, t: ""}]});
  assert.ok(card("https://acme.com/jobs").includes("<a href="));
  for (const u of ["", "javascript:alert(1)", "data:text/html,x", "//evil.example", " https://x.example", undefined, null, 5]) assert.ok(!card(u).includes("<a "), String(u));
});

test("a deep card shows the claim, the quote and the summary rows; empty rows are left out", () => {
  const html = leadHtml({n: "Acme", d: "acme.com", w: "acme.com", head: "The headline", plain: "Plain words", why: "Why now text", who: "", first: "", conf: "medium",
    ev: [{claim: "Claim one", q: "quote one", u: "https://a.example", t: "T"}, {claim: "Claim two", q: "quote two", u: "", t: ""}]});
  for (const s of ["Acme", "The headline", "Claim one", "<mark>quote one</mark>", "<mark>quote two</mark>", "Plain words", "Why now text", "How sure: medium"]) assert.ok(html.includes(s), s);
  assert.ok(!html.includes("Who to write to") && !html.includes("First line"));
});

test("a quick-search card is drawn as before", () => {
  const html = leadHtml({n: "Acme", w: "Berlin", q: "the quote", pre: "before ", u: "https://jobs.example/1", posted: "Dec 3", why: "why", who: "who", checks: ["open"], logo: ""});
  assert.equal(html, `<article class="lead"><div class="co"><span class="mono" aria-hidden="true">A</span><div><h3>Acme</h3><p class="where">Berlin</p></div><p class="open">Job post, Dec 3, still open</p></div><div class="clip">before <mark>the quote</mark><br><a href="https://jobs.example/1" rel="noopener" target="_blank">Read their post</a></div><ul class="checks"><li>open</li></ul><dl><dt>Why now</dt><dd>why</dd><dt>Who to write to</dt><dd>who</dd></dl></article>`);
});

test("esc handles the five characters", () => {
  assert.equal(esc(`<a href="x">'&`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
});
