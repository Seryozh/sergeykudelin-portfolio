// The Fyxed map: hover a dot to see the firm, and when nobody is hovering,
// a random firm from the CRM lights up every few seconds.
(() => {
  const box = document.querySelector("[data-firm-map]");
  if (!box) return;

  const NS = "http://www.w3.org/2000/svg";
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let firms = [], W = 1, H = 1, hovering = false, visible = false, timer = 0;

  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "map-layer");
  svg.setAttribute("aria-hidden", "true");
  const halo = document.createElementNS(NS, "circle");
  halo.setAttribute("class", "map-halo");
  halo.setAttribute("r", "9");
  const dot = document.createElementNS(NS, "circle");
  dot.setAttribute("class", "map-dot");
  dot.setAttribute("r", "3.4");
  svg.append(halo, dot);

  const tip = document.createElement("div");
  tip.className = "map-tip";
  tip.setAttribute("aria-hidden", "true");
  const tipName = document.createElement("b");
  const tipCity = document.createElement("span");
  tip.append(tipName, tipCity);

  const show = (i) => {
    const [x, y, name, city] = firms[i];
    svg.classList.remove("on");
    void svg.getBoundingClientRect();
    for (const c of [halo, dot]) { c.setAttribute("cx", x); c.setAttribute("cy", y); }
    svg.classList.add("on");
    tipName.textContent = name;
    tipCity.textContent = city;
    const fx = x / W, fy = y / H;
    tip.style.left = (fx * 100) + "%";
    tip.style.top = (fy * 100) + "%";
    tip.dataset.x = fx < 0.18 ? "start" : fx > 0.82 ? "end" : "mid";
    tip.dataset.y = fy < 0.2 ? "below" : "above";
    tip.classList.add("on");
  };

  const hide = () => {
    svg.classList.remove("on");
    tip.classList.remove("on");
  };

  const nearest = (e, px) => {
    const r = box.getBoundingClientRect();
    const vx = (e.clientX - r.left) / r.width * W;
    const vy = (e.clientY - r.top) / r.height * H;
    const limit = (px * W / r.width) ** 2;
    let best = -1, bestD = limit;
    for (let i = 0; i < firms.length; i++) {
      const dx = firms[i][0] - vx, dy = firms[i][1] - vy;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  };

  const tick = () => {
    if (hovering || !visible || still.matches || document.hidden || !firms.length) return;
    show(Math.floor(Math.random() * firms.length));
  };

  const start = (data) => {
    firms = data.f; W = data.w; H = data.h;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    box.append(svg, tip);

    box.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const i = nearest(e, 10);
      if (i >= 0) { hovering = true; show(i); }
      else if (hovering) { hovering = false; hide(); }
    });
    box.addEventListener("pointerleave", () => { hovering = false; hide(); });
    box.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch") return;
      const i = nearest(e, 18);
      if (i >= 0) { show(i); clearInterval(timer); timer = setInterval(tick, 2600); }
    });

    tick();
    timer = setInterval(tick, 2600);
  };

  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      visible = en.isIntersecting;
      if (visible && !firms.length && !box.dataset.loading) {
        box.dataset.loading = "1";
        fetch("/assets/data/firms.json")
          .then((r) => r.json())
          .then(start)
          .catch(() => {});
      }
    }
  }, { rootMargin: "300px 0px" });
  io.observe(box);
})();
