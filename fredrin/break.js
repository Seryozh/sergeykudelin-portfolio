// "Hit the table harder?" Say yes twice and the slams crack the screen, the page falls apart,
// and an agent on a black screen talks you through getting it back. Only this browser breaks;
// it remembers, so a reload stays black until the agent rebuilds the page.
(function () {
  var main = document.querySelector('main');
  var shake = window.gifShake;
  if (!main || !shake) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var KEY_BROKEN = 'fredrin-broken', KEY_BREAKS = 'fredrin-breaks';
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var LINES = {
    first: [
      { say: "Welp, looks like you broke the website." },
      { say: "I don't know. Maybe try reloading the page. That might help." },
      { say: "Reloading the page", dots: 1600, flash: true },
      { say: "Nope, didn't work." },
      { say: "Let me think", dots: 2200 },
      { say: "Okay, I can let you back in, but please, please stop making him hit harder." }
    ],
    second: [
      { say: "Bruh, why did you do it? Now I'll have to rebuild it again." },
      { say: "Rebuilding", dots: 2200 },
      { say: "Okay. Please don't break me again." }
    ],
    later: [
      { say: "Bruh, why did you do it? Now I'll have to rebuild it again." },
      { say: "Okay. I'm rebuilding it for the last time right now." },
      { say: "Rebuilding", dots: 2200 }
    ]
  };

  var css = [
    '.hh-bubble{position:relative;max-width:300px;margin:20px 0 4px;padding:14px 16px 16px;background:var(--ground);',
    'border:2px solid var(--ink);border-radius:10px;font-size:17px;line-height:1.4;animation:hh-pop .22s ease-out}',
    '.hh-bubble::before,.hh-bubble::after{content:"";position:absolute;left:118px;border:solid transparent}',
    '.hh-bubble::before{top:-14px;border-width:0 12px 14px;border-bottom-color:var(--ink)}',
    '.hh-bubble::after{top:-10px;left:121px;border-width:0 9px 11px;border-bottom-color:var(--ground)}',
    '.hh-bubble p,.hh-note p{margin:0}',
    '.hh-actions{display:flex;gap:10px;margin-top:12px}',
    '.hh-actions button{font:inherit;font-weight:650;font-size:16px;line-height:1;padding:10px 18px;border-radius:6px;cursor:pointer;color:var(--ink)}',
    '.hh-yes{background:var(--yellow);border:2px solid var(--yellow)}',
    '.hh-no{background:transparent;border:2px solid var(--line)}',
    '.hh-actions button:focus-visible{outline:2px solid var(--ink);outline-offset:3px}',
    '.hh-note{position:fixed;top:20px;right:20px;z-index:950;width:min(340px,calc(100vw - 40px));padding:16px 18px 18px;',
    'background:var(--ground);border:2px solid var(--ink);border-radius:10px;font-size:17px;line-height:1.4;animation:hh-drop .25s ease-out}',
    '.hh-note .hh-q{margin-top:10px;font-weight:650}',
    '.hh-cracks{position:fixed;inset:0;width:100vw;height:100vh;z-index:900;pointer-events:none;transition:opacity .5s}',
    '.hh-black{position:fixed;inset:0;z-index:1000;background:#000;color:#fff;opacity:0;transition:opacity .5s;overflow:auto}',
    '.hh-term{max-width:640px;padding:64px 20px 64px 8vw;font:16px/1.7 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}',
    '.hh-term div{white-space:pre-wrap}',
    '.hh-term div+div{margin-top:10px}',
    '.hh-caret{display:inline-block;width:.6em;height:1.1em;margin-left:2px;vertical-align:-.15em;background:#fff;animation:hh-blink 1s steps(1) infinite}',
    '.hh-flash{position:fixed;inset:0;z-index:1001;background:#fff}',
    '@keyframes hh-pop{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}',
    '@keyframes hh-drop{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:none}}',
    '@keyframes hh-blink{50%{opacity:0}}'
  ].join('');
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var level = 0, hitsAtLevel = 0, levelSince = 0, busy = false;
  var bubble = null, note = null, cracks = null, black = null;

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html) e.innerHTML = html;
    return e;
  }

  function choice(text, question, onYes, onNo, cls) {
    var box = el('div', cls);
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-live', 'polite');
    box.appendChild(el('p', '', text));
    if (question) box.appendChild(el('p', 'hh-q', question));
    var row = el('div', 'hh-actions');
    var yes = el('button', 'hh-yes', 'Yes'), no = el('button', 'hh-no', 'No');
    yes.type = no.type = 'button';
    yes.addEventListener('click', onYes);
    no.addEventListener('click', onNo);
    row.appendChild(yes); row.appendChild(no);
    box.appendChild(row);
    return box;
  }

  // --- the question under the GIF ---
  function showBubble() {
    if (bubble || busy || level) return;
    bubble = choice('Do you want him to hit the table harder?', '', function () { closeBubble(); setLevel(1); },
      function () { closeBubble(); }, 'hh-bubble');
    var img = document.querySelector('img.gif');
    img.parentNode.insertBefore(bubble, img.nextSibling);
  }
  function closeBubble() { if (bubble) { bubble.remove(); bubble = null; } }

  function watchGif() {
    var gif = document.querySelector('img.gif');
    if (!('IntersectionObserver' in window)) { setTimeout(showBubble, 1500); return; }
    var timer = 0;
    var io = new IntersectionObserver(function (entries) {
      var seen = entries.some(function (e) { return e.intersectionRatio >= 0.6; });
      if (seen && !timer) timer = setTimeout(function () { io.disconnect(); showBubble(); }, 1200);
      if (!seen && timer) { clearTimeout(timer); timer = 0; }
    }, { threshold: [0, 0.6] });
    io.observe(gif.parentNode);
  }

  // --- harder and harder ---
  function setLevel(n) {
    level = n; hitsAtLevel = 0; levelSince = performance.now();
    shake.amp = [4, 9, 14][n] || 4;
  }

  function jolt(px) {
    if (!main.animate) return;
    main.animate([
      { transform: 'translate(0,0)' },
      { transform: 'translate(' + px * 0.4 + 'px,' + px + 'px)' },
      { transform: 'translate(' + -px * 0.3 + 'px,' + -px * 0.6 + 'px)' },
      { transform: 'translate(' + px * 0.15 + 'px,' + px * 0.3 + 'px)' },
      { transform: 'translate(0,0)' }
    ], { duration: 260, easing: 'ease-out' });
  }

  function ensureCracks() {
    if (cracks) return cracks;
    cracks = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    cracks.setAttribute('class', 'hh-cracks');
    cracks.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cracks);
    return cracks;
  }

  function crack(power) {
    var svg = ensureCracks();
    svg.setAttribute('viewBox', '0 0 ' + innerWidth + ' ' + innerHeight);
    var r = shake.element().getBoundingClientRect();
    var ox = r.left + r.width * (0.3 + Math.random() * 0.4), oy = Math.min(r.bottom - 10, innerHeight - 20);
    var rays = power === 1 ? 3 : 7, reach = power === 1 ? 130 : 520;
    var d = '';
    for (var i = 0; i < rays; i++) {
      var ang = Math.random() * Math.PI * 2, x = ox, y = oy, len = reach * (0.4 + Math.random() * 0.6);
      var steps = 4 + Math.floor(Math.random() * 4);
      d += 'M' + x.toFixed(1) + ' ' + y.toFixed(1);
      for (var s = 0; s < steps; s++) {
        ang += (Math.random() - 0.5) * 0.7;
        x += Math.cos(ang) * len / steps; y += Math.sin(ang) * len / steps;
        d += 'L' + x.toFixed(1) + ' ' + y.toFixed(1);
        if (power > 1 && Math.random() < 0.3) {
          var b = ang + (Math.random() < 0.5 ? 0.9 : -0.9), bl = len / steps * 1.4;
          d += 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'L' + (x + Math.cos(b) * bl).toFixed(1) + ' ' + (y + Math.sin(b) * bl).toFixed(1) + 'M' + x.toFixed(1) + ' ' + y.toFixed(1);
        }
      }
    }
    var ns = 'http://www.w3.org/2000/svg';
    var light = document.createElementNS(ns, 'path'), dark = document.createElementNS(ns, 'path');
    light.setAttribute('d', d); light.setAttribute('fill', 'none');
    light.setAttribute('stroke', 'rgba(255,255,255,.9)'); light.setAttribute('stroke-width', power === 1 ? '2.5' : '3.5');
    dark.setAttribute('d', d); dark.setAttribute('fill', 'none');
    dark.setAttribute('stroke', 'rgba(16,32,43,.75)'); dark.setAttribute('stroke-width', power === 1 ? '1' : '1.4');
    light.setAttribute('stroke-linejoin', 'bevel'); dark.setAttribute('stroke-linejoin', 'bevel');
    svg.appendChild(light); svg.appendChild(dark);
  }

  function clearCracks(fade) {
    if (!cracks) return;
    var c = cracks; cracks = null;
    if (fade) { c.style.opacity = '0'; setTimeout(function () { c.remove(); }, 500); } else c.remove();
  }

  function warn() {
    if (note) return;
    note = choice("You should seriously stop. You're about to break the whole website.", 'Hit harder?',
      function () { closeNote(); setLevel(2); },
      function () { closeNote(); setLevel(0); clearCracks(true); setTimeout(showBubble, 6000); }, 'hh-note');
    document.body.appendChild(note);
  }
  function closeNote() { if (note) { note.remove(); note = null; } }

  shake.onHit(function () {
    if (busy || !level) return;
    hitsAtLevel++;
    var since = performance.now() - levelSince;
    if (level === 1) {
      jolt(5); crack(1);
      if (hitsAtLevel >= 2 && since > 1500) warn();
    } else if (level === 2) {
      jolt(14); crack(2);
      if (hitsAtLevel >= 4 && since > 1800) breakSite();
    }
  });

  // --- breaking and rebuilding ---
  var parts = function () { return Array.prototype.slice.call(main.children); };

  function fall(instant) {
    parts().forEach(function (p, i) {
      var rot = (Math.random() * 18 - 9).toFixed(1), dx = Math.round(Math.random() * 80 - 40);
      p.style.transition = instant ? 'none' : 'transform 1.1s cubic-bezier(.55,0,1,.45) ' + (i * 0.09) + 's';
      p.style.transform = 'translate(' + dx + 'px,110vh) rotate(' + rot + 'deg)';
    });
  }

  function rise() {
    var list = parts();
    list.forEach(function (p, i) {
      p.style.transition = 'transform .9s cubic-bezier(.2,.8,.2,1) ' + ((list.length - 1 - i) * 0.08) + 's';
      p.style.transform = '';
    });
    setTimeout(function () { list.forEach(function (p) { p.style.transition = ''; }); }, 1600);
  }

  function breakSite() {
    busy = true; level = 0; shake.amp = 4;
    closeBubble(); closeNote();
    var breaks = (parseInt(get(KEY_BREAKS), 10) || 0) + 1;
    put(KEY_BREAKS, String(breaks)); put(KEY_BROKEN, '1');
    crack(2); crack(2);
    fall(false);
    setTimeout(function () { goBlack(false); clearCracks(false); talk(breaks); }, 1300);
  }

  function goBlack(instant) {
    black = el('div', 'hh-black');
    black.setAttribute('role', 'log');
    black.setAttribute('aria-live', 'polite');
    black.appendChild(el('div', 'hh-term'));
    document.body.appendChild(black);
    if (instant) black.style.opacity = '1';
    else requestAnimationFrame(function () { requestAnimationFrame(function () { black.style.opacity = '1'; }); });
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function type(line, text) {
    var caret = el('span', 'hh-caret'), node = document.createTextNode('');
    line.appendChild(node); line.appendChild(caret);
    var i = 0;
    return new Promise(function (done) {
      (function next() {
        if (i >= text.length) { done(caret); return; }
        node.data += text[i++];
        setTimeout(next, 24 + Math.random() * 30);
      })();
    });
  }

  function talk(breaks, reloaded) {
    var script = breaks <= 1 ? LINES.first : breaks === 2 ? LINES.second : LINES.later;
    // They really did reload: the first agent picks up at "Nope, didn't work."
    if (reloaded && breaks <= 1) script = script.slice(3);
    var term = black.querySelector('.hh-term');
    var chain = wait(700);
    script.forEach(function (step) {
      chain = chain.then(function () {
        var line = el('div');
        term.appendChild(line);
        return type(line, step.say).then(function (caret) {
          if (!step.dots) { caret.remove(); return wait(900); }
          var dots = document.createTextNode('');
          line.insertBefore(dots, caret);
          var n = 0, tick = setInterval(function () { n = (n + 1) % 4; dots.data = '...'.slice(0, n); }, 350);
          return wait(step.dots).then(function () {
            clearInterval(tick); dots.data = '...'; caret.remove();
            if (!step.flash) return wait(500);
            var f = el('div', 'hh-flash');
            document.body.appendChild(f);
            return wait(140).then(function () { f.remove(); return wait(700); });
          });
        });
      });
    });
    chain.then(function () { return wait(1200); }).then(rebuild);
  }

  function rebuild() {
    put(KEY_BROKEN, '0');
    document.documentElement.classList.remove('hh-broken');
    rise();
    black.style.opacity = '0';
    setTimeout(function () { if (black) { black.remove(); black = null; } busy = false; }, 600);
    setTimeout(showBubble, 7000);
  }

  // A reload while broken stays broken: the agent picks up from a black screen.
  if (get(KEY_BROKEN) === '1') {
    busy = true;
    fall(true);
    goBlack(true);
    document.documentElement.classList.remove('hh-broken');
    talk(parseInt(get(KEY_BREAKS), 10) || 1, true);
  } else {
    watchGif();
  }
})();
