// Small behaviors shared by every page: the menu, the videos, and the
// publication search. Pages still work with scripts turned off.

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- Menu on small screens ----
const menu = document.querySelector(".menu");
menu.addEventListener("click", () => {
  const open = document.documentElement.classList.toggle("open");
  menu.setAttribute("aria-expanded", open);
  menu.textContent = open ? "Close" : "Menu";
});
addEventListener("keydown", e => {
  if (e.key === "Escape" && document.documentElement.classList.contains("open")) { menu.click(); menu.focus(); }
});

// ---- Videos: load near the screen, play only while visible ----
const videos = document.querySelectorAll("video[data-wide]");
const watch = new IntersectionObserver(entries => {
  for (const { target: v, isIntersecting } of entries) {
    if (!isIntersecting) { v.pause(); continue; }
    if (calm) continue;
    if (!v.src) v.src = innerWidth <= 700 ? v.dataset.tall : v.dataset.wide;
    v.play().catch(() => {});
  }
}, { rootMargin: "100px" });
videos.forEach(v => {
  v.addEventListener("playing", () => v.classList.add("on"));
  watch.observe(v);
});

// ---- Publications: search ----
const tools = document.querySelector(".tools");
if (tools) {
  tools.hidden = false;
  const plain = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const papers = [...document.querySelectorAll(".pub")].map(el => ({ el, text: plain(el.textContent + " " + el.dataset.year + " " + el.dataset.animals) }));

  const find = tools.querySelector("input[type=search]"), clear = tools.querySelector(".clear");
  const asked = new URLSearchParams(location.search);
  find.value = asked.get("q") || "";

  const show = () => {
    const words = plain(find.value).split(/\s+/).filter(Boolean);
    let n = 0;
    for (const { el, text } of papers) {
      const ok = words.every(w => text.includes(w));
      el.hidden = !ok; n += ok;
    }
    document.querySelectorAll(".year").forEach(y => { y.hidden = !y.querySelector(".pub:not([hidden])"); });
    tools.querySelector("[role=status]").textContent = `${n} paper${n === 1 ? "" : "s"}`;
    document.querySelector(".none").hidden = n > 0;
    const query = new URLSearchParams();
    if (find.value) query.set("q", find.value);

    clear.hidden = !query.toString();
    history.replaceState(null, "", query.toString() ? "?" + query : location.pathname);
  };
  find.addEventListener("input", show);
  clear.addEventListener("click", () => { find.value = ""; show(); find.focus(); });
  show();
}
document.addEventListener("click", async e => {
  const b = e.target.closest(".copy");
  if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.cite); b.textContent = "Copied"; }
  catch { b.textContent = "Copy failed"; }
  setTimeout(() => { b.textContent = "Copy citation"; }, 1600);
});

// Arrows for the row of news on the Home page. The row also scrolls by swipe.
document.querySelectorAll(".slide").forEach(row => {
  const head = row.previousElementSibling, arrows = document.createElement("div");
  arrows.className = "arrows";
  arrows.innerHTML = '<button type="button" aria-label="Earlier news">←</button><button type="button" aria-label="Later news">→</button>';
  head.insertBefore(arrows, head.lastElementChild);
  const [back, next] = arrows.querySelectorAll("button");
  const page = () => row.clientWidth + parseFloat(getComputedStyle(row).columnGap);
  const update = () => {
    back.disabled = row.scrollLeft < 4;
    next.disabled = row.scrollLeft + row.clientWidth > row.scrollWidth - 4;
  };
  back.addEventListener("click", () => row.scrollBy({ left: -page(), behavior: calm ? "auto" : "smooth" }));
  next.addEventListener("click", () => row.scrollBy({ left: page(), behavior: calm ? "auto" : "smooth" }));
  row.addEventListener("scroll", update, { passive: true });
  update();
});


// Embedded maps sit under a cover so scrolling the page does not zoom or pan
// them. Clicking the cover hands the map the mouse or finger; moving off the
// map, or scrolling it out of view, puts the cover back.
document.querySelectorAll(".guard").forEach(box => {
  const cover = box.querySelector(".guard-cover");
  if (matchMedia("(hover: none)").matches) cover.firstElementChild.textContent = "Tap to use the map";
  cover.addEventListener("click", () => { cover.hidden = true; });
  box.addEventListener("mouseleave", () => { cover.hidden = false; });
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) cover.hidden = false; }).observe(box);
});
