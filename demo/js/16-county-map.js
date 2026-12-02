  // ---------- County map and breakdown ----------
  var SVGNS = "http://www.w3.org/2000/svg", mapNote = "";
  function svgEl(tag, attrs, text) { var e = document.createElementNS(SVGNS, tag); for (var a in attrs) e.setAttribute(a, attrs[a]); if (text != null) e.textContent = text; return e; }
  function pickCounty(name, byKey) {
    mapNote = "";
    $("fCounty").value = $("fCounty").value === name ? "" : name;
    renderDashboard();
    if (byKey) {  // the map is redrawn, so put keyboard focus back on the same county
      var back = $("inMap").querySelector('path[data-county="' + name + '"]');
      if (back) back.focus();
    }
  }
  // From a row of the Problems by county table: choose that county, then go up to the map.
  function showOnMap(name) {
    mapNote = "";
    $("fCounty").value = name;
    showDtab("overview");  // the map is on the Overview tab
    renderDashboard();
    var onMap = null;
    $("inMap").querySelectorAll("path[data-county]").forEach(function (p) { if (p.getAttribute("data-county") === name) onMap = p; });
    var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The map is taller than a short window: a county that would end below the screen is centred instead.
    var panel = $("mapPanel"), lead = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    var low = !!onMap && onMap.getBoundingClientRect().bottom - panel.getBoundingClientRect().top + lead + 16 > window.innerHeight;
    (low ? onMap : panel).scrollIntoView({ behavior: calm ? "auto" : "smooth", block: low ? "center" : "start" });
    (onMap || $("mapTitle")).focus({ preventScroll: true });  // a value that is not an Indiana county has no shape to focus
  }
  var mapByRate = false;
  function focusVisible(e) { try { return e.matches(":focus-visible"); } catch (x) { return true; } }
  function renderMap() {
    var all = filtered(true), sel = $("fCounty").value, counts = {};
    all.forEach(function (r) { counts[r.county] = (counts[r.county] || 0) + 1; });
    var sent = curHasSubs ? sentCounts(filtered(true, true), function (r) { return r.county; }) : {};
    // Counties with data: the 8 pilot counties for the sample, or every county in the imported rows.
    var hasData = {}; curCounties.forEach(function (c) { hasData[c] = true; });
    var byRate = curHasSubs && mapByRate;
    function value(c) { return byRate ? (sent[c] ? sent[c].f / sent[c].n : 0) : counts[c] || 0; }
    function shown(c) { return byRate ? share(sent[c]) : String(counts[c] || 0); }
    // The scale only counts counties drawn on the map, not "Not given" or names that are not Indiana counties.
    var max = curCounties.filter(isCounty).reduce(function (m, c) { return Math.max(m, value(c)); }, 0) || (byRate ? 0.01 : 1);
    var STEPS = [20, 38, 56, 74, 92];
    function step(v) { return Math.min(STEPS.length - 1, Math.max(0, Math.floor(v / max * STEPS.length - 1e-9))); }
    var noData = dataMode === "sample" ? "not in the pilot" : "no data";
    var svg = $("inMap"); svg.innerHTML = "";
    var top = null, labels = [];
    // Hover and focus outlines go on one extra path drawn above every county.
    // Outlining the county itself does not work: the counties drawn after it
    // cover the shared borders, so part of the outline disappears.
    var hover = svgEl("path", { "class": "hover-line", "aria-hidden": "true" }), hoverP = null, focusP = null;
    function paintHover() {
      var p = hoverP || focusP;
      if (!p || p.classList.contains("sel")) { hover.removeAttribute("d"); return; }
      hover.setAttribute("d", p.getAttribute("d"));
    }
    IN_COUNTIES.forEach(function (c) {
      var name = c[0], pilot = !!hasData[name], v = counts[name] || 0;
      var path = svgEl("path", { d: c[1], "class": pilot ? "pilot" + (name === sel ? " sel" : "") : "none" });
      if (pilot) {
        var st = step(value(name));
        path.style.fill = "color-mix(in srgb, var(--accent) " + STEPS[st] + "%, var(--surface))";
        path.setAttribute("tabindex", "0"); path.setAttribute("role", "button"); path.setAttribute("data-county", name);
        path.setAttribute("aria-pressed", name === sel ? "true" : "false");
        path.setAttribute("aria-label", name + " County, " + v + " filings sent back" + (curHasSubs ? ", " + share(sent[name]) + " of filings were sent back" : ""));
        path.addEventListener("click", function () { pickCounty(name); });
        path.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickCounty(name, true); } });
        path.addEventListener("mouseenter", function () { hoverP = path; paintHover(); });
        path.addEventListener("mouseleave", function () { hoverP = null; paintHover(); });
        path.addEventListener("focus", function () { focusP = focusVisible(path) ? path : null; paintHover(); });
        path.addEventListener("blur", function () { focusP = null; paintHover(); });
        labels.push(svgEl("text", { x: c[2], y: c[3], "class": st < 2 ? "dark" : "" }, shown(name)));
      } else {
        path.addEventListener("click", function () { mapNote = name; renderCountyPanel(all, counts, sent); });
      }
      path.appendChild(svgEl("title", {}, name + " County" + (pilot ? ": " + v + " filings sent back" + (curHasSubs ? ", " + share(sent[name]) + " of filings were sent back" : "") : ": " + noData)));
      if (name === sel) top = path; else svg.appendChild(path);
    });
    if (top) svg.appendChild(top);  // drawn after the other counties so its outline is not covered
    svg.appendChild(hover);
    labels.forEach(function (t) { svg.appendChild(t); });
    var lg = $("mapLegend"); lg.innerHTML = "";
    var per = max / STEPS.length;
    STEPS.forEach(function (pc, i) {
      var sp = el("span"), b = el("i", { "class": "box" }); b.style.background = "color-mix(in srgb, var(--accent) " + pc + "%, var(--surface))";
      var upTo = per * (i + 1);
      sp.appendChild(b); sp.appendChild(document.createTextNode("up to " + (byRate ? Math.round(upTo * 100) + "%" : (i === STEPS.length - 1 ? max : Math.round(upTo))))); lg.appendChild(sp);
    });
    var nd = el("span"); nd.appendChild(el("i", { "class": "box none" })); nd.appendChild(document.createTextNode(noData)); lg.appendChild(nd);
    if (curHasSubs) {
      var tg = el("button", { type: "button", "class": "linkish", id: "mapBy" }, byRate ? "Shade by number instead" : "Shade by share sent back");
      tg.addEventListener("click", function () { mapByRate = !mapByRate; renderMap(); $("mapBy").focus(); });
      lg.appendChild(tg);
    }
    $("inMap").setAttribute("aria-label", "Map of Indiana's 92 counties, shaded by " + (byRate ? "share of filings sent back" : "filings sent back"));
    var unmatched = dataMode === "sample" ? 0 : curCounties.filter(function (c) { return !isCounty(c); }).length;
    $("mapHint").textContent = "County lines from the US Census Bureau (public domain). " + (dataMode === "sample"
      ? "The made-up sample covers 8 pilot counties; the other 84 have no data."
      : "Counties are found by name in your county or court column." + (unmatched ? " " + unmatched + (unmatched === 1 ? " value was" : " values were") + " not an Indiana county, so " + (unmatched === 1 ? "it shows" : "they show") + " in the tables but not on the map." : ""));
    renderCountyPanel(all, counts, sent);
  }
  function renderCountyPanel(all, counts, sent) {
    sent = sent || {};
    var box = $("countyPanel"); box.innerHTML = "";
    var sel = $("fCounty").value, sample = dataMode === "sample";
    if (mapNote) {
      box.appendChild(el("h3", null, mapNote + " County"));
      box.appendChild(el("p", { "class": "hint" }, sample ? "Not one of the 8 pilot counties, so the sample has no data for it." : "Your rows have no filings from this county."));
      var back = el("button", { type: "button", "class": "linkish" }, sel ? "Back to " + sel : (sample ? "Back to all pilot counties" : "Back to all counties"));
      back.addEventListener("click", function () { mapNote = ""; renderCountyPanel(all, counts, sent); });
      box.appendChild(back);
      return;
    }
    var rs = sel ? all.filter(function (r) { return r.county === sel; }) : all;
    var head = el("div");
    head.appendChild(el("h3", null, sel ? sel + (isCounty(sel) ? " County" : "") : (sample ? "All pilot counties" : "All counties in your rows")));
    head.appendChild(el("p", { "class": "hint" }, sel ? "Click it again, or another county, to change." : "Click a county to see its own breakdown."));
    box.appendChild(head);
    var n = el("div");
    n.appendChild(el("div", { "class": "big" }, rs.length.toLocaleString()));
    var sc = { n: 0, f: 0 };
    if (curHasSubs) { if (sel) sc = sent[sel] || sc; else Object.keys(sent).forEach(function (c) { sc.n += sent[c].n; sc.f += sent[c].f; }); }
    n.appendChild(el("div", { "class": "hint" }, "filings sent back" + (sel && all.length ? ", " + pct(rs.length, all.length) + " of the " + (sample ? "pilot " : "") + "total" : " in the selected months")
      + (curHasSubs ? "; " + share(sc) + " of " + sc.n.toLocaleString() + " filings were sent back" : "")));
    box.appendChild(n);
    var tp = el("div"); tp.appendChild(el("div", { "class": "label-sm" }, "Top problems"));
    var bx = el("div", { "class": "bars" }); bars(bx, topEntries(countTags(rs)).slice(0, 3), rs.length); tp.appendChild(bx); box.appendChild(tp);
    var oc = {}; rs.forEach(function (r) { oc[r.outcome] = (oc[r.outcome] || 0) + 1; });
    var ot = el("div"); ot.appendChild(el("div", { "class": "label-sm" }, "Outcomes"));
    ot.appendChild(el("p", { "class": "hint" }, rs.length ? OUTCOMES.map(function (o) { return outcomeShort(o) + " " + Math.round((oc[o] || 0) / rs.length * 100) + "%"; }).join(" \u00b7 ") : "None"));
    box.appendChild(ot);
    // Monthly trend for the months in the filter
    var from = $("fFrom").value, to = $("fTo").value; if (from > to) { var x = from; from = to; to = x; }
    var ms = curMonths.filter(function (m) { return m >= from && m <= to; }), byM = {};
    rs.forEach(function (r) { var m = r.date.slice(0, 7); byM[m] = (byM[m] || 0) + 1; });
    var mx = ms.reduce(function (a, m) { return Math.max(a, byM[m] || 0); }, 0) || 1, w = 300, h = 70, bw = w / ms.length;
    var tr = el("div"); tr.appendChild(el("div", { "class": "label-sm" }, "By month"));
    var sv = svgEl("svg", { viewBox: "0 0 " + w + " " + (h + 16), "class": "trend", role: "img", "aria-label": "Filings sent back by month: " + ms.map(function (m) { return monthLabel(m) + " " + (byM[m] || 0); }).join(", ") });
    var years = ms.length && ms[0].slice(0, 4) !== ms[ms.length - 1].slice(0, 4), labelEvery = Math.ceil(ms.length / (years ? 6 : 12));
    ms.forEach(function (m, i) {
      var v = byM[m] || 0, bh = v / mx * h;
      sv.appendChild(svgEl("rect", { x: (i * bw + 2).toFixed(1), y: (h - bh).toFixed(1), width: Math.max(1, bw - 4).toFixed(1), height: bh.toFixed(1), rx: 1 }));
      if (i % labelEvery === 0) {
        var withYear = years && labelEvery > 1, first = i === 0 && withYear;  // the first long label starts at the edge, not before it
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

