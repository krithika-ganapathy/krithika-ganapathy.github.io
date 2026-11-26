/*
 * The map. Reads window.UNIVERSE (js/universe-data.js) and draws it three ways:
 * clusters (a force layout), a timeline (real dates) and a table.
 * SVG rather than canvas: at about 45 nodes it stays fast, and each piece of work
 * can be a real focusable element.
 */
(function () {
  "use strict";
  var DATA = window.UNIVERSE;
  var d3 = window.d3;
  var plot = document.getElementById("plot");
  if (!DATA) return;

  var SVG_NS = "http://www.w3.org/2000/svg";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* ---------- Data model ---------- */

  var clusterById = {};
  DATA.clusters.forEach(function (c) { clusterById[c.id] = c; });
  var methodById = {};
  DATA.methods.forEach(function (m) { methodById[m.id] = m; });
  var workById = {};
  DATA.work.forEach(function (w) { workById[w.id] = w; });

  function monthIndex(s) {
    var parts = s.split("-");
    return Number(parts[0]) * 12 + Number(parts[1]) - 1;
  }
  function nowIndex() {
    var d = new Date();
    return d.getFullYear() * 12 + d.getMonth();
  }
  function formatMonth(s) {
    var parts = s.split("-");
    return MONTHS[Number(parts[1]) - 1] + " " + parts[0];
  }
  function when(w) {
    if (w.when) return w.when;
    return formatMonth(w.start) + " to " + (w.end ? formatMonth(w.end) : "present");
  }
  function worksUsing(methodId) {
    return DATA.work.filter(function (w) { return w.uses.indexOf(methodId) !== -1; });
  }
  function domainsOf(w) { return [w.cluster].concat(w.also); }

  function el(tag, attrs, parent) {
    var node = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(node);
    return node;
  }

  /* ---------- Small graphs on each case, built from the same data ---------- */

  function renderFans() {
    document.querySelectorAll("[data-graph]").forEach(function (holder) {
      var work = workById[holder.dataset.graph];
      if (!work) return;
      var rowH = 26;
      var n = work.uses.length;
      var h = Math.max(n * rowH + 8, 56);
      var svg = el("svg", { viewBox: "0 0 420 " + h, class: "fan", "aria-hidden": "true" });
      var cy = h / 2;
      work.uses.forEach(function (id, i) {
        var m = methodById[id];
        var y = (h - n * rowH) / 2 + rowH * (i + 0.5);
        var hue = "c-" + (m.home || "shared");
        el("path", { d: "M18 " + cy + " C 80 " + cy + ", 70 " + y + ", 130 " + y, class: "fan__edge " + hue }, svg);
        el("circle", { cx: 130, cy: y, r: 4, class: "fan__method " + hue }, svg);
        var t = el("text", { x: 144, y: y + 4.5, class: "fan__label" }, svg);
        t.textContent = m.name;
      });
      el("circle", { cx: 18, cy: cy, r: 9, class: "fan__work c-" + work.cluster + (work.sky ? " is-sky" : "") }, svg);
      holder.parentNode.insertBefore(svg, holder);
      holder.classList.add("has-fan");
    });
  }

  /* ---------- The table: the accessible read of the map ---------- */

  function renderTable() {
    var body = document.getElementById("map-table-body");
    if (!body) return;
    DATA.work.forEach(function (w) {
      var row = document.createElement("tr");
      var name = document.createElement("th");
      name.scope = "row";
      var link = document.createElement("a");
      link.href = w.href;
      link.textContent = w.name;
      name.appendChild(link);
      row.appendChild(name);
      [
        domainsOf(w).map(function (id) { return clusterById[id].short; }).join(", "),
        when(w),
        w.uses.map(function (id) { return methodById[id].name; }).join(", ")
      ].forEach(function (text) {
        var cell = document.createElement("td");
        cell.textContent = text;
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
  }

  renderFans();
  renderTable();

  if (!plot || !d3) return;

  /* ---------- Graph model ---------- */

  var nodes = DATA.work.map(function (w) {
    return { id: w.id, type: "work", cluster: w.cluster, label: w.short, title: w.name, r: 8 + w.uses.length * 1.6, data: w };
  }).concat(DATA.methods.map(function (m) {
    return { id: m.id, type: "method", cluster: m.home, label: m.name, title: m.name, r: 3.5, data: m };
  }));
  var nodeById = {};
  nodes.forEach(function (n) { nodeById[n.id] = n; });

  var links = [];
  DATA.work.forEach(function (w) {
    w.uses.forEach(function (m) {
      links.push({ source: w.id, target: m, workId: w.id, methodId: m, cross: methodById[m].home !== w.cluster, cluster: w.cluster });
    });
  });

  var state = { cluster: null, method: null, focus: null, pinned: null, view: "clusters", first: true };
  var dom = {
    hero: document.getElementById("map"),
    tip: document.getElementById("plot-tip"),
    inspector: document.getElementById("inspector"),
    inspectorBody: document.getElementById("inspector-body"),
    status: document.getElementById("plot-status"),
    legend: document.getElementById("plot-legend"),
    select: document.getElementById("plot-method"),
    table: document.getElementById("plot-table"),
    text: document.querySelector(".hero-text"),
    controls: document.querySelector(".plot-controls"),
    tools: document.querySelector(".plot-tools")
  };
  var size = { w: 0, h: 0, compact: false };
  var svg, viewport, nodeSel = {}, edgeSel = [], zoomBehavior, svgD3;
  var currentZoom = { k: 1, x: 0, y: 0 };
  var autoPanned = false;

  /* ---------- Layout: clusters ---------- */

  function anchors() {
    if (size.compact) {
      return {
        commercial: [0.5, 0.42], experiment: [0.26, 0.15], ml: [0.76, 0.15],
        research: [0.28, 0.84], story: [0.74, 0.78], shared: [0.5, 0.2]
      };
    }
    return {
      commercial: [0.62, 0.34], experiment: [0.28, 0.27], ml: [0.875, 0.27],
      research: [0.58, 0.63], story: [0.87, 0.625], shared: [0.42, 0.13]
    };
  }

  function relativeRect(node, pad) {
    if (!node || node.offsetParent === null) return null;
    var host = plot.getBoundingClientRect();
    var r = node.getBoundingClientRect();
    return { x0: r.left - host.left - pad, x1: r.right - host.left + pad, y0: r.top - host.top - pad, y1: r.bottom - host.top + pad };
  }

  function exclusionRects() {
    if (size.compact) return [];
    return [relativeRect(dom.text, 36), relativeRect(dom.controls, 30), relativeRect(dom.tools, 44)].filter(Boolean);
  }

  function pushOut(n, rect) {
    if (n.x < rect.x0 || n.x > rect.x1 || n.y < rect.y0 || n.y > rect.y1) return;
    var left = n.x - rect.x0, right = rect.x1 - n.x, up = n.y - rect.y0, down = rect.y1 - n.y;
    var least = Math.min(left, right, up, down);
    if (least === right) n.x = rect.x1; else if (least === up) n.y = rect.y0; else if (least === left) n.x = rect.x0; else n.y = rect.y1;
  }

  function solveClusters() {
    var a = anchors();
    var rects = exclusionRects();
    var top = size.compact ? 28 : 30;
    var pad = 20;
    function anchorOf(n) {
      var p = a[n.cluster || "shared"];
      var c = { x: p[0] * size.w, y: p[1] * size.h };
      if (n.type !== "work") return c;
      /* Work spreads on a ring around its cluster's centre, so each point keeps room for its label. */
      var peers = nodes.filter(function (m) { return m.type === "work" && m.cluster === n.cluster; });
      var big = n.cluster === "commercial";
      var mid = n.cluster === "research";
      var rx = size.w * (size.compact ? (big ? 0.3 : 0.17) : (big ? 0.13 : mid ? 0.115 : 0.085));
      var ry = size.h * (size.compact ? (big ? 0.12 : 0.07) : (big ? 0.145 : mid ? 0.115 : 0.1));
      var turn = -Math.PI / 2 + 0.6 + peers.indexOf(n) * (2 * Math.PI / peers.length);
      return { x: c.x + Math.cos(turn) * rx, y: c.y + Math.sin(turn) * ry };
    }

    nodes.forEach(function (n, i) {
      var p = anchorOf(n);
      var angle = i * 2.399963, radius = 8 + 7 * Math.sqrt(i);
      n.x = p.x + Math.cos(angle) * radius;
      n.y = p.y + Math.sin(angle) * radius;
      n.vx = n.vy = 0;
    });

    var scale = size.compact ? 0.62 : 1;
    var simLinks = links.map(function (l) { return Object.assign({}, l); });
    var sim = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(simLinks).id(function (d) { return d.id; })
        .distance(function (l) { return (l.cross ? 130 : 70) * scale; })
        .strength(function (l) { return l.cross ? 0.05 : 0.22; }))
      .force("charge", d3.forceManyBody().strength(function (d) { return (d.type === "work" ? -300 : -90) * scale; }))
      .force("collide", d3.forceCollide(function (d) { return (d.type === "work" ? d.r + 30 : 16) * scale; }).iterations(2))
      .force("x", d3.forceX(function (d) { return anchorOf(d).x; }).strength(function (d) { return d.type === "work" ? 0.55 : 0.07; }))
      .force("y", d3.forceY(function (d) { return anchorOf(d).y; }).strength(function (d) { return d.type === "work" ? 0.55 : 0.08; }))
      .stop();

    function constrain() {
      nodes.forEach(function (n) {
        rects.forEach(function (r) { pushOut(n, r); });
        n.x = Math.max(pad, Math.min(size.w - pad, n.x));
        n.y = Math.max(top, Math.min(size.h - pad, n.y));
      });
    }
    for (var i = 0; i < 340; i++) { sim.tick(); constrain(); }
    nodes.forEach(function (n) { n.cx = n.x; n.cy = n.y; });
  }

  /* ---------- Layout: timeline ---------- */

  var timeline = {};

  function solveTimeline() {
    var rows = DATA.work.slice().sort(function (a, b) {
      var order = DATA.clusters.findIndex(function (c) { return c.id === a.cluster; }) - DATA.clusters.findIndex(function (c) { return c.id === b.cluster; });
      return order || monthIndex(a.start) - monthIndex(b.start);
    });
    var textRect = exclusionRects()[0];
    var labelW = size.compact ? 0 : 190;
    var x0 = (textRect ? textRect.x1 : 20) + labelW;
    var x1 = size.w - (size.compact ? 24 : 48);
    var rects = exclusionRects();
    var controls = rects[1];
    var y0 = rects[2] ? rects[2].y1 + 34 : 44;
    var y1 = (controls ? controls.y0 : size.h) - 34;
    var rowH = (y1 - y0) / rows.length;
    var t0 = monthIndex("2023-01");
    var t1 = nowIndex() + 1;
    function x(t) { return x0 + (t - t0) / (t1 - t0) * (x1 - x0); }

    timeline = { x: x, y0: y0, y1: y1, x0: x0, x1: x1, rows: [], years: [] };
    for (var year = 2023; year * 12 <= t1; year++) timeline.years.push({ year: year, x: x(year * 12) });
    rows.forEach(function (w, i) {
      var y = y0 + rowH * (i + 0.5);
      var n = nodeById[w.id];
      n.tx = x(monthIndex(w.start));
      n.ty = y;
      timeline.rows.push({
        id: w.id, cluster: w.cluster, y: y,
        x0: n.tx, x1: w.end ? x(monthIndex(w.end)) : x(nowIndex())
      });
    });
    nodes.forEach(function (n) {
      if (n.type !== "method") return;
      n.tx = n.cx; n.ty = n.cy;
    });
  }

  /* ---------- Drawing ---------- */

  function convexHull(points) {
    var p = points.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    if (p.length < 3) return p;
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lower = [], upper = [];
    p.forEach(function (q) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
      lower.push(q);
    });
    p.slice().reverse().forEach(function (q) {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
      upper.push(q);
    });
    lower.pop(); upper.pop();
    return lower.concat(upper);
  }

  function edgePath(a, b) {
    var mx = (a.cx + b.cx) / 2, my = (a.cy + b.cy) / 2;
    var dx = b.cx - a.cx, dy = b.cy - a.cy;
    var bend = 0.12;
    return "M" + a.cx.toFixed(1) + " " + a.cy.toFixed(1) + " Q" + (mx - dy * bend).toFixed(1) + " " + (my + dx * bend).toFixed(1) + " " + b.cx.toFixed(1) + " " + b.cy.toFixed(1);
  }

  function setNodeTransform(n, x, y) {
    nodeSel[n.id].style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
  }

  function draw() {
    plot.querySelectorAll("svg").forEach(function (s) { s.remove(); });
    svg = el("svg", {
      class: "plot-svg", width: size.w, height: size.h, viewBox: "0 0 " + size.w + " " + size.h,
      role: "group", "aria-label": "Map of Krithika Ganapathy's work, grouped by domain. Every item is also listed in the table below the map."
    });
    plot.appendChild(svg);

    var defs = el("defs", {}, svg);
    var pattern = el("pattern", { id: "plot-grid", width: 96, height: 96, patternUnits: "userSpaceOnUse" }, defs);
    el("path", { d: "M44 48h8M48 44v8", class: "plot-grid__mark" }, pattern);

    viewport = el("g", { class: "viewport" }, svg);
    el("rect", { x: -size.w, y: -size.h, width: size.w * 3, height: size.h * 3, fill: "url(#plot-grid)", class: "layer-clusters" }, viewport);

    var hulls = el("g", { class: "layer-clusters", "aria-hidden": "true" }, viewport);
    DATA.clusters.forEach(function (c) {
      var pts = nodes.filter(function (n) { return n.cluster === c.id; }).map(function (n) { return [n.cx, n.cy]; });
      var hull = convexHull(pts);
      var d = "M" + hull.map(function (p) { return p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("L") + "Z";
      el("path", { d: d, class: "hull c-" + c.id, "data-cluster": c.id }, hulls);
      var topPoint = pts.reduce(function (acc, p) { return p[1] < acc[1] ? p : acc; }, pts[0]);
      var midX = pts.reduce(function (acc, p) { return acc + p[0]; }, 0) / pts.length;
      var label = el("text", {
        x: Math.max(70, Math.min(size.w - 70, midX)),
        y: Math.max(20, topPoint[1] - 26),
        class: "cluster-label", "data-cluster": c.id
      }, hulls);
      label.textContent = size.compact ? c.short : c.name;
    });

    var general = nodes.filter(function (n) { return n.type === "method" && !n.cluster; });
    var generalLabel = el("text", {
      x: general.reduce(function (acc, n) { return acc + n.cx; }, 0) / general.length,
      y: Math.max(16, Math.min.apply(null, general.map(function (n) { return n.cy; })) - 18),
      class: "cluster-label cluster-label--general"
    }, hulls);
    generalLabel.textContent = "General tools";

    var axis = el("g", { class: "layer-timeline", "aria-hidden": "true" }, viewport);
    timeline.years.forEach(function (y) {
      if (y.x < timeline.x0 - 1) return;
      el("line", { x1: y.x, x2: y.x, y1: timeline.y0 - 14, y2: timeline.y1 + 6, class: "axis-line" }, axis);
      var t = el("text", { x: y.x, y: timeline.y0 - 22, class: "axis-label" }, axis);
      t.textContent = y.year;
    });
    timeline.rows.forEach(function (r) {
      el("line", { x1: r.x0, x2: Math.max(r.x1, r.x0 + 4), y1: r.y, y2: r.y, class: "bar c-" + r.cluster, "data-work": r.id }, axis);
    });

    var edges = el("g", { class: "layer-clusters edges", "aria-hidden": "true" }, viewport);
    edgeSel = links.map(function (l) {
      var path = el("path", { d: edgePath(nodeById[l.workId], nodeById[l.methodId]), class: "edge c-" + l.cluster }, edges);
      return { path: path, link: l };
    });

    var nodesLayer = el("g", { class: "nodes" }, viewport);
    nodeSel = {};
    nodes.slice().sort(function (a, b) { return a.type === b.type ? 0 : a.type === "method" ? -1 : 1; }).forEach(function (n, i) {
      var hue = "c-" + (n.cluster || "shared");
      var g = el("g", { class: "node node--" + n.type + (n.data.key && !size.compact ? " is-key" : "") + " " + hue, "data-id": n.id }, nodesLayer);
      g.style.setProperty("--i", i);
      if (n.type === "work") {
        g.setAttribute("tabindex", "0");
        g.setAttribute("role", "button");
        g.setAttribute("aria-label", n.title + ", " + clusterById[n.cluster].name + ", " + when(n.data) + ". Open details.");
        el("circle", { r: n.r + 12, class: "node__hit" }, g);
        el("circle", { r: n.r, class: "node__mark" + (n.data.sky ? " is-sky" : "") }, g);
      } else {
        g.setAttribute("aria-hidden", "true");
        el("circle", { r: 10, class: "node__hit" }, g);
        el("rect", { x: -3.5, y: -3.5, width: 7, height: 7, transform: "rotate(45)", class: "node__mark" }, g);
      }
      var label = el("text", { class: "node__label", x: n.r + 7, y: 4 }, g);
      label.textContent = n.label;
      nodeSel[n.id] = g;
      bindNode(g, n);
    });

    placeLabels();
    positionNodes(state.first && !reduceMotion.matches, true);
    bindZoom();
    state.first = false;
  }

  /* Greedy label placement: try right, left, above, below; first spot free of other labels and nodes wins. */
  function placeLabels() {
    var placed = exclusionRects().slice();
    svg.querySelectorAll(".cluster-label").forEach(function (t) {
      var r = t.getBBox();
      placed.push({ x0: r.x - 4, x1: r.x + r.width + 4, y0: r.y - 2, y1: r.y + r.height + 2 });
    });
    var marks = nodes.map(function (n) { return { x0: n.cx - n.r, x1: n.cx + n.r, y0: n.cy - n.r, y1: n.cy + n.r, id: n.id }; });
    function hits(box, id) {
      return placed.some(function (b) { return overlaps(box, b); }) ||
        marks.some(function (m) { return m.id !== id && overlaps(box, m); });
    }
    function overlaps(a, b) { return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0; }
    var order = nodes.filter(function (n) { return n.type === "work" || (n.data.key && !size.compact); }).sort(function (a, b) { return (a.type === b.type ? 0 : a.type === "work" ? -1 : 1) || b.r - a.r; });
    order.forEach(function (n) {
      var text = nodeSel[n.id].querySelector(".node__label");
      var w = text.getComputedTextLength() + 6;
      var h = 18;
      var gap = n.r + 6;
      var options = [
        { x: gap, y: 4, anchor: "start", box: [n.cx + gap, n.cy - h / 2, w, h] },
        { x: -gap, y: 4, anchor: "end", box: [n.cx - gap - w, n.cy - h / 2, w, h] },
        { x: 0, y: -gap - 2, anchor: "middle", box: [n.cx - w / 2, n.cy - gap - h, w, h] },
        { x: 0, y: gap + 12, anchor: "middle", box: [n.cx - w / 2, n.cy + gap, w, h] },
        { x: gap - 4, y: -gap, anchor: "start", box: [n.cx + gap - 4, n.cy - gap - h + 2, w, h] },
        { x: gap - 4, y: gap + 10, anchor: "start", box: [n.cx + gap - 4, n.cy + gap - 4, w, h] },
        { x: -gap + 4, y: -gap, anchor: "end", box: [n.cx - gap + 4 - w, n.cy - gap - h + 2, w, h] },
        { x: -gap + 4, y: gap + 10, anchor: "end", box: [n.cx - gap + 4 - w, n.cy + gap - 4, w, h] }
      ].map(function (o) {
        o.rect = { x0: o.box[0], y0: o.box[1], x1: o.box[0] + o.box[2], y1: o.box[1] + o.box[3] };
        o.fits = o.rect.x0 > 6 && o.rect.x1 < size.w - 6;
        return o;
      });
      var choice = options.filter(function (o) { return o.fits && !hits(o.rect, n.id); })[0];
      function clashes(o) { return placed.filter(function (b) { return overlaps(o.rect, b); }).length; }
      var fallback = options.filter(function (o) { return o.fits; }).sort(function (x, y) { return clashes(x) - clashes(y); })[0] || options[0];
      var use = choice || fallback;
      text.setAttribute("x", use.x);
      text.setAttribute("y", use.y);
      text.setAttribute("text-anchor", use.anchor);
      n.labelCluster = { x: use.x, y: use.y, anchor: use.anchor };
      /* On a phone, a label with no free spot waits for a tap rather than sitting on another. */
      var waits = !choice && (size.compact || n.type === "method");
      text.classList.toggle("is-crowded", waits);
      if (!waits) placed.push(use.rect);
    });
    nodes.filter(function (n) { return n.type === "method" && (!n.data.key || size.compact); }).forEach(function (n) {
      var text = nodeSel[n.id].querySelector(".node__label");
      var left = n.cx > size.w * 0.7;
      text.setAttribute("x", left ? -9 : 9);
      text.setAttribute("text-anchor", left ? "end" : "start");
    });
  }

  function positionNodes(animateIn, instant) {
    var timelineOn = state.view === "timeline";
    nodes.forEach(function (n) {
      var g = nodeSel[n.id];
      var x = timelineOn ? n.tx : n.cx;
      var y = timelineOn ? n.ty : n.cy;
      if (animateIn) {
        var a = anchors()[n.cluster || "shared"];
        g.classList.add("no-transition");
        g.style.opacity = "0";
        setNodeTransform(n, a[0] * size.w, a[1] * size.h);
      } else {
        if (instant) g.classList.add("no-transition");
        setNodeTransform(n, x, y);
      }
      if (n.type === "work") {
        var text = g.querySelector(".node__label");
        if (timelineOn) {
          if (size.compact) {
            text.setAttribute("x", 0); text.setAttribute("y", -n.r - 5); text.setAttribute("text-anchor", n.tx > size.w * 0.55 ? "end" : "start");
          } else {
            text.setAttribute("x", -n.r - 7); text.setAttribute("y", 4); text.setAttribute("text-anchor", "end");
          }
          text.classList.add("is-timeline");
        } else if (n.labelCluster) {
          text.setAttribute("x", n.labelCluster.x); text.setAttribute("y", n.labelCluster.y); text.setAttribute("text-anchor", n.labelCluster.anchor);
          text.classList.remove("is-timeline");
        }
      }
    });
    if (animateIn) {
      /* One settle from each cluster's centre, on first paint only. */
      svg.getBoundingClientRect();
      window.requestAnimationFrame(function () {
        nodes.forEach(function (n) {
          var g = nodeSel[n.id];
          g.classList.remove("no-transition");
          g.style.opacity = "";
          setNodeTransform(n, n.cx, n.cy);
        });
      });
    }
    if (instant && !animateIn) {
      svg.getBoundingClientRect();
      nodes.forEach(function (n) { nodeSel[n.id].classList.remove("no-transition"); });
    }
    plot.classList.toggle("is-timeline", timelineOn);
  }

  /* ---------- Highlighting and filtering ---------- */

  function matchedWork() {
    return DATA.work.filter(function (w) {
      var okCluster = !state.cluster || domainsOf(w).indexOf(state.cluster) !== -1;
      var okMethod = !state.method || w.uses.indexOf(state.method) !== -1;
      return okCluster && okMethod;
    });
  }

  function applyHighlight() {
    var filtering = state.cluster || state.method;
    var matched = matchedWork();
    var matchedIds = {};
    matched.forEach(function (w) { matchedIds[w.id] = true; });
    var focus = state.focus || state.pinned;
    var on = null, labels = {};

    if (focus) {
      on = {}; on[focus] = true; labels[focus] = true;
      var n = nodeById[focus];
      if (n.type === "work") n.data.uses.forEach(function (m) { on[m] = true; labels[m] = true; });
      else worksUsing(focus).forEach(function (w) { on[w.id] = true; });
    } else if (filtering) {
      on = {};
      matched.forEach(function (w) {
        on[w.id] = true;
        if (!state.method) w.uses.forEach(function (m) { on[m] = true; });
      });
      if (state.method) { on[state.method] = true; labels[state.method] = true; }
    }

    nodes.forEach(function (node) {
      var g = nodeSel[node.id];
      if (!g) return;
      g.classList.toggle("is-dim", !!on && !on[node.id]);
      g.classList.toggle("is-on", !!on && !!on[node.id]);
      g.classList.toggle("show-label", !!labels[node.id]);
      g.classList.toggle("is-focus", node.id === focus);
    });
    edgeSel.forEach(function (e) {
      var l = e.link;
      var active = !!on && (focus ? (l.workId === focus || l.methodId === focus) : (matchedIds[l.workId] && (!state.method || l.methodId === state.method)));
      e.path.classList.toggle("is-on", active);
      e.path.classList.toggle("is-dim", !!on && !active);
    });
    plot.querySelectorAll(".bar").forEach(function (bar) {
      var id = bar.getAttribute("data-work");
      bar.classList.toggle("is-dim", !!on && !on[id]);
    });
    plot.querySelectorAll(".hull, .cluster-label").forEach(function (h) {
      var c = h.getAttribute("data-cluster");
      h.classList.toggle("is-dim", !!state.cluster && state.cluster !== c);
    });

    if (dom.status) {
      dom.status.textContent = filtering
        ? matched.length + " of " + DATA.work.length + " pieces of work match"
        : DATA.work.length + " pieces of work, " + DATA.methods.length + " methods and tools";
    }
  }

  /* ---------- Tooltip and inspector ---------- */

  function showTip(n, event) {
    if (!dom.tip) return;
    var summary = n.type === "work" ? n.data.summary : "Used in " + worksUsing(n.id).length + (worksUsing(n.id).length === 1 ? " piece" : " pieces") + " of work.";
    dom.tip.textContent = "";
    var strong = document.createElement("strong");
    strong.textContent = n.title;
    var line = document.createElement("span");
    line.textContent = summary;
    dom.tip.appendChild(strong);
    dom.tip.appendChild(line);
    dom.tip.hidden = false;
    moveTip(n, event);
  }

  function moveTip(n, event) {
    var host = plot.getBoundingClientRect();
    var x, y;
    if (event && event.clientX) {
      x = event.clientX - host.left; y = event.clientY - host.top;
    } else {
      var r = nodeSel[n.id].getBoundingClientRect();
      x = r.left + r.width / 2 - host.left; y = r.top - host.top;
    }
    var tw = dom.tip.offsetWidth, th = dom.tip.offsetHeight;
    var left = x + 16 + tw > size.w - 8 ? x - tw - 16 : x + 16;
    var top = y + 16 + th > size.h - 8 ? y - th - 16 : y + 16;
    dom.tip.style.transform = "translate(" + Math.max(8, left).toFixed(0) + "px," + Math.max(8, top).toFixed(0) + "px)";
  }

  function hideTip() { if (dom.tip) dom.tip.hidden = true; }

  function chip(label, hueClass, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "inspector__chip";
    var mark = document.createElement("span");
    mark.className = "swatch " + hueClass;
    mark.setAttribute("aria-hidden", "true");
    b.appendChild(mark);
    b.appendChild(document.createTextNode(label));
    b.addEventListener("click", onClick);
    return b;
  }

  var lastFocus = null;

  function openInspector(id, moveFocus) {
    var n = nodeById[id];
    if (!n || !dom.inspector) return;
    hideTip();
    state.pinned = id;
    var body = dom.inspectorBody;
    body.textContent = "";

    var title = document.createElement("h2");
    title.className = "inspector__title";
    title.id = "inspector-title";
    title.textContent = n.title;
    body.appendChild(title);

    var meta = document.createElement("p");
    meta.className = "inspector__meta";
    var list = document.createElement("div");
    list.className = "inspector__chips";

    if (n.type === "work") {
      meta.textContent = n.data.org + ", " + when(n.data);
      body.appendChild(meta);
      var summary = document.createElement("p");
      summary.className = "inspector__summary";
      summary.textContent = n.data.summary;
      body.appendChild(summary);
      var domains = document.createElement("p");
      domains.className = "inspector__meta";
      domains.textContent = domainsOf(n.data).map(function (c) { return clusterById[c].name; }).join(", ");
      body.appendChild(domains);
      n.data.uses.forEach(function (m) {
        list.appendChild(chip(methodById[m].name, "c-" + (methodById[m].home || "shared"), function () { openInspector(m, true); }));
      });
      body.appendChild(list);
      var link = document.createElement("a");
      link.className = "btn btn--quiet inspector__link";
      link.href = n.data.href;
      link.textContent = n.data.href.indexOf("experience") === 0 ? "Read the role" : "Read more";
      body.appendChild(link);
    } else {
      var count = worksUsing(id).length;
      meta.textContent = "Used in " + count + (count === 1 ? " piece" : " pieces") + " of work";
      body.appendChild(meta);
      worksUsing(id).forEach(function (w) {
        list.appendChild(chip(w.name, "c-" + w.cluster, function () { openInspector(w.id, true); }));
      });
      body.appendChild(list);
    }

    dom.inspector.hidden = false;
    applyHighlight();
    panClearOfInspector(id);
    if (moveFocus) {
      if (!dom.inspector.contains(document.activeElement)) lastFocus = document.activeElement;
      dom.inspector.focus({ preventScroll: true });
    }
  }

  /* The panel sits over the right of the map, so slide the map until the selection clears it. */
  function panClearOfInspector(id) {
    if (size.compact || state.view !== "clusters") return;
    var n = nodeById[id];
    var group = [n].concat(n.type === "work" ? n.data.uses.map(function (m) { return nodeById[m]; }) : worksUsing(id).map(function (w) { return nodeById[w.id]; }));
    var panelLeft = dom.inspector.getBoundingClientRect().left - plot.getBoundingClientRect().left;
    var right = Math.max.apply(null, group.map(function (g) { return g.cx * currentZoom.k + currentZoom.x; }));
    var overlap = right + 32 - panelLeft;
    if (overlap <= 0) return;
    var target = reduceMotion.matches ? svgD3 : svgD3.transition().duration(420);
    zoomBehavior.translateBy(target, -overlap / currentZoom.k, 0);
    autoPanned = true;
  }

  function closeInspector() {
    if (!dom.inspector || dom.inspector.hidden) return;
    dom.inspector.hidden = true;
    state.pinned = null;
    if (autoPanned) { autoPanned = false; resetZoom(); }
    applyHighlight();
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }

  function bindNode(g, n) {
    g.addEventListener("pointerenter", function (e) {
      if (e.pointerType === "touch") return;
      state.focus = n.id; applyHighlight(); showTip(n, e);
    });
    g.addEventListener("pointermove", function (e) { if (!dom.tip.hidden) moveTip(n, e); });
    g.addEventListener("pointerleave", function () { state.focus = null; applyHighlight(); hideTip(); });
    g.addEventListener("click", function () { openInspector(n.id, false); });
    if (n.type === "work") {
      g.addEventListener("focus", function () { state.focus = n.id; applyHighlight(); });
      g.addEventListener("blur", function () { state.focus = null; applyHighlight(); });
      g.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); lastFocus = g; openInspector(n.id, true); }
      });
    }
  }

  /* ---------- Zoom and pan ---------- */

  function bindZoom() {
    svgD3 = d3.select(svg);
    zoomBehavior = d3.zoom()
      .scaleExtent([0.6, 4])
      /* Keep the page scrolling: the wheel zooms only with ctrl or cmd, one finger scrolls, two fingers zoom. */
      .filter(function (event) {
        if (event.type === "wheel") return event.ctrlKey || event.metaKey;
        if (event.type === "touchstart" || event.type === "touchmove") return event.touches.length >= 2;
        return !event.button;
      })
      .on("zoom", function (event) {
        currentZoom = event.transform;
        viewport.setAttribute("transform", event.transform.toString());
        plot.classList.toggle("is-zoomed", event.transform.k > 1.5);
      });
    svgD3.call(zoomBehavior).on("dblclick.zoom", null);
  }

  function zoomBy(factor) {
    var target = reduceMotion.matches ? svgD3 : svgD3.transition().duration(320);
    zoomBehavior.scaleBy(target, factor);
  }

  function resetZoom() {
    var target = reduceMotion.matches ? svgD3 : svgD3.transition().duration(420);
    zoomBehavior.transform(target, d3.zoomIdentity);
  }

  /* ---------- Controls ---------- */

  function setPressed(container, activeValue) {
    container.querySelectorAll("button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.value === activeValue));
    });
  }

  function buildControls() {
    DATA.clusters.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "legend-item";
      b.dataset.value = c.id;
      b.setAttribute("aria-pressed", "false");
      var mark = document.createElement("span");
      mark.className = "swatch c-" + c.id;
      mark.setAttribute("aria-hidden", "true");
      b.appendChild(mark);
      b.appendChild(document.createTextNode(c.short));
      b.setAttribute("aria-label", "Filter to " + c.name);
      b.addEventListener("click", function () {
        state.cluster = state.cluster === c.id ? null : c.id;
        setPressed(dom.legend, state.cluster);
        applyHighlight();
      });
      dom.legend.appendChild(b);
    });

    DATA.clusters.concat([{ id: null, name: "General tools" }]).forEach(function (c) {
      var group = document.createElement("optgroup");
      group.label = c.name;
      DATA.methods.filter(function (m) { return m.home === c.id; }).forEach(function (m) {
        var o = document.createElement("option");
        o.value = m.id;
        o.textContent = m.name;
        group.appendChild(o);
      });
      dom.select.appendChild(group);
    });
    dom.select.addEventListener("change", function () {
      state.method = dom.select.value || null;
      applyHighlight();
    });

    document.querySelectorAll("[data-view]").forEach(function (b) {
      b.addEventListener("click", function () { setView(b.dataset.view); });
    });
    document.getElementById("zoom-in").addEventListener("click", function () { zoomBy(1.4); });
    document.getElementById("zoom-out").addEventListener("click", function () { zoomBy(1 / 1.4); });
    document.getElementById("zoom-reset").addEventListener("click", resetAll);
    document.getElementById("inspector-close").addEventListener("click", closeInspector);

    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeInspector(); });
    svgBackgroundClose();
  }

  function svgBackgroundClose() {
    plot.addEventListener("click", function (e) {
      if (e.target.closest && !e.target.closest(".node")) closeInspector();
    });
  }

  function setView(view) {
    state.view = view;
    dom.hero.classList.toggle("view-table", view === "table");
    dom.table.hidden = view !== "table";
    document.querySelectorAll("[data-view]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.view === view));
    });
    closeInspector();
    hideTip();
    resetZoom();
    if (view === "table") { dom.table.focus({ preventScroll: true }); return; }
    positionNodes(false);
  }

  function resetAll() {
    state.cluster = null;
    state.method = null;
    state.focus = null;
    dom.select.value = "";
    setPressed(dom.legend, null);
    closeInspector();
    if (state.view !== "clusters") setView("clusters"); else resetZoom();
    applyHighlight();
  }

  /* ---------- Lifecycle ---------- */

  function layoutAndDraw() {
    var r = plot.getBoundingClientRect();
    size.w = Math.round(r.width);
    size.h = Math.round(r.height);
    size.compact = window.matchMedia("(max-width: 75rem)").matches;
    if (!size.w || !size.h) return;
    var nodeScale = Math.max(1, Math.min(1.3, size.w / 1280));
    nodes.forEach(function (n) { if (n.type === "work") n.r = (8 + n.data.uses.length * 1.6) * nodeScale; });
    solveClusters();
    solveTimeline();
    draw();
    applyHighlight();
  }

  buildControls();
  /* The hero text box depends on the display face, so draw once it lands, or after a short wait. */
  var started = false;
  function start() {
    if (started) return;
    started = true;
    layoutAndDraw();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
  window.setTimeout(start, 900);
  var resizeTimer;
  window.addEventListener("resize", function () {
    /* Only a width change redraws, so a phone's collapsing address bar leaves the map alone. */
    if (!started || Math.round(plot.getBoundingClientRect().width) === size.w) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(layoutAndDraw, 180);
  });
})();
