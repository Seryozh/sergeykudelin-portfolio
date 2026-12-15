// Shakes the card GIF at each of the five card slams and tells other scripts when a slam lands.
// An <img> cannot report which frame it is on, so where the browser can decode GIFs the frames
// are drawn on a canvas from one clock and the slams come from that same clock. Elsewhere a timer
// started when the GIF loads stands in for it.
(function () {
  var img = document.querySelector('img.gif');
  if (!img) return;

  var HITS = [8, 11, 25, 27, 29];   // the five slams, frame numbers counting from 0
  var FALLBACK_FRAMES = 37, FALLBACK_MS = 100;
  var SHAKE_MS = 150;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var api = window.gifShake = {
    amp: 4,                                  // px, raised by break.js
    listeners: [],
    onHit: function (fn) { this.listeners.push(fn); },
    element: function () { return target; }
  };

  var target = img, canvas = null, frames = null, starts = [], total = 0, count = 0;
  var raf = 0, t0 = 0, lastTick = -1, shakeAt = -1, shown = -1;

  function decode() {
    if (!('ImageDecoder' in window) || !window.createImageBitmap) return Promise.resolve(false);
    return fetch(img.currentSrc || img.src).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
      var dec = new ImageDecoder({ data: buf, type: 'image/gif' });
      return dec.tracks.ready.then(function () {
        var n = dec.tracks.selectedTrack.frameCount, jobs = [];
        for (var i = 0; i < n; i++) jobs.push(dec.decode({ frameIndex: i }));
        return Promise.all(jobs);
      });
    }).then(function (results) {
      return Promise.all(results.map(function (res) {
        var f = res.image, ms = (f.duration || 100000) / 1000;
        return createImageBitmap(f).then(function (bmp) { f.close(); return { bmp: bmp, ms: ms }; });
      }));
    }).then(function (list) {
      var t = 0;
      frames = []; starts = [];
      list.forEach(function (it) { frames.push(it.bmp); starts.push(t); t += it.ms; });
      total = t; count = frames.length;
      return true;
    }).catch(function () { return false; });
  }

  function useTimer() {
    starts = [];
    for (var i = 0; i < FALLBACK_FRAMES; i++) starts.push(i * FALLBACK_MS);
    total = FALLBACK_FRAMES * FALLBACK_MS; count = FALLBACK_FRAMES;
  }

  function frameAt(ms) {
    var i = starts.length - 1;
    while (starts[i] > ms) i--;
    return i;
  }

  function tick(now) {
    var elapsed = now - t0;
    var loop = Math.floor(elapsed / total);
    var idx = frameAt(elapsed - loop * total);
    var abs = loop * count + idx;

    // Every slam passed since the last tick; listeners only hear fresh ones (not a backlog after a hidden tab).
    for (var a = lastTick + 1; a <= abs; a++) {
      if (HITS.indexOf(a % count) === -1) continue;
      shakeAt = t0 + Math.floor(a / count) * total + starts[a % count];
      if (now - shakeAt < 300) api.listeners.forEach(function (fn) { try { fn(); } catch (e) {} });
    }
    lastTick = abs;

    if (canvas && idx !== shown) {
      canvas.getContext('2d').drawImage(frames[idx], 0, 0);
      shown = idx;
    }

    var p = (now - shakeAt) / SHAKE_MS;
    if (shakeAt >= 0 && p < 1) {
      var d = api.amp * (1 - p) * (1 - p) * Math.sin(p * Math.PI * 5);
      target.style.transform = 'translate(' + (d * 0.5).toFixed(2) + 'px,' + d.toFixed(2) + 'px)';
    } else if (target.style.transform) {
      target.style.transform = '';
    }
    raf = requestAnimationFrame(tick);
  }

  function run() {
    t0 = performance.now(); lastTick = -1; shakeAt = -1; shown = -1;
    raf = requestAnimationFrame(tick);
  }

  function start() {
    if (reduce.matches) return;
    decode().then(function (ok) {
      if (reduce.matches || raf) return;
      if (ok) {
        canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || frames[0].width;
        canvas.height = img.naturalHeight || frames[0].height;
        canvas.className = img.className;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', img.alt);
        img.parentNode.insertBefore(canvas, img);
        img.style.display = 'none';
        target = canvas;
        run();
      } else {
        useTimer();
        if (img.complete) run();
        else img.addEventListener('load', run, { once: true });
      }
    });
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (canvas) { canvas.remove(); canvas = null; }
    target = img;
    img.style.display = '';
    img.style.transform = '';
  }

  function onChange() { reduce.matches ? stop() : start(); }
  if (reduce.addEventListener) reduce.addEventListener('change', onChange);
  else if (reduce.addListener) reduce.addListener(onChange);

  start();
})();
