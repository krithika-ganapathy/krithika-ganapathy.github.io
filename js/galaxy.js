/*
 * Krithika's World: the home page.
 * An entry screen, a warp into the sky, then a galaxy of constellations drawn from
 * window.UNIVERSE (js/universe-data.js). Bright stars are roles and projects; faint stars
 * are the methods and tools they use. The sky behind is a canvas; everything you can
 * touch is SVG, so every star is a real, focusable element.
 */
(function () {
  "use strict";
  var DATA = window.UNIVERSE;
  var d3 = window.d3;
  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var intro = document.getElementById("intro");
  var enterLink = document.getElementById("enter");
  var stage = document.getElementById("galaxy-stage");
  var canvas = document.getElementById("sky");
  if (!DATA || !d3 || !stage || !canvas) return;


  /* ================= The sky: a canvas of distant stars ================= */

  var ctx = canvas.getContext("2d");
  var field = [];
  (function seed() {
    var s = 20251103;
    function rand() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
    for (var i = 0; i < 720; i++) {
      var big = rand();
      field.push({ x: rand(), y: rand(), z: 0.25 + rand() * 0.75, r: big < 0.04 ? 1.5 : big < 0.25 ? 1 : 0.6, a: 0.2 + rand() * 0.6 });
    }
  })();
  var cam = { x: 0, y: 0, k: 1 };
  var warp = 0;
  var skyInk = getComputedStyle(root).getPropertyValue("--color-ink").trim();
  var skyQueued = false;

  function drawSky() {
    skyQueued = false;
    var w = canvas.clientWidth, h = canvas.clientHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = skyInk;
    ctx.strokeStyle = skyInk;
    var cx = w / 2, cy = h / 2;
    /* Distant stars drift a little with the camera, nearer ones more: a slow parallax tied to where you fly. */
    var zoomDrift = Math.log(cam.k || 1) * 0.12;
    field.forEach(function (st) {
      var px = ((st.x * w + cam.x * 0.04 * st.z) % w + w) % w;
      var py = ((st.y * h + cam.y * 0.04 * st.z) % h + h) % h;
      var spread = 1 + zoomDrift * st.z;
      px = cx + (px - cx) * spread;
      py = cy + (py - cy) * spread;
      ctx.globalAlpha = st.a;
      if (warp > 0) {
        var from = 1 + warp * warp * 2.2 * st.z, to = 1 + warp * warp * 3.4 * st.z;
        ctx.lineWidth = st.r;
        ctx.beginPath();
        ctx.moveTo(cx + (px - cx) * from, cy + (py - cy) * from);
        ctx.lineTo(cx + (px - cx) * to, cy + (py - cy) * to);
        ctx.stroke();
      } else {
        ctx.fillRect(px, py, st.r, st.r);
      }
    });
    ctx.globalAlpha = 1;
  }
  function queueSky() {
    if (skyQueued) return;
    skyQueued = true;
    window.requestAnimationFrame(drawSky);
  }
  window.addEventListener("resize", queueSky);
  drawSky();

  /* ================= The galaxy model ================= */

  /* Two sky layouts: wide screens spread the constellations across, tall phone screens stack them. */
  var LANDSCAPE = { w: 1600, h: 1060, c: {
    commercial: { x: 800, y: 470, r: 230 }, experiment: { x: 430, y: 250, r: 165 }, ml: { x: 1170, y: 245, r: 165 },
    research: { x: 420, y: 735, r: 165 }, story: { x: 1180, y: 735, r: 165 }, community: { x: 800, y: 905, r: 175 },
    shared: { x: 800, y: 470, r: 80 } } };
  var PORTRAIT = { w: 900, h: 1720, c: {
    commercial: { x: 450, y: 580, r: 230 }, experiment: { x: 240, y: 250, r: 150 }, ml: { x: 660, y: 250, r: 150 },
    research: { x: 240, y: 960, r: 150 }, story: { x: 660, y: 960, r: 150 }, community: { x: 450, y: 1330, r: 190 },
    shared: { x: 450, y: 580, r: 60 } } };
  var W, H, CENTRES, portrait = null;
  var bridges = [];
  function chooseLayout() {
    var tall = window.innerWidth < window.innerHeight * 0.9;
    if (tall === portrait) return false;
    portrait = tall;
    var L = tall ? PORTRAIT : LANDSCAPE;
    W = L.w; H = L.h; CENTRES = L.c;
    return true;
  }
  chooseLayout();
  var clusterById = {};
  DATA.clusters.forEach(function (c) { clusterById[c.id] = c; });
  var methodById = {};
  DATA.methods.forEach(function (m) { methodById[m.id] = m; });

  var stars = DATA.work.map(function (w) {
    return { id: w.id, type: "work", cluster: w.cluster, r: 4.6 + w.uses.length * 1.1, data: w };
  });
  var dust = DATA.methods.map(function (m) {
    return { id: m.id, type: "method", cluster: m.home || "shared", r: 1.8, data: m };
  });
  var bodies = stars.concat(dust);
  var byId = {};
  bodies.forEach(function (b) { byId[b.id] = b; });
  var links = [];
  DATA.work.forEach(function (w) { w.uses.forEach(function (m) { links.push({ source: w.id, target: m, work: w.id, method: m }); }); });

  function when(w) {
    if (w.when) return w.when;
    var M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    function f(s) { var p = s.split("-"); return M[Number(p[1]) - 1] + " " + p[0]; }
    return f(w.start) + " to " + (w.end ? f(w.end) : "present");
  }
  function worksUsing(mid) { return DATA.work.filter(function (w) { return w.uses.indexOf(mid) !== -1; }); }

  /* Place the stars once. Each constellation's bright stars sit on a loose ring around its centre;
     its methods settle inside, pulled by the lines to the work that uses them. Fixed seed, so the sky
     is the same every visit. */
  function place() {
    var groups = {};
    stars.forEach(function (s) { (groups[s.cluster] = groups[s.cluster] || []).push(s); });
    bodies.forEach(function (b, i) {
      var c = CENTRES[b.cluster];
      if (b.type === "work") {
        var peers = groups[b.cluster], k = peers.indexOf(b);
        var turn = -Math.PI / 2 + 0.5 + k * (2 * Math.PI / peers.length);
        var rr = c.r * (peers.length > 4 ? 0.86 : 0.7) * (k % 2 ? 0.8 : 1);
        b.tx = c.x + Math.cos(turn) * rr;
        b.ty = c.y + Math.sin(turn) * rr * 0.78;
      } else {
        var a = i * 2.399963;
        b.tx = c.x + Math.cos(a) * c.r * 0.35;
        b.ty = c.y + Math.sin(a) * c.r * 0.3;
      }
      b.x = b.tx; b.y = b.ty;
    });
    var sim = d3.forceSimulation(bodies)
      .force("link", d3.forceLink(links.map(function (l) { return Object.assign({}, l); })).id(function (d) { return d.id; }).distance(46).strength(function (l) {
        return byId[l.work].cluster === (methodById[l.method].home || "shared") ? 0.12 : 0;
      }))
      .force("charge", d3.forceManyBody().strength(function (d) { return d.type === "work" ? -60 : -14; }))
      .force("collide", d3.forceCollide(function (d) { return d.type === "work" ? 40 : 13; }).iterations(2))
      .force("x", d3.forceX(function (d) { return d.tx; }).strength(function (d) { return d.type === "work" ? 0.6 : 0.12; }))
      .force("y", d3.forceY(function (d) { return d.ty; }).strength(function (d) { return d.type === "work" ? 0.6 : 0.12; }))
      .stop();
    for (var i = 0; i < 300; i++) sim.tick();

    /* Transferable skills. A method used by work in more than one constellation moves to the middle of
       that work, so it sits between constellations and bridges them. General tools do the same. */
    bridges = [];
    dust.forEach(function (m) {
      var users = worksUsing(m.id).map(function (w) { return byId[w.id]; });
      var spread = {};
      users.forEach(function (u) { spread[u.cluster] = true; });
      m.bridge = Object.keys(spread).length > 1;
      m.spread = Object.keys(spread).length;
      if (m.bridge) bridges.push(m);
      if (users.length && (m.bridge || m.cluster === "shared")) {
        m.tx = users.reduce(function (a, u) { return a + u.x; }, 0) / users.length;
        m.ty = users.reduce(function (a, u) { return a + u.y; }, 0) / users.length;
        m.x = m.tx; m.y = m.ty;
      } else { m.tx = m.x; m.ty = m.y; }
    });
    stars.forEach(function (st) { st.fx = st.x; st.fy = st.y; });
    var settle = d3.forceSimulation(bodies)
      .force("collide", d3.forceCollide(function (d) { return d.type === "work" ? 34 : 15; }).iterations(2))
      .force("x", d3.forceX(function (d) { return d.tx; }).strength(0.3))
      .force("y", d3.forceY(function (d) { return d.ty; }).strength(0.3))
      .stop();
    for (var j = 0; j < 140; j++) settle.tick();
    stars.forEach(function (st) { st.fx = null; st.fy = null; });
  }
  place();

  /* Constellation lines: a minimum spanning tree over each constellation's bright stars,
     the shortest set of lines that joins them, as an astronomer would draw an asterism. */
  function spanningTree(pts) {
    if (pts.length < 2) return [];
    var inTree = [pts[0]], rest = pts.slice(1), edges = [];
    while (rest.length) {
      var best = null;
      inTree.forEach(function (a) {
        rest.forEach(function (b) {
          var d = (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
          if (!best || d < best.d) best = { a: a, b: b, d: d };
        });
      });
      edges.push([best.a, best.b]);
      inTree.push(best.b);
      rest.splice(rest.indexOf(best.b), 1);
    }
    return edges;
  }

  /* ================= Drawing ================= */

  var NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(n);
    return n;
  }

  var svg, world, groupEls = {}, starEls = {}, linkEls = [], labelEls = {};
  var state = { cluster: null, star: null, bridges: false };
  var dom = {
    card: document.getElementById("inspector"),
    cardBody: document.getElementById("inspector-body"),
    cardClose: document.getElementById("inspector-close"),
    chips: document.getElementById("hud-constellations"),
    status: document.getElementById("galaxy-status"),
    list: document.getElementById("galaxy-list"),
    listToggle: document.getElementById("list-toggle"),
    bridgeToggle: document.getElementById("bridge-toggle"),
  };

  function draw() {
    if (svg) svg.remove();
    groupEls = {}; starEls = {};
    svg = el("svg", { class: "galaxy-svg galaxy-chart", role: "group", "aria-label": "A galaxy of Krithika Ganapathy's work: six constellations of roles and projects. The list view holds the same items as a table." }, stage);
    world = el("g", { class: "world" }, svg);

    var linkLayer = el("g", { class: "links", "aria-hidden": "true" }, world);
    linkEls = links.map(function (l) {
      var a = byId[l.work], b = byId[l.method];
      var p = el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: "link c-" + a.cluster + (b.bridge && byId[l.work].cluster !== b.cluster ? " is-bridge" : "") }, linkLayer);
      return { el: p, link: l };
    });

    DATA.clusters.concat([{ id: "shared", name: "Toolkit" }]).forEach(function (c) {
      var g = el("g", { class: "constellation c-" + c.id, "data-cluster": c.id }, world);
      groupEls[c.id] = g;
      var own = stars.filter(function (s) { return s.cluster === c.id; });
      spanningTree(own).forEach(function (e) {
        el("line", { x1: e[0].x, y1: e[0].y, x2: e[1].x, y2: e[1].y, class: "constellation-line", "aria-hidden": "true" }, g);
      });
      if (c.id === "shared") return;
      var centre = CENTRES[c.id];
      var label = el("text", { x: centre.x, y: centre.y - centre.r * 0.92, class: "constellation-label", "aria-hidden": "true" }, g);
      label.textContent = portrait && c.short ? c.short : c.name;
      label.addEventListener("click", function (e) { e.stopPropagation(); focusCluster(c.id); });
    });

    bodies.slice().sort(function (a, b) { return a.type === b.type ? 0 : a.type === "method" ? -1 : 1; }).forEach(function (b) {
      var g = el("g", { class: (b.type === "work" ? "star" : "method") + (b.data.key ? " is-key" : "") + (b.bridge ? " is-bridge" : ""), transform: "translate(" + b.x.toFixed(1) + " " + b.y.toFixed(1) + ")", "data-id": b.id }, groupEls[b.cluster]);
      el("circle", { r: b.type === "work" ? 16 : 9, class: "hit" }, g);
      if (b.type === "work") {
        el("circle", { r: b.r * 3, class: "star__halo" }, g);
        if (b.data.uses.length >= 4) el("path", { d: "M" + -b.r * 3.4 + " 0H" + b.r * 3.4 + "M0 " + -b.r * 3.4 + "V" + b.r * 3.4, class: "star__spark" }, g);
        el("circle", { r: b.r, class: "star__core" }, g);
        g.setAttribute("tabindex", "0");
        g.setAttribute("role", "button");
        g.setAttribute("aria-label", b.data.name + ", " + clusterById[b.cluster].name + ", " + when(b.data) + ". Open its story.");
      } else {
        el("circle", { r: b.r, class: "method__core" }, g);
        g.setAttribute("aria-hidden", "true");
      }
      var right = b.x >= CENTRES[b.cluster].x;
      var t = el("text", { x: right ? b.r + 9 : -b.r - 9, y: 4, "text-anchor": right ? "start" : "end", class: b.type === "work" ? "star-label" : "method-label" }, g);
      t.textContent = b.type === "work" ? b.data.short : b.data.name;
      starEls[b.id] = g;
      bind(g, b);
    });

    svg.addEventListener("click", function (e) {
      if (e.target.closest(".star, .method, .constellation-label")) return;
      if (state.star) closeCard(); else if (state.cluster) showAll();
    });
    bindZoom();
  }

  /* ================= Camera ================= */

  var zoom, cur = d3.zoomIdentity, fitK = 1;

  function viewSize() { var r = stage.getBoundingClientRect(); return { w: r.width, h: r.height }; }
  function cardOffset() {
    /* The story card covers the right of the screen on wide layouts, so aim the camera left of centre. */
    return !dom.card.hidden && window.matchMedia("(min-width: 60.01rem)").matches ? dom.card.offsetWidth / 2 + 16 : 0;
  }
  function transformFor(x0, y0, x1, y1, pad) {
    var v = viewSize(), off = cardOffset();
    /* Keep clear of the constellation chips above and the status box and tools below. */
    var top = 64, bottom = portrait ? 140 : 90, h = Math.max(120, v.h - top - bottom);
    var k = Math.min((v.w - off * 2) / ((x1 - x0) * pad), h / ((y1 - y0) * pad));
    k = Math.max(0.2, Math.min(4.5, k));
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return d3.zoomIdentity.translate(v.w / 2 - off - cx * k, top + h / 2 - cy * k).scale(k);
  }
  function fitAll() { return transformFor(0, 30, W, H, 1.04); }
  function fly(t, duration) {
    var target = reduce.matches || !duration ? d3.select(svg) : d3.select(svg).transition().duration(duration);
    zoom.transform(target, t);
  }

  function bindZoom() {
    zoom = d3.zoom().scaleExtent([0.15, 6]).on("zoom", function (event) {
      cur = event.transform;
      world.setAttribute("transform", cur.toString());
      svg.style.setProperty("--k", cur.k.toFixed(3));
      svg.classList.toggle("is-close", cur.k > fitK * 1.8);
      cam.x = cur.x; cam.y = cur.y; cam.k = cur.k / fitK;
      queueSky();
    });
    d3.select(svg).call(zoom).on("dblclick.zoom", null);
  }

  /* ================= Focus: a constellation, a star ================= */

  function setChips() {
    dom.chips.querySelectorAll("button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.cluster === state.cluster));
    });
    if (dom.bridgeToggle) dom.bridgeToggle.setAttribute("aria-pressed", String(state.bridges));
  }

  function highlight() {
    var star = state.star ? byId[state.star] : null;
    var lit = {};
    var bridging = state.bridges && !star;
    if (star) {
      lit[star.id] = true;
      if (star.type === "work") star.data.uses.forEach(function (m) { lit[m] = true; });
      else worksUsing(star.id).forEach(function (w) { lit[w.id] = true; });
    } else if (bridging) {
      bridges.forEach(function (m) { lit[m.id] = true; worksUsing(m.id).forEach(function (w) { lit[w.id] = true; }); });
    } else if (bridging) {
      bridges.forEach(function (m) { lit[m.id] = true; worksUsing(m.id).forEach(function (w) { lit[w.id] = true; }); });
    } else if (bridging) {
      bridges.forEach(function (m) { lit[m.id] = true; worksUsing(m.id).forEach(function (w) { lit[w.id] = true; }); });
    }
    Object.keys(groupEls).forEach(function (id) {
      groupEls[id].classList.toggle("is-open", state.cluster === id);
    });
    svg.classList.toggle("has-focus", !!(state.cluster || star || bridging));
    Object.keys(starEls).forEach(function (id) {
      starEls[id].classList.toggle("is-lit", !!lit[id]);
      starEls[id].classList.toggle("is-dim", (!!star || bridging) && !lit[id]);
    });
    linkEls.forEach(function (l) {
      var isBridge = l.el.classList.contains("is-bridge");
      var on = star ? (l.link.work === star.id || l.link.method === star.id) : bridging ? isBridge : (state.cluster && byId[l.link.work].cluster === state.cluster);
      l.el.classList.toggle("is-on", !!on);
      l.el.classList.toggle("is-strong", (!!star || bridging) && !!on);
    });
    if (dom.status) {
      if (star) dom.status.textContent = star.type === "work" ? star.data.name : star.data.name + (star.bridge ? ", a transferable skill" : ", a method");
      else if (bridging) dom.status.textContent = bridges.length + " transferable skills link work across constellations: " + bridges.map(function (m) { return m.data.name; }).join(", ") + ".";
      else if (state.cluster) {
        var n = stars.filter(function (s) { return s.cluster === state.cluster; }).length;
        dom.status.textContent = clusterById[state.cluster].name + ": " + n + " stars. Select one to read its story.";
      } else dom.status.textContent = "Six constellations, " + stars.length + " stars, joined by " + bridges.length + " transferable skills. Choose a constellation, or select any star.";
    }
  }

  function boundsOf(list, pad) {
    var xs = list.map(function (b) { return b.x; }), ys = list.map(function (b) { return b.y; });
    return [Math.min.apply(null, xs) - pad, Math.min.apply(null, ys) - pad, Math.max.apply(null, xs) + pad, Math.max.apply(null, ys) + pad];
  }

  function focusCluster(id) {
    state.bridges = false;
    state.cluster = id;
    state.star = null;
    dom.card.hidden = true;
    setChips();
    highlight();
    var c = CENTRES[id];
    var b = boundsOf(bodies.filter(function (x) { return x.cluster === id; }), portrait ? 170 : 60);
    b[1] = Math.min(b[1], c.y - c.r - 10);
    fly(transformFor(b[0], b[1], b[2], b[3], 1.15), 1000);
  }

  function showAll() {
    state.bridges = false;
    state.cluster = null;
    state.star = null;
    dom.card.hidden = true;
    setChips();
    highlight();
    fly(fitAll(), 900);
  }

  var lastFocus = null;
  function chip(label, hue, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "inspector__chip";
    var m = document.createElement("span");
    m.className = "swatch c-" + hue;
    m.setAttribute("aria-hidden", "true");
    b.appendChild(m);
    b.appendChild(document.createTextNode(label));
    b.addEventListener("click", onClick);
    return b;
  }

  function openStar(id, fromKeyboard) {
    var b = byId[id];
    if (!b) return;
    state.star = id;
    state.bridges = false;
    state.cluster = b.type === "work" ? b.cluster : (b.cluster === "shared" ? null : b.cluster);
    setChips();
    var body = dom.cardBody;
    body.textContent = "";
    var h = document.createElement("h2");
    h.className = "inspector__title";
    h.id = "inspector-title";
    h.textContent = b.data.name;
    body.appendChild(h);
    var meta = document.createElement("p");
    meta.className = "inspector__meta";
    var list = document.createElement("div");
    list.className = "inspector__chips";
    if (b.type === "work") {
      meta.textContent = b.data.org + ", " + when(b.data);
      body.appendChild(meta);
      var p = document.createElement("p");
      p.className = "inspector__summary";
      p.textContent = b.data.summary;
      body.appendChild(p);
      var con = document.createElement("p");
      con.className = "inspector__meta";
      con.textContent = [b.cluster].concat(b.data.also).map(function (c) { return clusterById[c].name; }).join(", ");
      body.appendChild(con);
      b.data.uses.forEach(function (m) {
        list.appendChild(chip(methodById[m].name, methodById[m].home || "shared", function () { openStar(m, true); }));
      });
      body.appendChild(list);
      var a = document.createElement("a");
      a.className = "btn btn--quiet inspector__link";
      a.href = b.data.href;
      a.textContent = b.data.href.indexOf("experience") === 0 ? "See it on the timeline" : "Read the full story";
      body.appendChild(a);
    } else {
      var users = worksUsing(id);
      meta.textContent = (b.bridge ? "A transferable skill, used across " + b.spread + " constellations in " : "A method or tool, used in ") + users.length + (users.length === 1 ? " piece" : " pieces") + " of work";
      body.appendChild(meta);
      users.forEach(function (w) { list.appendChild(chip(w.name, w.cluster, function () { openStar(w.id, true); })); });
      body.appendChild(list);
    }
    dom.card.hidden = false;
    highlight();
    var group = [b].concat(b.type === "work" ? b.data.uses.map(function (m) { return byId[m]; }) : worksUsing(id).map(function (w) { return byId[w.id]; }));
    var bb = boundsOf(group, 70);
    fly(transformFor(bb[0], bb[1], bb[2], bb[3], 1.1), 900);
    if (fromKeyboard) {
      if (!dom.card.contains(document.activeElement)) lastFocus = document.activeElement;
      dom.card.focus({ preventScroll: true });
    }
  }

  function closeCard() {
    if (dom.card.hidden) return;
    dom.card.hidden = true;
    state.star = null;
    highlight();
    if (state.cluster) focusCluster(state.cluster);
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }

  function bind(g, b) {
    g.addEventListener("click", function (e) { e.stopPropagation(); openStar(b.id, false); });
    if (b.type === "work") {
      g.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); lastFocus = g; openStar(b.id, true); }
      });
    }
  }

  /* ================= Controls ================= */

  function buildChips() {
    DATA.clusters.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "legend-item";
      b.dataset.cluster = c.id;
      b.setAttribute("aria-pressed", "false");
      var m = document.createElement("span");
      m.className = "swatch c-" + c.id;
      m.setAttribute("aria-hidden", "true");
      b.appendChild(m);
      b.appendChild(document.createTextNode(c.short));
      b.setAttribute("aria-label", "Fly to " + c.name);
      b.addEventListener("click", function () { if (state.cluster === c.id && !state.star) showAll(); else focusCluster(c.id); });
      dom.chips.appendChild(b);
    });
  }

  function buildHud() {
    buildChips();
    document.getElementById("zoom-in").addEventListener("click", function () { zoom.scaleBy(reduce.matches ? d3.select(svg) : d3.select(svg).transition().duration(300), 1.4); });
    document.getElementById("zoom-out").addEventListener("click", function () { zoom.scaleBy(reduce.matches ? d3.select(svg) : d3.select(svg).transition().duration(300), 1 / 1.4); });
    document.getElementById("zoom-reset").addEventListener("click", showAll);
    dom.bridgeToggle.addEventListener("click", function () {
      var on = !state.bridges;
      showAll();
      state.bridges = on;
      setChips();
      highlight();
    });
    dom.cardClose.addEventListener("click", closeCard);
    dom.listToggle.addEventListener("click", function () {
      var open = dom.list.hidden;
      dom.list.hidden = !open;
      dom.listToggle.setAttribute("aria-pressed", String(open));
      stage.classList.toggle("is-listing", open);
      if (open) { dom.card.hidden = true; dom.list.focus({ preventScroll: true }); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !root.classList.contains("entered")) return;
      if (!dom.list.hidden) { dom.listToggle.click(); dom.listToggle.focus(); }
      else if (state.star) closeCard();
      else if (state.cluster || state.bridges) showAll();
    });
  }

  /* ================= Entering ================= */

  var drawn = false;
  function showGalaxy(arriving) {
    root.classList.add("entered");
    if (intro) intro.hidden = true;
    if (!drawn) { draw(); buildHud(); drawn = true; }
    fitK = fitAll().k;
    highlight();
    if (arriving && !reduce.matches) {
      /* The camera starts far out and pulls in: the second half of the zoom the warp began. */
      var end = fitAll(), v = viewSize();
      var far = d3.zoomIdentity.translate(v.w / 2 - (W / 2) * end.k * 0.3, v.h / 2 - (H / 2) * end.k * 0.3).scale(end.k * 0.3);
      fly(far, 0);
      fly(end, 1300);
    } else {
      fly(fitAll(), 0);
    }
    var heading = document.getElementById("galaxy-title");
    if (heading) heading.focus({ preventScroll: true });
  }

  function enter(event) {
    if (event) event.preventDefault();
    if (history.replaceState) history.replaceState(null, "", "#galaxy");
    if (reduce.matches || !intro) { showGalaxy(false); return; }
    intro.classList.add("is-leaving");
    var t0 = performance.now(), dur = 1100;
    function step(now) {
      var p = Math.min(1, (now - t0) / dur);
      warp = p;
      drawSky();
      if (p < 1) window.requestAnimationFrame(step);
      else { warp = 0; showGalaxy(true); drawSky(); }
    }
    window.requestAnimationFrame(step);
  }

  if (enterLink) enterLink.addEventListener("click", enter);
  if (root.classList.contains("entered")) showGalaxy(false);

  window.addEventListener("resize", function () {
    if (!drawn) return;
    if (chooseLayout()) {
      /* The screen turned between wide and tall: rebuild the sky in the other layout. */
      place();
      draw();
      dom.chips.textContent = "";
      state.cluster = null; state.star = null; dom.card.hidden = true;
      buildChips();
      highlight();
    }
    fitK = fitAll().k;
    if (!state.cluster && !state.star) fly(fitAll(), 0);
  });
})();
