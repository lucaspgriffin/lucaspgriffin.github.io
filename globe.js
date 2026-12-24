// Places: a globe that can be dragged, and that turns to each study place when
// it is opened in the list.
(() => {
  const box = document.querySelector(".globe");
  if (!box) return;
  const canvas = box.querySelector("canvas"), ctx = canvas.getContext("2d"), rad = Math.PI / 180;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const places = [...box.querySelectorAll(".place")].map(el => ({ el, lon: +el.dataset.lon, lat: +el.dataset.lat, name: el.querySelector(".name").textContent }));
  const HOME = { lon: -72, lat: 18, zoom: 1 };
  let land, W = 0, H = 0, R = 0, visible = false, running = false, last = 0, picked = null;
  let view = { ...HOME }, from = null, goal = null, clock = 0;
  let hold = null, moved = false, still = false;

  // Orthographic view. Points on the far side are moved to the edge of the globe.
  const project = (lon, lat) => {
    const l = (lon - view.lon) * rad, p = lat * rad, q = view.lat * rad;
    const x = Math.cos(p) * Math.sin(l), y = Math.cos(q) * Math.sin(p) - Math.sin(q) * Math.cos(p) * Math.cos(l);
    const front = Math.sin(q) * Math.sin(p) + Math.cos(q) * Math.cos(p) * Math.cos(l), r = R * view.zoom;
    const d = front < 0 ? 1 / (Math.hypot(x, y) || 1) : 1;
    return [W / 2 + x * d * r, H / 2 - y * d * r, front];
  };

  function draw() {
    if (!land || !W) return;
    ctx.clearRect(0, 0, W, H);
    const r = R * view.zoom, g = ctx.createRadialGradient(W / 2 - r * .3, H / 2 - r * .4, r * .1, W / 2, H / 2, r);
    g.addColorStop(0, "#1c6f78"); g.addColorStop(1, "#0a3a48");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, 7); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = "#ffffff14"; ctx.lineWidth = 1; ctx.beginPath();
    for (let a = -180; a < 180; a += 20) for (let b = -80; b < 80; b += 5) { const p = project(a, b), q = project(a, b + 5); if (p[2] > 0 && q[2] > 0) { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } }
    for (let b = -60; b <= 60; b += 20) for (let a = -180; a < 180; a += 5) { const p = project(a, b), q = project(a + 5, b); if (p[2] > 0 && q[2] > 0) { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } }
    ctx.stroke();
    ctx.beginPath();
    for (const ring of land) {
      const pts = []; let seen = false;
      for (let i = 0; i < ring.length; i += 2) { const p = project(ring[i] / 10, ring[i + 1] / 10); pts.push(p); if (p[2] > 0) seen = true; }
      if (seen) { pts.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p[0], p[1])); ctx.closePath(); }
    }
    ctx.fillStyle = "#a9cbb9"; ctx.fill();
    ctx.restore();
    ctx.font = "600 15px Archivo, sans-serif"; ctx.textBaseline = "middle";
    for (const p of places) {
      const [x, y, front] = project(p.lon, p.lat), on = p === picked;
      p.at = front > .05 ? [x, y] : null;
      if (!p.at) continue;
      if (on) { ctx.strokeStyle = "#f0a034"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.stroke(); }
      ctx.fillStyle = "#f0a034"; ctx.strokeStyle = "#04212b"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, on ? 7 : 5, 0, 7); ctx.fill(); ctx.stroke();
      if (on) { ctx.lineWidth = 5; ctx.lineJoin = "round"; ctx.textAlign = "center"; ctx.strokeText(p.name, x, y - 28); ctx.fillStyle = "#f7fbfa"; ctx.fillText(p.name, x, y - 28); }
    }
  }

  function frame(now) {
    const dt = last ? Math.min(now - last, 60) : 0; last = now;
    if (goal) {
      clock = Math.min(1, clock + dt / 1300);
      const u = clock < .5 ? 4 * clock ** 3 : 1 - (2 - 2 * clock) ** 3 / 2;
      view.lon = from.lon + (((goal.lon - from.lon + 540) % 360) - 180) * u;
      view.lat = from.lat + (goal.lat - from.lat) * u;
      view.zoom = from.zoom + (goal.zoom - from.zoom) * u;
      if (clock === 1) goal = null;
    } else if (!picked && !calm && !still && !hold) view.lon += dt * .004;
    draw();
    if (visible && (goal || (!picked && !calm && !still))) requestAnimationFrame(frame); else { running = false; last = 0; }
  }
  const run = () => { if (!running && land && visible) { running = true; requestAnimationFrame(frame); } };
  function fly(to) {
    view.lon = ((view.lon + 540) % 360) - 180;
    if (calm) { view = { ...to }; draw(); return; }
    from = { ...view }; goal = to; clock = 0; run();
  }
  places.forEach(p => p.el.addEventListener("toggle", () => {
    if (p.el.open) { picked = p; fly({ lon: p.lon, lat: p.lat, zoom: 2.6 }); }
    else if (picked === p) { picked = null; fly({ ...HOME, lon: p.lon }); }
  }));
  // Drag to turn the globe. Once it has been turned by hand it stays where it is left.
    canvas.addEventListener("pointerdown", e => {
    if (e.button) return;
    hold = { x: e.clientX, y: e.clientY, lon: view.lon, lat: view.lat }; moved = false;
  });
  canvas.addEventListener("pointermove", e => {
    if (!hold) return;
    const dx = e.clientX - hold.x, dy = e.clientY - hold.y;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    if (!moved) { moved = still = true; goal = null; canvas.setPointerCapture(e.pointerId); canvas.classList.add("held"); hold = { x: e.clientX, y: e.clientY, lon: view.lon, lat: view.lat }; return; }
    const turn = 1 / (R * view.zoom * rad);
    view.lon = hold.lon - dx * turn; view.lat = Math.max(-75, Math.min(75, hold.lat + dy * turn));
    draw();
  });
  for (const name of ["pointerup", "pointercancel"]) canvas.addEventListener(name, () => { hold = null; canvas.classList.remove("held"); });
  canvas.addEventListener("click", e => {
    if (moved) { moved = false; return; }
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, near = 24;
    for (const p of places) if (p.at) { const d = Math.hypot(p.at[0] - x, p.at[1] - y); if (d < near) { near = d; best = p; } }
    if (best) { best.el.open = true; best.el.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }); }
  });
  const fit = () => {
    const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height; R = Math.min(W, H) * .46; canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); draw();
  };
  let asked = false;
  new IntersectionObserver(async ([e]) => {
    visible = e.isIntersecting;
    if (visible && !asked) { asked = true; land = await (await fetch("/data/world.json")).json(); new ResizeObserver(fit).observe(canvas); }
    run();
  }, { rootMargin: "200px" }).observe(box);
})();
