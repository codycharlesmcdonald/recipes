/* Credit drawing: the small helpers every page uses to build its elements, and the score chart.
   Text only ever goes in as text (never as markup), and nothing here writes a style attribute: the page's
   Content-Security-Policy refuses those. Sizes and positions are SVG attributes or classes; the one moving
   thing, the chart's tooltip, is placed through the style object, which the policy allows. */
(function () {
  "use strict";

  const C = window.Credit.core;
  const SVG_NS = "http://www.w3.org/2000/svg";

  // el("p", { class: "note" }, "Some words", childElement). A string child is added as text.
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const a in attrs || {}) {
      const v = attrs[a];
      if (v === false || v === null || v === undefined) continue;
      n.setAttribute(a, v === true ? "" : String(v));
    }
    for (const k of kids) {
      if (k === null || k === undefined || k === false) continue;
      n.appendChild(typeof k === "string" || typeof k === "number" ? document.createTextNode(String(k)) : k);
    }
    return n;
  }

  function svgEl(name, attrs, parent) {
    const n = document.createElementNS(SVG_NS, name);
    for (const a in attrs || {}) n.setAttribute(a, attrs[a]);
    if (parent) parent.appendChild(n);
    return n;
  }

  // One of the symbols at the top of index.html, as a small inline icon.
  function icon(name) {
    const svg = svgEl("svg", { class: "ic", "aria-hidden": "true" });
    svgEl("use", { href: "#i-" + name }, svg);
    return svg;
  }

  // A button with an icon and words. kind is the look: primary, solid, tinted, link or danger.
  function button(kind, iconName, words, attrs) {
    const b = el("button", Object.assign({ type: "button", class: kind }, attrs || {}));
    if (iconName) b.appendChild(icon(iconName));
    b.appendChild(el("span", null, words));
    return b;
  }

  // ---------- words for days ----------

  const fmt = opts => new Intl.DateTimeFormat(undefined, opts);
  const F = {
    long: fmt({ month: "long", day: "numeric", year: "numeric" }),
    medium: fmt({ month: "short", day: "numeric", year: "numeric" }),
    monthDay: fmt({ month: "short", day: "numeric" }),
    month: fmt({ month: "short" })
  };
  const longDay = key => F.long.format(C.dateOf(key));
  const mediumDay = key => F.medium.format(C.dateOf(key));
  // the year is left off a day in the current year
  const shortDay = key => (key.slice(0, 4) === C.today().slice(0, 4) ? F.monthDay : F.medium).format(C.dateOf(key));

  // ---------- the score chart ----------
  // series: [{ key, label, cls, points: [{ date, value }] }], oldest point first. One line for each series, a dot
  // at every score, the value written at the end of each line (for up to four lines). Colour says the bureau
  // and the dash pattern says the model; both come from the series' classes in style.css.

  const MAX_END_LABELS = 4;
  const DENSE_GAP = 18;

  // The line sample used in the legend and the tooltip, so a series looks the same wherever it is named.
  function key(cls) {
    const svg = svgEl("svg", { class: "key-line series " + cls, width: 22, height: 10, viewBox: "0 0 22 10", "aria-hidden": "true" });
    svgEl("line", { x1: 1, y1: 5, x2: 21, y2: 5, class: "s-line" }, svg);
    svgEl("circle", { cx: 11, cy: 5, r: 3, class: "s-dot" }, svg);
    return svg;
  }

  // The score axis: lines every 50 (every 100 on a wide spread), with a little room above and below the scores.
  function scoreScale(min, max) {
    let lo = Math.floor((min - 10) / 50) * 50, hi = Math.ceil((max + 10) / 50) * 50;
    if (hi - lo < 100) hi = lo + 100;
    let step = 50;
    if (hi - lo > 300) {
      step = 100;
      lo = Math.floor(lo / 100) * 100;
      hi = Math.ceil(hi / 100) * 100;
    }
    return { lo, hi, step };
  }

  // Labels along the bottom: the first of each month, thinned to fit, counted back from the newest so the latest
  // month always carries one. The year is written on the first label and wherever it changes.
  function timeTicks(start, end, room) {
    const months = [];
    const s = C.dateOf(start);
    let d = new Date(s.getFullYear(), s.getMonth() + (s.getDate() === 1 ? 0 : 1), 1, 12);
    for (; C.keyOf(d) <= end; d = new Date(d.getFullYear(), d.getMonth() + 1, 1, 12)) months.push(C.keyOf(d));
    if (months.length < 2) {
      return [{ key: start, label: F.monthDay.format(C.dateOf(start)) }, { key: end, label: F.monthDay.format(C.dateOf(end)) }];
    }
    const every = Math.max(1, Math.ceil((months.length * 56) / room));
    const picked = months.filter((m, i) => (months.length - 1 - i) % every === 0);
    let year = null;
    return picked.map(k => {
      const dt = C.dateOf(k);
      const y = dt.getFullYear();
      const label = F.month.format(dt) + (y !== year ? " ’" + String(y).slice(2) : "");
      year = y;
      return { key: k, label };
    });
  }

  function lineChart(host, o) {
    host.textContent = "";
    const W = Math.max(280, Math.round(host.clientWidth || 340));
    const PH = W >= 700 ? 250 : 190, TOP = 14, BOTTOM = 26, LEFT = 34, RIGHT = 40;
    const H = TOP + PH + BOTTOM;
    const plotW = W - LEFT - RIGHT;
    const span = Math.max(1, C.daysBetween(o.start, o.end));
    const x = day => LEFT + (C.daysBetween(o.start, day) / span) * plotW;

    let min = Infinity, max = -Infinity;
    for (const s of o.series) for (const p of s.points) { min = Math.min(min, p.value); max = Math.max(max, p.value); }
    const sc = scoreScale(min, max);
    const y = v => TOP + PH - ((v - sc.lo) / (sc.hi - sc.lo)) * PH;

    const svg = svgEl("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": o.label, tabindex: "0" }, host);

    for (let v = sc.lo; v <= sc.hi; v += sc.step) {
      const yy = Math.round(y(v)) + 0.5;
      svgEl("line", { x1: LEFT, x2: W - RIGHT, y1: yy, y2: yy, class: v === sc.lo ? "baseline" : "grid" }, svg);
      svgEl("text", { x: LEFT - 8, y: yy + 4, "text-anchor": "end" }, svg).textContent = String(v);
    }

    for (const t of timeTicks(o.start, o.end, plotW)) {
      const w = t.label.length * 6.2;
      let tx = x(t.key), anchor = "middle";
      if (tx + w / 2 > W) { tx = W - 1; anchor = "end"; }
      else if (tx - w / 2 < 0) { tx = 1; anchor = "start"; }
      svgEl("text", { x: tx, y: H - 8, "text-anchor": anchor }, svg).textContent = t.label;
    }

    const cross = svgEl("line", { x1: 0, x2: 0, y1: TOP, y2: TOP + PH, class: "cross", visibility: "hidden" }, svg);

    const dots = [];
    const ends = [];
    for (const s of o.series) {
      const g = svgEl("g", { class: "series " + s.cls }, svg);
      if (s.points.length > 1) {
        svgEl("path", { d: s.points.map((p, i) => (i ? "L" : "M") + x(p.date).toFixed(1) + "," + y(p.value).toFixed(1)).join(""), class: "s-line" }, g);
      }
      // When the scores sit closer together than a dot is wide, the dots would bury the line. The line then
      // carries the run, with a dot on the newest score and on whichever day is being read.
      const n = s.points.length;
      if (n > 2 && (x(s.points[n - 1].date) - x(s.points[0].date)) / (n - 1) < DENSE_GAP) g.classList.add("dense");
      s.points.forEach((p, i) => {
        dots.push({ date: p.date, node: svgEl("circle", { cx: x(p.date).toFixed(1), cy: y(p.value).toFixed(1), r: 4, class: "s-dot" + (i === n - 1 ? " newest" : "") }, g) });
      });
      const lastPoint = s.points[s.points.length - 1];
      ends.push({ x: x(lastPoint.date) + 9, y: y(lastPoint.value) + 4, text: String(lastPoint.value) });
    }

    // the newest value at the end of each line; labels that would sit on top of each other are moved apart
    if (ends.length <= MAX_END_LABELS) {
      ends.sort((a, b) => a.y - b.y);
      for (let i = 1; i < ends.length; i++) {
        for (let j = 0; j < i; j++) {
          if (Math.abs(ends[i].x - ends[j].x) < 30 && ends[i].y - ends[j].y < 13) ends[i].y = ends[j].y + 13;
        }
      }
      for (const e of ends) svgEl("text", { x: e.x.toFixed(1), y: e.y.toFixed(1), class: "end-label" }, svg).textContent = e.text;
    }

    // hover and touch: a crosshair that snaps to the nearest day with a score, and one tooltip with every score that day
    const days = Array.from(new Set(dots.map(d => d.date))).sort();
    const hit = svgEl("rect", { x: 0, y: 0, width: W, height: H, class: "hit" }, svg);
    const tip = el("div", { class: "tip", hidden: true });
    host.appendChild(tip);
    let at = -1;

    function show(i) {
      i = Math.max(0, Math.min(days.length - 1, i));
      at = i;
      const day = days[i], cx = x(day);
      cross.setAttribute("x1", cx);
      cross.setAttribute("x2", cx);
      cross.setAttribute("visibility", "visible");
      for (const d of dots) d.node.classList.toggle("on", d.date === day);
      tip.textContent = "";
      tip.appendChild(el("p", { class: "tip-title" }, day === o.today ? "Today, " + shortDay(day) : mediumDay(day)));
      for (const s of o.series) {
        const here = s.points.filter(p => p.date === day);
        if (!here.length) continue;
        tip.appendChild(el("p", { class: "tip-row" }, key(s.cls), el("strong", null, String(here[here.length - 1].value)), " " + s.label));
      }
      tip.hidden = false;
      const tw = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(W - tw, cx - tw / 2)) + "px";
    }

    function hide() {
      at = -1;
      cross.setAttribute("visibility", "hidden");
      for (const d of dots) d.node.classList.remove("on");
      tip.hidden = true;
    }

    function nearest(ev) {
      const px = ev.clientX - svg.getBoundingClientRect().left;
      let best = 0, gap = Infinity;
      days.forEach((day, i) => {
        const g = Math.abs(x(day) - px);
        if (g < gap) { gap = g; best = i; }
      });
      return best;
    }

    hit.addEventListener("pointerdown", ev => show(nearest(ev)));
    hit.addEventListener("pointermove", ev => { if (ev.pointerType === "mouse" || ev.buttons) show(nearest(ev)); });
    hit.addEventListener("pointerleave", ev => { if (ev.pointerType === "mouse") hide(); });
    svg.addEventListener("focus", () => { if (svg.matches(":focus-visible") && at < 0) show(days.length - 1); });
    svg.addEventListener("blur", hide);
    svg.addEventListener("keydown", ev => {
      if (ev.key === "ArrowLeft") show(at < 0 ? days.length - 1 : at - 1);
      else if (ev.key === "ArrowRight") show(at < 0 ? days.length - 1 : at + 1);
      else if (ev.key === "Escape") hide();
      else return;
      ev.preventDefault();
    });
    return { host, hide, show, days };
  }

  window.Credit.draw = { el, svgEl, icon, button, F, longDay, mediumDay, shortDay, key, scoreScale, timeTicks, lineChart };
})();
