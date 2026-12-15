// Shakes the card GIF a few pixels at each card-slam hit.
// An <img> cannot report which frame it is on, so the GIF is decoded and drawn on a canvas
// from one clock; the shake is triggered by the frame index of that same clock.
(function () {
  var img = document.querySelector('img.gif');
  if (!img || !('ImageDecoder' in window) || !window.createImageBitmap) return;

  var HITS = [8, 11, 25, 27, 29];   // the five slams, frame numbers counting from 0
  var SHAKE_MS = 150;
  var AMP = 4;          // px
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var canvas = null, frames = null, starts = null, total = 0;
  var raf = 0, t0 = 0, lastTick = -1, shakeAt = -1, shown = -1, loading = false;

  function load() {
    if (frames || loading) return Promise.resolve();
    loading = true;
    return fetch(img.currentSrc || img.src).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
      var dec = new ImageDecoder({ data: buf, type: 'image/gif' });
      return dec.tracks.ready.then(function () {
        var n = dec.tracks.selectedTrack.frameCount, jobs = [];
        for (var i = 0; i < n; i++) jobs.push(dec.decode({ frameIndex: i }));
        return Promise.all(jobs);
      });
    }).then(function (results) {
      var out = [], s = [], t = 0;
      return Promise.all(results.map(function (res) {
        var f = res.image, ms = (f.duration || 100000) / 1000;
        return createImageBitmap(f).then(function (bmp) {
          f.close();
          return { bmp: bmp, ms: ms };
        });
      })).then(function (list) {
        list.forEach(function (it) { out.push(it.bmp); s.push(t); t += it.ms; });
        frames = out; starts = s; total = t;
      });
    }).then(function () { loading = false; }, function () { loading = false; });
  }

  function frameAt(ms) {
    var i = starts.length - 1;
    while (starts[i] > ms) i--;
    return i;
  }

  function tick(now) {
    var elapsed = now - t0;
    var loop = Math.floor(elapsed / total);
    var pos = elapsed - loop * total;
    var idx = frameAt(pos);
    var abs = loop * frames.length + idx;

    // Every hit frame passed since the last tick (a late tick must not skip one).
    for (var a = lastTick + 1; a <= abs; a++) {
      if (HITS.indexOf(a % frames.length) !== -1) shakeAt = t0 + Math.floor(a / frames.length) * total + starts[a % frames.length];
    }
    lastTick = abs;

    if (idx !== shown) {
      canvas.getContext('2d').drawImage(frames[idx], 0, 0);
      shown = idx;
    }

    var p = (now - shakeAt) / SHAKE_MS;
    if (shakeAt >= 0 && p < 1) {
      var d = AMP * (1 - p) * (1 - p) * Math.sin(p * Math.PI * 5);
      canvas.style.transform = 'translate(' + (d * 0.5).toFixed(2) + 'px,' + d.toFixed(2) + 'px)';
    } else if (canvas.style.transform) {
      canvas.style.transform = '';
    }
    raf = requestAnimationFrame(tick);
  }

  function start() {
    if (reduce.matches) return;
    load().then(function () {
      if (!frames || reduce.matches || raf) return;
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || frames[0].width;
        canvas.height = img.naturalHeight || frames[0].height;
        canvas.className = img.className;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', img.alt);
        img.parentNode.insertBefore(canvas, img);
      }
      canvas.style.display = '';
      img.style.display = 'none';
      t0 = performance.now(); lastTick = -1; shakeAt = -1; shown = -1;
      raf = requestAnimationFrame(tick);
    });
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (canvas) { canvas.style.display = 'none'; canvas.style.transform = ''; }
    img.style.display = '';
  }

  function onChange() { reduce.matches ? stop() : start(); }
  if (reduce.addEventListener) reduce.addEventListener('change', onChange);
  else if (reduce.addListener) reduce.addListener(onChange);

  start();
})();
