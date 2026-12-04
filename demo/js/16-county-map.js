  // ---------- County map and breakdown ----------
  var SVGNS = "http://www.w3.org/2000/svg", mapNote = "", mapByRate = false;
  var COUNTY_BOX = null;
  function countyBox(name, d) {
    if (!COUNTY_BOX) {
      COUNTY_BOX = {};
      IN_COUNTIES.forEach(function (c) {
        var nums = c[1].match(/-?\d+(?:\.\d+)?/g) || [], minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (var i = 0; i < nums.length; i += 2) {
          var x = +nums[i], y = +nums[i + 1];
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
        COUNTY_BOX[c[0]] = { w: maxX - minX, h: maxY - minY };
      });
    }
    return COUNTY_BOX[name] || { w: 0, h: 0 };
  }
  function svgEl(tag, attrs, text) { var e = document.createElementNS(SVGNS, tag); for (var a in attrs) e.setAttribute(a, attrs[a]); if (text != null) e.textContent = text; return e; }
  function pickCounty(name, byKey) {
    mapNote = "";
    $("fCounty").value = $("fCounty").value === name ? "" : name;
    renderDashboard();
    if (byKey) {
      var back = $("inMap").querySelector('path[data-county="' + name + '"]');
      if (back) back.focus();
    }
  }
  function showOnMap(name) {
    mapNote = "";
    $("fCounty").value = name;
    showDtab("overview");
    renderDashboard();
    var onMap = null;
    $("inMap").querySelectorAll("path[data-county]").forEach(function (p) { if (p.getAttribute("data-county") === name) onMap = p; });
    var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var panel = $("mapPanel"), lead = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    var low = !!onMap && onMap.getBoundingClientRect().bottom - panel.getBoundingClientRect().top + lead + 16 > window.innerHeight;
    (low ? onMap : panel).scrollIntoView({ behavior: calm ? "auto" : "smooth", block: low ? "center" : "start" });
    (onMap || $("mapTitle")).focus({ preventScroll: true });
  }
  function focusVisible(e) { try { return e.matches(":focus-visible"); } catch (x) { return true; } }

  $("mapBySeg").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-v]"); if (!b) return;
    mapByRate = b.getAttribute("data-v") === "share";
    renderMap();
  });
  function tryMapJump() {
    var val = ($("mapSearch").value || "").trim().toLowerCase();
    if (!val) return;
    var hit = curCounties.filter(function (c) { return isCounty(c) && c.toLowerCase() === val; })[0];
    if (hit) {
      $("mapSearch").value = "";
      mapNote = "";
      $("fCounty").value = hit;
      renderDashboard();
      var p = $("inMap").querySelector('path[data-county="' + hit + '"]');
      if (p) p.focus({ preventScroll: true });
    }
  }
  $("mapSearch").addEventListener("change", tryMapJump);
  $("mapSearch").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); tryMapJump(); } });

  function buildMapBuckets(vals, byRate) {
    var STEPS = [20, 38, 56, 74, 92];
    var pos = vals.filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
    if (!pos.length) return { cuts: [byRate ? 0.01 : 1], shades: [STEPS[0]], labels: [byRate ? "0%" : "0"] };
    var hasZero = vals.some(function (v) { return v <= 0; });
    var raw = [];
    if (pos.length < STEPS.length) {
      var mx = pos[pos.length - 1];
      for (var i = 0; i < STEPS.length; i++) raw.push(mx * (i + 1) / STEPS.length);
    } else {
      for (var b = 1; b <= STEPS.length; b++) {
        raw.push(pos[Math.min(pos.length - 1, Math.ceil(b / STEPS.length * pos.length) - 1)]);
      }
    }
    var cuts = [];
    raw.forEach(function (v) {
      var rounded = byRate ? Math.max(0.01, Math.round(v * 100) / 100) : Math.max(1, Math.round(v));
      if (!cuts.length || rounded > cuts[cuts.length - 1]) cuts.push(rounded);
    });
    var shades = cuts.map(function (_, i) {
      return cuts.length === 1 ? STEPS[2] : STEPS[Math.round(i * (STEPS.length - 1) / (cuts.length - 1))];
    });
    var labels = cuts.map(function (hi, i) {
      if (byRate) {
        var loP = i === 0 ? (hasZero ? 0 : Math.max(1, Math.round(pos[0] * 100))) : Math.round(cuts[i - 1] * 100) + 1;
        var hiP = Math.round(hi * 100);
        return loP >= hiP ? hiP + "%" : loP + "\u2013" + hiP + "%";
      }
      var loN = i === 0 ? (hasZero ? 0 : 1) : cuts[i - 1] + 1;
      return loN >= hi ? hi.toLocaleString() : loN.toLocaleString() + "\u2013" + hi.toLocaleString();
    });
    return { cuts: cuts, shades: shades, labels: labels };
  }

  function renderMap() {
    var all = filtered(true), sel = $("fCounty").value, tagFilter = $("fTag").value, counts = {};
    all.forEach(function (r) { counts[r.county] = (counts[r.county] || 0) + 1; });
    var sent = curHasSubs ? sentCounts(filtered(true, true), function (r) { return r.county; }, tagFilter) : {};
    var hasData = {}; curCounties.forEach(function (c) { hasData[c] = true; });
    var byRate = curHasSubs && mapByRate;

    $("mapBySeg").hidden = !curHasSubs;
    $("mapBySeg").querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", (x.getAttribute("data-v") === "share") === byRate ? "true" : "false"); });

    var dl = $("countyDatalist"); dl.innerHTML = "";
    curCounties.filter(isCounty).slice().sort().forEach(function (c) { dl.appendChild(el("option", { value: c })); });

    function value(c) { return byRate ? (sent[c] && sent[c].n ? sent[c].f / sent[c].n : 0) : counts[c] || 0; }
    function shown(c) { return byRate ? share(sent[c]) : String(counts[c] || 0); }

    var activeVals = curCounties.filter(isCounty).map(value);
    var buckets = buildMapBuckets(activeVals, byRate);
    function step(v) {
      if (v <= 0) return 0;
      var cmp = byRate ? Math.round(v * 100) / 100 : Math.round(v);
      for (var i = 0; i < buckets.cuts.length; i++) if (cmp <= buckets.cuts[i]) return i;
      return buckets.cuts.length - 1;
    }

    var noData = dataMode === "sample" ? "no data (not in sample)" : "no data";
    var hoverTextDefault = sel ? sel + " County selected. Hover or focus another county to inspect." : "Hover or focus a county to inspect it.";
    $("mapHover").textContent = hoverTextDefault;

    var svg = $("inMap"); svg.innerHTML = "";
    var top = null, labels = [];
    var hover = svgEl("path", { "class": "hover-line", "aria-hidden": "true" }), hoverP = null, focusP = null;
    function paintHover() {
      var p = hoverP || focusP;
      if (!p || p.classList.contains("sel")) { hover.removeAttribute("d"); return; }
      hover.setAttribute("d", p.getAttribute("d"));
    }
    IN_COUNTIES.forEach(function (c) {
      var name = c[0], pilot = !!hasData[name], v = counts[name] || 0;
      var path = svgEl("path", { d: c[1], "class": pilot ? "pilot" + (name === sel ? " sel" : "") : "none" });
      var readout = pilot
        ? name + " County \u00b7 " + v.toLocaleString() + " sent back" + (curHasSubs && sent[name] ? " (" + share(sent[name]) + " of " + sent[name].n.toLocaleString() + " filings)" : "")
        : name + " County \u00b7 " + noData;
      if (pilot) {
        var st = step(value(name)), shade = buckets.shades[st];
        path.style.fill = "color-mix(in srgb, var(--accent) " + shade + "%, var(--surface))";
        path.setAttribute("tabindex", "0"); path.setAttribute("role", "button"); path.setAttribute("data-county", name);
        path.setAttribute("aria-pressed", name === sel ? "true" : "false");
        path.setAttribute("aria-label", name + " County, " + v + " filings sent back" + (curHasSubs ? ", " + share(sent[name]) + " of filings were sent back" : ""));
        path.addEventListener("click", function () { pickCounty(name); });
        path.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickCounty(name, true); } });
        path.addEventListener("mouseenter", function () { hoverP = path; paintHover(); $("mapHover").textContent = readout; });
        path.addEventListener("mouseleave", function () { hoverP = null; paintHover(); $("mapHover").textContent = hoverTextDefault; });
        path.addEventListener("focus", function () { focusP = focusVisible(path) ? path : null; paintHover(); $("mapHover").textContent = readout; });
        path.addEventListener("blur", function () { focusP = null; paintHover(); $("mapHover").textContent = hoverTextDefault; });
        var box = countyBox(name, c[1]);
        if ((box.w >= 24 && box.h >= 20) || name === sel) {
          labels.push(svgEl("text", { x: c[2], y: c[3], "class": shade < 56 ? "dark" : "" }, shown(name)));
        }
      } else {
        path.addEventListener("mouseenter", function () { $("mapHover").textContent = readout; });
        path.addEventListener("mouseleave", function () { $("mapHover").textContent = hoverTextDefault; });
        path.addEventListener("click", function () { mapNote = name; renderCountyPanel(all, counts, sent); });
      }
      path.appendChild(svgEl("title", {}, readout));
      if (name === sel) top = path; else svg.appendChild(path);
    });
    if (top) svg.appendChild(top);
    svg.appendChild(hover);
    labels.forEach(function (t) { svg.appendChild(t); });

    var lg = $("mapLegend"); lg.innerHTML = "";
    buckets.shades.forEach(function (pc, i) {
      var sp = el("span"), b = el("i", { "class": "box" }); b.style.background = "color-mix(in srgb, var(--accent) " + pc + "%, var(--surface))";
      sp.appendChild(b); sp.appendChild(document.createTextNode(buckets.labels[i])); lg.appendChild(sp);
    });
    var nd = el("span"); nd.appendChild(el("i", { "class": "box none" })); nd.appendChild(document.createTextNode(noData)); lg.appendChild(nd);
    $("inMap").setAttribute("aria-label", "Map of Indiana's 92 counties, shaded by " + (byRate ? "share of filings sent back" : "filings sent back"));
    var unmatched = dataMode === "sample" ? 0 : curCounties.filter(function (c) { return !isCounty(c); }).length;
    var activeCount = curCounties.filter(isCounty).length;
    $("mapHint").textContent = "County lines from the US Census Bureau (public domain). " + (dataMode === "sample"
      ? "The made-up sample covers " + activeCount + " of 92 counties; " + (92 - activeCount) + " have no data. Quantile shading keeps rural and urban courts distinct."
      : "Counties are found by name in your county or court column." + (unmatched ? " " + unmatched + (unmatched === 1 ? " value was" : " values were") + " not an Indiana county, so " + (unmatched === 1 ? "it shows" : "they show") + " in the tables but not on the map." : ""));
    renderCountyPanel(all, counts, sent);
  }

  function renderCountyPanel(all, counts, sent) {
    sent = sent || {};
    var box = $("countyPanel"); box.innerHTML = "";
    var sel = $("fCounty").value, sample = dataMode === "sample", tagFilter = $("fTag").value;
    if (mapNote) {
      box.appendChild(el("h3", null, mapNote + " County"));
      box.appendChild(el("p", { "class": "hint" }, sample ? "Intentionally left unpopulated in the sample so the no-data state stays visible." : "Your rows have no filings from this county."));
      var back = el("button", { type: "button", "class": "linkish" }, sel ? "Back to " + sel : (sample ? "Back to all " + COUNTIES.length + " counties" : "Back to all counties"));
      back.addEventListener("click", function () { mapNote = ""; renderCountyPanel(all, counts, sent); });
      box.appendChild(back);
      return;
    }
    var rs = sel ? all.filter(function (r) { return r.county === sel; }) : all;
    var head = el("div");
    head.appendChild(el("h3", null, sel ? sel + (isCounty(sel) ? " County" : "") : (sample ? "All " + COUNTIES.length + " sample counties" : "All counties in your rows")));
    var subMeta = sel && sample && regionOf(sel) ? regionOf(sel) + " Indiana \u00b7 " + tierOf(sel) + " court \u00b7 " : "";
    head.appendChild(el("p", { "class": "hint" }, subMeta + (sel ? "Click it again, or another county, to change." : "Click a county to see its own breakdown.")));
    box.appendChild(head);
    var n = el("div");
    n.appendChild(el("div", { "class": "big" }, rs.length.toLocaleString()));
    var sc = { n: 0, f: 0 }, stSc = { n: 0, f: 0 };
    Object.keys(sent).forEach(function (c) { stSc.n += sent[c].n; stSc.f += sent[c].f; });
    if (curHasSubs) { if (sel) sc = sent[sel] || sc; else sc = stSc; }
    n.appendChild(el("div", { "class": "hint" }, "filings sent back" + (sel && all.length ? ", " + pct(rs.length, all.length) + " of the total" : " in the selected months")
      + (curHasSubs ? "; " + share(sc) + " of " + sc.n.toLocaleString() + " filings " + (tagFilter ? "had this problem" : "were sent back") : "")));
    if (sel && curHasSubs && sc.n && stSc.n) {
      var diff = Math.round((sc.f / sc.n - stSc.f / stSc.n) * 100);
      n.appendChild(el("p", { "class": "bench-line" }, "Statewide benchmark: " + share(sc) + " here vs. " + share(stSc) + " statewide (" + (diff >= 0 ? "+" : "") + diff + " pts)."));
    }
    if (sel && rs.length >= 10) {
      var cTags = countTags(rs), sTags = countTags(all), standout = null;
      TAGS.forEach(function (tg) {
        var cN = cTags[tg] || 0, cShare = cN / rs.length, sShare = (sTags[tg] || 0) / Math.max(1, all.length), gap = cShare - sShare;
        if (cN >= 5 && gap >= 0.04 && (!standout || gap > standout.gap)) standout = { tag: tg, cShare: cShare, sShare: sShare, gap: gap };
      });
      if (standout) {
        n.appendChild(el("p", { "class": "bench-line" }, "Stands out here: \u201c" + standout.tag.toLowerCase() + "\u201d is " + Math.round(standout.cShare * 100) + "% here vs. " + Math.round(standout.sShare * 100) + "% statewide."));
      }
    }
    box.appendChild(n);
    var tp = el("div"); tp.appendChild(el("div", { "class": "label-sm" }, "Top problems"));
    var bx = el("div", { "class": "bars" });
    bars(bx, topEntries(countTags(rs)).slice(0, 3), rs.length, false, function (tg) {
      $("fTag").value = $("fTag").value === tg ? "" : tg;
      renderDashboard();
    }, tagFilter);
    tp.appendChild(bx); box.appendChild(tp);
    var oc = {}; rs.forEach(function (r) { oc[r.outcome] = (oc[r.outcome] || 0) + 1; });
    var ot = el("div"); ot.appendChild(el("div", { "class": "label-sm" }, "Outcomes"));
    ot.appendChild(el("p", { "class": "hint" }, rs.length ? OUTCOMES.map(function (o) { return outcomeShort(o) + " " + Math.round((oc[o] || 0) / rs.length * 100) + "%"; }).join(" \u00b7 ") : "None"));
    box.appendChild(ot);
    var from = $("fFrom").value, to = $("fTo").value; if (from > to) { var x = from; from = to; to = x; }
    var ms = curMonths.filter(function (m) { return m >= from && m <= to; }), byM = {};
    rs.forEach(function (r) { var m = r.date.slice(0, 7); byM[m] = (byM[m] || 0) + 1; });
    var mx = ms.reduce(function (a, m) { return Math.max(a, byM[m] || 0); }, 0) || 1, w = 300, h = 70, bw = w / Math.max(1, ms.length);
    var tr = el("div"); tr.appendChild(el("div", { "class": "label-sm" }, "By month"));
    var sv = svgEl("svg", { viewBox: "0 0 " + w + " " + (h + 16), "class": "trend", role: "img", "aria-label": "Filings sent back by month: " + ms.map(function (m) { return monthLabel(m) + " " + (byM[m] || 0); }).join(", ") });
    var years = ms.length && ms[0].slice(0, 4) !== ms[ms.length - 1].slice(0, 4), labelEvery = Math.max(1, Math.ceil(ms.length / (years ? 6 : 12)));
    ms.forEach(function (m, i) {
      var v = byM[m] || 0, bh = v / mx * h;
      var rect = svgEl("rect", { x: (i * bw + 2).toFixed(1), y: (h - bh).toFixed(1), width: Math.max(1, bw - 4).toFixed(1), height: bh.toFixed(1), rx: 1 });
      rect.appendChild(svgEl("title", {}, monthLabel(m) + ": " + v + " sent back"));
      sv.appendChild(rect);
      if (i % labelEvery === 0) {
        var withYear = years && labelEvery > 1, first = i === 0 && withYear;
        sv.appendChild(svgEl("text", { x: first ? "0" : (i * bw + bw / 2).toFixed(1), y: h + 12, "text-anchor": first ? "start" : "middle" }, MONTHS[+m.slice(5, 7) - 1] + (withYear ? " " + m.slice(2, 4) : "")));
      }
    });
    tr.appendChild(sv); box.appendChild(tr);
    if (sel) {
      var all2 = el("button", { type: "button", "class": "linkish" }, "Show all counties");
      all2.addEventListener("click", function () { pickCounty(sel); });
      box.appendChild(el("p", { "class": "hint" }, "Export, above the map, now gets only " + sel + "."));
      box.appendChild(all2);
    }
  }
