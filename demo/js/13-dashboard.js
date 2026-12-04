  // ---------- Tab 1: dashboard ----------
  var monthsAll = [];  // the made-up sample's months
  for (var m = 1; m <= 10; m++) monthsAll.push("2026-" + pad(m));
  // Lists for the filters and the map, from whichever data is showing.
  var curMonths = monthsAll, curCounties = COUNTIES, curCases = caseNames, curHasSubs = false;
  var activeForm = "", expandedForm = "", countyShowAll = false;
  var heatSort = { col: "total", dir: -1 }, formSort = { col: "flagged", dir: -1 };

  function monthRange(a, b, have) {
    var out = [], y = +a.slice(0, 4), mo = +a.slice(5, 7);
    for (;;) { var ym = y + "-" + pad(mo); out.push(ym); if (ym >= b) break; if (++mo > 12) { mo = 1; y++; } }
    return out.length > 60 ? Object.keys(have).sort() : out;
  }
  function refreshDims() {
    var flaggedBy = {}, cases = {}, months = {}, lo = "9999-99", hi = "0000-00";
    curHasSubs = false;
    records.forEach(function (r) {
      if (r.outcome === ACCEPTED) { curHasSubs = true; if (!(r.county in flaggedBy)) flaggedBy[r.county] = 0; }
      else flaggedBy[r.county] = (flaggedBy[r.county] || 0) + 1;
      cases[r.caseType] = true;
      var ym = r.date.slice(0, 7); months[ym] = true; if (ym < lo) lo = ym; if (ym > hi) hi = ym;
    });
    function extra(list, have) { return Object.keys(have).filter(function (x) { return list.indexOf(x) < 0; }).sort(); }
    if (dataMode === "sample") {
      curMonths = monthsAll;
      curCounties = COUNTIES.concat(extra(COUNTIES, flaggedBy));
      curCases = caseNames.concat(extra(caseNames, cases));
    } else {
      curMonths = records.length ? monthRange(lo, hi, months) : monthsAll;
      curCounties = Object.keys(flaggedBy).sort(function (a, b) { return flaggedBy[b] - flaggedBy[a] || (a < b ? -1 : 1); });
      curCases = Object.keys(cases).sort();
    }
    var keep = { fCounty: $("fCounty").value, fCase: $("fCase").value, fTag: $("fTag").value, fFrom: $("fFrom").value, fTo: $("fTo").value };
    fillSelect($("fCounty"), curCounties.slice().sort(), "All counties");
    fillSelect($("fCase"), curCases, "All case types");
    fillSelect($("fTag"), TAGS, "All problems");
    var mo = curMonths.map(function (x) { return { value: x, label: monthLabel(x) }; });
    fillSelect($("fFrom"), mo); fillSelect($("fTo"), mo);
    $("fCounty").value = curCounties.indexOf(keep.fCounty) >= 0 ? keep.fCounty : "";
    $("fCase").value = curCases.indexOf(keep.fCase) >= 0 ? keep.fCase : "";
    $("fTag").value = TAGS.indexOf(keep.fTag) >= 0 ? keep.fTag : "";
    $("fFrom").value = curMonths.indexOf(keep.fFrom) >= 0 ? keep.fFrom : curMonths[0];
    $("fTo").value = curMonths.indexOf(keep.fTo) >= 0 ? keep.fTo : curMonths[curMonths.length - 1];
    if (!curHasSubs) { mapByRate = false; timeByRate = false; trendByRate = false; evByRate = false; }
  }
  function useData(mode) {
    dataMode = mode;
    records = mode === "mine" ? myRecords : sampleRecords;
    if (mode === "sample" && addedHow === "only") { addedText = null; addedHow = ""; if (!$("previewPanel").hidden && !sorting) previewReady(); }
    mapNote = ""; activeForm = ""; expandedForm = ""; countyShowAll = false;
    $("fCounty").value = ""; $("fCase").value = ""; $("fTag").value = ""; $("fFrom").value = ""; $("fTo").value = "";
    refreshDims();
    fillMark(); fillEvents();
    if (currentView === "dashboard") renderDashboard(); else renderFlag();
  }
  function renderFlag() {
    $("sampleFlag").textContent = dataMode === "mine" ? "Prototype. Showing rows you loaded." : "Prototype. All data is made up.";
  }
  refreshDims();
  ["fCounty", "fCase", "fTag", "fFrom", "fTo"].forEach(function (id) { $(id).addEventListener("change", renderDashboard); });

  function markStuck() {
    var bar = $("filterBar"), cs = getComputedStyle(bar);
    bar.classList.toggle("stuck", cs.position === "sticky" && window.scrollY > 0 && bar.getBoundingClientRect().top <= parseFloat(cs.top) + 1);
  }
  window.addEventListener("scroll", markStuck, { passive: true });
  window.addEventListener("resize", markStuck);

  // ---------- URL query sync ----------
  function dashboardUrlQuery() {
    var p = new URLSearchParams();
    var c = $("fCounty").value, ct = $("fCase").value, tg = $("fTag").value, from = $("fFrom").value, to = $("fTo").value;
    if (c) p.set("county", c);
    if (ct) p.set("case", ct);
    if (tg) p.set("problem", tg);
    if (activeForm) p.set("form", activeForm);
    if (from && from !== curMonths[0]) p.set("from", from);
    if (to && to !== curMonths[curMonths.length - 1]) p.set("to", to);
    if (dtab && dtab !== "overview") p.set("tab", dtab);
    return p.toString();
  }
  function applyUrlParams(q) {
    var p = new URLSearchParams(q);
    var c = p.get("county") || "", ct = p.get("case") || "", tg = p.get("problem") || "", fm = p.get("form") || "";
    var from = p.get("from") || "", to = p.get("to") || "", tab = p.get("tab") || "";
    $("fCounty").value = curCounties.indexOf(c) >= 0 ? c : "";
    $("fCase").value = curCases.indexOf(ct) >= 0 ? ct : "";
    $("fTag").value = TAGS.indexOf(tg) >= 0 ? tg : "";
    activeForm = fm || "";
    $("fFrom").value = curMonths.indexOf(from) >= 0 ? from : curMonths[0];
    $("fTo").value = curMonths.indexOf(to) >= 0 ? to : curMonths[curMonths.length - 1];
    if (DTABS.indexOf(tab) >= 0) showDtab(tab, false, true);
  }

  // ---------- Dashboard tabs: one kind of data at a time ----------
  var DTABS = ["overview", "problems", "counties", "forms", "time"], dtab = "overview";
  function showDtab(name, focus, skipUrl) {
    dtab = name;
    DTABS.forEach(function (n) {
      var on = n === name, b = $("st-" + n);
      $("tab-" + n).hidden = !on;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    });
    if (focus) $("st-" + name).focus();
    markStuck();
    if (!skipUrl && typeof writeUrlParams === "function") writeUrlParams();
  }
  DTABS.forEach(function (n, i) {
    var b = $("st-" + n);
    b.addEventListener("click", function () { showDtab(n); });
    b.addEventListener("keydown", function (e) {
      var to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? DTABS.length - 1 : null;
      if (to === null) return;
      e.preventDefault();
      showDtab(DTABS[(to + DTABS.length) % DTABS.length], true);
    });
  });

  // ---------- Two-way switches (Number or Share) ----------
  function segValue(id) { var b = $(id) && $(id).querySelector('[aria-pressed="true"]'); return b ? b.getAttribute("data-v") : ""; }
  ["barsBy", "heatBy"].forEach(function (id) {
    $(id).addEventListener("click", function (e) {
      var b = e.target.closest("button[data-v]"); if (!b) return;
      $(id).querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      renderDashboard();
    });
  });

  // ---------- Changes to check before and after: the sample's, plus ones people mark ----------
  var myEvents = [];
  try {
    var savedEv = JSON.parse(localStorage.getItem("cfa-changes") || "[]");
    if (Array.isArray(savedEv)) myEvents = savedEv.filter(function (e) {
      return e && typeof e.id === "string" && typeof e.name === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && TAGS.indexOf(e.tag) >= 0;
    });
  } catch (x) { myEvents = []; }
  function saveEvents() { try { localStorage.setItem("cfa-changes", JSON.stringify(myEvents)); } catch (x) { /* kept for this visit only */ } }
  function evList() { return (dataMode === "sample" ? EVENTS : []).concat(myEvents); }
  function currentEvent() { var id = $("evSel").value; return evList().filter(function (e) { return e.id === id; })[0]; }
  function fillEvents(pick) {
    var list = evList(), was = pick || $("evSel").value;
    fillSelect($("evSel"), list.map(function (e) { return { value: e.id, label: e.name }; }));
    if (list.some(function (e) { return e.id === was; })) $("evSel").value = was;
    $("evSel").disabled = !list.length;
  }
  function lastDay() { return records.reduce(function (m, r) { return r.date > m ? r.date : m; }, ""); }
  function syncMarkForms() {
    var ct = $("mkCase").value;
    fillSelect($("mkForm"), ct && CASES[ct] ? CASES[ct] : [], "All forms");
    $("mkForm").disabled = !ct || !CASES[ct];
  }
  $("mkCase").addEventListener("change", syncMarkForms);
  function fillMark() {
    fillSelect($("mkCounty"), curCounties.slice().sort(), "All counties");
    fillSelect($("mkCase"), curCases, "All case types");
    syncMarkForms();
    if (!$("mkTag").options.length) { fillSelect($("mkTag"), TAGS); $("mkTag").value = TAGS[0]; }
    var hi = lastDay();
    $("mkDate").min = curMonths.length > 1 ? curMonths[1] + "-01" : "";
    $("mkDate").max = hi;
  }
  fillSelect($("evTag"), TAGS);
  fillMark();
  fillEvents(EVENTS[0].id);
  $("evTag").value = EVENTS[0].tag;
  $("evSel").addEventListener("change", function () { var ev = currentEvent(); if (ev) $("evTag").value = ev.tag; renderEvent(); });
  $("evTag").addEventListener("change", renderEvent);
  $("markForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var name = scrub($("mkName").value.trim()).text, date = $("mkDate").value, msg = $("mkMsg");
    if (!name) { msg.textContent = "Say what changed, in a few words."; $("mkName").focus(); return; }
    if (!date || (date < $("mkDate").min) || (date > $("mkDate").max)) {
      msg.textContent = "Pick a date between " + $("mkDate").min + " and " + $("mkDate").max + ", so there are months before and after it.";
      $("mkDate").focus(); return;
    }
    var county = $("mkCounty").value, ct = $("mkCase").value, fm = $("mkForm").value, tag = $("mkTag").value;
    var when = MONTHS[+date.slice(5, 7) - 1] + " " + +date.slice(8, 10);
    var ev = { id: "mine-" + myEvents.length + "-" + date + "-" + hashText(name), name: name + " (" + (county || "all counties") + ", " + when + ")", date: date, county: county, caseType: ct, form: fm, tag: tag,
      desc: "Your change: " + name + ", from " + monthLabel(date.slice(0, 7)).replace(" ", " " + +date.slice(8, 10) + ", ") + ".", mine: true };
    myEvents.push(ev); saveEvents();
    fillEvents(ev.id); $("evTag").value = tag;
    $("mkName").value = ""; msg.textContent = "Added. Kept in this browser only. No names or case numbers.";
    $("markBox").open = false;
    renderEvent();
    $("evSel").focus();
  });
  $("evRemove").addEventListener("click", function () {
    var ev = currentEvent(); if (!ev || !ev.mine) return;
    myEvents = myEvents.filter(function (e) { return e.id !== ev.id; }); saveEvents();
    fillEvents(); var now = currentEvent(); if (now) $("evTag").value = now.tag;
    renderEvent(); $("evSel").disabled ? $("markBox").querySelector("summary").focus() : $("evSel").focus();
  });

  // Flagged filings that match the filters. withAccepted returns every filing with a known status matching the
  // submission-level filters (county, case type, form, months) so accepted filings count in shares sent back.
  function filtered(anyCounty, withAccepted, ignoreTag) {
    var c = anyCounty ? "" : $("fCounty").value, ct = $("fCase").value, tg = (withAccepted || ignoreTag) ? "" : $("fTag").value;
    var from = $("fFrom").value, to = $("fTo").value;
    if (from > to) { var x = from; from = to; to = x; }
    return records.filter(function (r) {
      if (withAccepted ? r.known === false : r.outcome === ACCEPTED) return false;
      var ym = r.date.slice(0, 7);
      return (!c || r.county === c) && (!ct || r.caseType === ct) && (!activeForm || r.form === activeForm)
        && (!tg || r.tags.indexOf(tg) >= 0) && ym >= from && ym <= to;
    });
  }
  function countTags(rs) {
    var counts = {}; rs.forEach(function (r) { r.tags.forEach(function (t) { if (t !== NEEDS_REVIEW) counts[t] = (counts[t] || 0) + 1; }); });
    return counts;
  }
  function topEntries(counts) { return Object.keys(counts).map(function (k) { return [k, counts[k]]; }).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }); }
  function bars(container, entries, total, asShare, clickHandler, activeKey) {
    container.innerHTML = "";
    var max = entries.reduce(function (m, e) { return Math.max(m, e[1]); }, 0) || 1;
    entries.forEach(function (e) {
      var row = clickHandler
        ? el("button", { type: "button", "class": "bar-row clickable", "aria-pressed": activeKey === e[0] ? "true" : "false" })
        : el("div", { "class": "bar-row" });
      row.appendChild(el("div", { "class": "bar-label" }, e[0]));
      var tr = el("div", { "class": "bar-track" }); var fill = el("div", { "class": "bar-fill" }); fill.style.width = (e[1] / max * 100) + "%"; tr.appendChild(fill);
      row.appendChild(tr);
      row.appendChild(el("div", { "class": "n", title: asShare ? e[1] + " filings" : (total ? Math.round(e[1] / total * 100) + "% of filings sent back" : "") }, asShare ? pct(e[1], total) : String(e[1])));
      if (clickHandler) row.addEventListener("click", function () { clickHandler(e[0]); });
      container.appendChild(row);
    });
    if (!entries.length) container.appendChild(el("p", { "class": "hint" }, "No filings sent back match these filters."));
  }

  function pct(a, b) { return b ? Math.round(a / b * 100) + "%" : "0%"; }
  function isFlagged(r) { return r.outcome !== ACCEPTED; }
  // Filings sent and how many matched `flaggedMatch` (default: any flagged), per key, over rows with a known status.
  function sentCounts(list, key, tagFilter) {
    var out = {};
    list.forEach(function (r) {
      var k = key(r), c = out[k] || (out[k] = { n: 0, f: 0 });
      c.n++;
      if (isFlagged(r) && (!tagFilter || r.tags.indexOf(tagFilter) >= 0)) c.f++;
    });
    return out;
  }
  function share(c) { return c && c.n ? pct(c.f, c.n) : "n/a"; }

  // ---------- Active filter chips ----------
  function renderActiveFilters() {
    var box = $("activeFilters");
    box.innerHTML = "";
    var chips = [];
    if ($("fCounty").value) chips.push({ label: "County: " + $("fCounty").value, clear: function () { $("fCounty").value = ""; } });
    if ($("fCase").value) chips.push({ label: "Case type: " + $("fCase").value, clear: function () { $("fCase").value = ""; } });
    if ($("fTag").value) chips.push({ label: "Problem: " + $("fTag").value, clear: function () { $("fTag").value = ""; } });
    if (activeForm) chips.push({ label: "Form: " + activeForm, clear: function () { activeForm = ""; } });
    var from = $("fFrom").value, to = $("fTo").value;
    if (curMonths.length && (from !== curMonths[0] || to !== curMonths[curMonths.length - 1])) {
      chips.push({ label: "Months: " + monthLabel(from) + " to " + monthLabel(to), clear: function () { $("fFrom").value = curMonths[0]; $("fTo").value = curMonths[curMonths.length - 1]; } });
    }
    box.hidden = !chips.length;
    if (!chips.length) return;
    chips.forEach(function (ch) {
      var b = el("button", { type: "button", "class": "filter-chip", "aria-label": "Remove filter " + ch.label });
      b.appendChild(document.createTextNode(ch.label + " "));
      b.appendChild(el("span", { "class": "x", "aria-hidden": "true" }, "\u00d7"));
      b.addEventListener("click", function () { ch.clear(); renderDashboard(); });
      box.appendChild(b);
    });
    var rst = el("button", { type: "button", "class": "linkish" }, "Reset filters");
    rst.addEventListener("click", function () {
      $("fCounty").value = ""; $("fCase").value = ""; $("fTag").value = ""; activeForm = "";
      if (curMonths.length) { $("fFrom").value = curMonths[0]; $("fTo").value = curMonths[curMonths.length - 1]; }
      renderDashboard();
    });
    box.appendChild(rst);
  }

  // ---------- Problems tab extras ----------
  function renderProblemsExtras(rs, te) {
    var tbl = $("probOutcomes"); tbl.innerHTML = "";
    $("probOutNote").textContent = "out of " + rs.length.toLocaleString() + " filings sent back";
    if (!te.length) {
      tbl.appendChild(el("tbody")).appendChild(el("tr")).appendChild(el("td", null, "No filings sent back match these filters."));
    } else {
      var th = el("thead"), hr = el("tr");
      ["Problem", "Outcomes", "Reject", "Fix", "Pass", "Total"].forEach(function (h, i) {
        hr.appendChild(el("th", i >= 2 ? { "class": "num" } : null, h));
      });
      th.appendChild(hr); tbl.appendChild(th);
      var tb = el("tbody");
      te.forEach(function (e) {
        var tag = e[0], match = rs.filter(function (r) { return r.tags.indexOf(tag) >= 0; });
        var oc = { "Rejected": 0, "Returned to fix": 0, "Fixed at counter": 0 };
        match.forEach(function (r) { oc[r.outcome] = (oc[r.outcome] || 0) + 1; });
        var n = match.length || 1;
        var rP = oc["Rejected"] / n * 100, fP = oc["Returned to fix"] / n * 100, aP = oc["Fixed at counter"] / n * 100;
        var tr = el("tr");
        var tdName = el("td");
        var btn = el("button", { type: "button", "class": "linkish", title: "Filter dashboard to " + tag }, tag);
        btn.addEventListener("click", function () { $("fTag").value = $("fTag").value === tag ? "" : tag; renderDashboard(); });
        tdName.appendChild(btn); tr.appendChild(tdName);
        var tdBar = el("td");
        var sb = el("div", { "class": "stack-bar", title: "Reject " + Math.round(rP) + "%, Fix " + Math.round(fP) + "%, Pass " + Math.round(aP) + "%" });
        if (rP > 0) { var sr = el("span", { "class": "stack-r" }); sr.style.width = rP.toFixed(1) + "%"; sb.appendChild(sr); }
        if (fP > 0) { var sf = el("span", { "class": "stack-f" }); sf.style.width = fP.toFixed(1) + "%"; sb.appendChild(sf); }
        if (aP > 0) { var sa = el("span", { "class": "stack-a" }); sa.style.width = aP.toFixed(1) + "%"; sb.appendChild(sa); }
        tdBar.appendChild(sb); tr.appendChild(tdBar);
        tr.appendChild(el("td", { "class": "num" }, Math.round(rP) + "%"));
        tr.appendChild(el("td", { "class": "num" }, Math.round(fP) + "%"));
        tr.appendChild(el("td", { "class": "num" }, Math.round(aP) + "%"));
        tr.appendChild(el("td", { "class": "num" }, match.length.toLocaleString()));
        tb.appendChild(tr);
      });
      tbl.appendChild(tb);
    }

    var coBox = $("cooccur"); coBox.innerHTML = "";
    var multi = rs.filter(function (r) { return r.tags.length > 1; });
    $("cooccurNote").textContent = "across " + multi.length.toLocaleString() + " multi-problem filings";
    var pairs = {};
    multi.forEach(function (r) {
      var sorted = r.tags.filter(function (t) { return t !== NEEDS_REVIEW; }).slice().sort();
      for (var i = 0; i < sorted.length; i++) {
        for (var j = i + 1; j < sorted.length; j++) {
          var k = sorted[i] + " + " + sorted[j];
          pairs[k] = (pairs[k] || 0) + 1;
        }
      }
    });
    var topPairs = topEntries(pairs).slice(0, 8);
    if (!topPairs.length) {
      coBox.appendChild(el("p", { "class": "hint" }, "No multi-problem filings match these filters."));
      return;
    }
    var maxP = topPairs[0][1] || 1;
    topPairs.forEach(function (p) {
      var row = el("div", { "class": "bar-row co-row" });
      row.appendChild(el("div", null, p[0]));
      var tr = el("div", { "class": "bar-track" }); var fill = el("div", { "class": "bar-fill" }); fill.style.width = (p[1] / maxP * 100) + "%"; tr.appendChild(fill);
      row.appendChild(tr);
      row.appendChild(el("div", { "class": "n" }, p[1] + " (" + pct(p[1], multi.length) + ")"));
      coBox.appendChild(row);
    });
  }

  // ---------- Counties tab: table + filters + sorting + comparison ----------
  function fillCountyTools() {
    var regWrap = $("countyRegionWrap"), tierWrap = $("countyTierWrap");
    if (dataMode === "sample") {
      regWrap.hidden = false; tierWrap.hidden = false;
      var keepR = $("countyRegion").value, keepT = $("countyTier").value;
      fillSelect($("countyRegion"), REGIONS, "All regions");
      fillSelect($("countyTier"), TIERS, "All sizes");
      $("countyRegion").value = REGIONS.indexOf(keepR) >= 0 ? keepR : "";
      $("countyTier").value = TIERS.indexOf(keepT) >= 0 ? keepT : "";
    } else {
      regWrap.hidden = true; tierWrap.hidden = true;
      $("countyRegion").value = ""; $("countyTier").value = "";
    }
  }
  function renderHeatTable(rs, every, te) {
    fillCountyTools();
    var heat = $("heat");
    var spot = document.activeElement && heat.contains(document.activeElement) ? document.activeElement.getAttribute("data-sort") : null;
    heat.innerHTML = "";
    var tagFilter = $("fTag").value;
    var byCounty = {}, fixedByC = {};
    rs.forEach(function (r) {
      byCounty[r.county] = (byCounty[r.county] || 0) + 1;
      if (r.outcome === "Fixed at counter") fixedByC[r.county] = (fixedByC[r.county] || 0) + 1;
    });
    var sentBy = curHasSubs ? sentCounts(every, function (r) { return r.county; }, tagFilter) : {};
    var cols = te.slice(0, 6).map(function (e) { return e[0]; });
    var q = ($("countySearch").value || "").trim().toLowerCase();
    var regF = $("countyRegion").value, tierF = $("countyTier").value;
    var allMatching = $("fCounty").value ? [$("fCounty").value] : curCounties.filter(function (c) {
      if (!(dataMode === "sample" ? COUNTIES.indexOf(c) >= 0 || byCounty[c] : byCounty[c] || sentBy[c])) return false;
      if (q && c.toLowerCase().indexOf(q) < 0) return false;
      if (regF && regionOf(c) !== regF) return false;
      if (tierF && tierOf(c) !== tierF) return false;
      return true;
    });
    var heatShare = segValue("heatBy") === "share";
    var grid = {};
    allMatching.forEach(function (c) { grid[c] = countTags(rs.filter(function (r) { return r.county === c; })); });
    function cellOf(c, t) { var v = grid[c][t] || 0; return heatShare ? (byCounty[c] ? v / byCounty[c] : 0) : v; }
    function shareVal(c) { return sentBy[c] && sentBy[c].n ? sentBy[c].f / sentBy[c].n : -1; }
    function fixedVal(c) { return byCounty[c] ? (fixedByC[c] || 0) / byCounty[c] : -1; }
    allMatching.sort(function (a, b) {
      var d = heatSort.dir, col = heatSort.col, diff = 0;
      if (col === "county") diff = a < b ? -1 : (a > b ? 1 : 0);
      else if (col === "total") diff = (byCounty[a] || 0) - (byCounty[b] || 0);
      else if (col === "share") diff = shareVal(a) - shareVal(b);
      else if (col === "fixed") diff = fixedVal(a) - fixedVal(b);
      else diff = cellOf(a, col) - cellOf(b, col);
      return (diff * d) || (a < b ? -1 : 1);
    });
    var showLimit = (!$("fCounty").value && !q && !countyShowAll && allMatching.length > 20);
    var countiesShown = showLimit ? allMatching.slice(0, 20) : allMatching;
    $("countyShowAll").hidden = allMatching.length <= 20 || !!$("fCounty").value || !!q;
    if (!$("countyShowAll").hidden) $("countyShowAll").textContent = countyShowAll ? "Show top 20" : "Show all " + allMatching.length + " counties";
    $("heatCountNote").textContent = allMatching.length ? "Showing " + countiesShown.length + " of " + allMatching.length + " matching counties." : "No counties match these filters.";

    var thead = el("thead"), hr = el("tr");
    function addSortTh(colKey, label, cls) {
      var active = heatSort.col === colKey;
      var th = el("th", { "class": cls || "", "aria-sort": active ? (heatSort.dir > 0 ? "ascending" : "descending") : "none" });
      var b = el("button", { type: "button", "class": "sort-btn", "data-sort": colKey }, label + (active ? (heatSort.dir > 0 ? " \u2191" : " \u2193") : ""));
      b.addEventListener("click", function () {
        if (heatSort.col === colKey) heatSort.dir *= -1;
        else { heatSort.col = colKey; heatSort.dir = colKey === "county" ? 1 : -1; }
        renderHeatTable(rs, every, te);
      });
      th.appendChild(b); hr.appendChild(th);
    }
    addSortTh("county", "County");
    cols.forEach(function (c) { addSortTh(c, c, "num"); });
    addSortTh("total", "All sent back", "num right");
    if (curHasSubs) addSortTh("share", tagFilter ? "Share w/ problem" : "Share sent back", "num right");
    addSortTh("fixed", "Fixed at counter", "num right");
    thead.appendChild(hr); heat.appendChild(thead);

    var tb = el("tbody"), maxCell = heatShare ? 0.01 : 1;
    countiesShown.forEach(function (c) { cols.forEach(function (t) { maxCell = Math.max(maxCell, cellOf(c, t)); }); });
    $("heatNote").textContent = heatShare ? "share of each county's filings sent back with each problem" : "filings sent back with each problem";

    // Statewide / All shown benchmark row
    if (allMatching.length > 1) {
      var stRs = rs.filter(function (r) { return allMatching.indexOf(r.county) >= 0; });
      var stCounts = countTags(stRs), stTotal = stRs.length;
      var stFixed = stRs.filter(function (r) { return r.outcome === "Fixed at counter"; }).length;
      var stSent = { n: 0, f: 0 };
      allMatching.forEach(function (c) { if (sentBy[c]) { stSent.n += sentBy[c].n; stSent.f += sentBy[c].f; } });
      var br = el("tr", { "class": "bench-row" });
      br.appendChild(el("td", null, q || regF || tierF ? "Average across shown (" + allMatching.length + ")" : "Statewide total / average"));
      cols.forEach(function (t) {
        var v = stCounts[t] || 0;
        br.appendChild(el("td", { "class": "num" }, heatShare ? pct(v, stTotal) : v.toLocaleString()));
      });
      br.appendChild(el("td", { "class": "num" }, stTotal.toLocaleString()));
      if (curHasSubs) br.appendChild(el("td", { "class": "num" }, share(stSent)));
      br.appendChild(el("td", { "class": "num" }, pct(stFixed, stTotal)));
      tb.appendChild(br);
    }

    countiesShown.forEach(function (c) {
      var tr = el("tr"), name = el("td");
      name.appendChild(el("button", { type: "button", "class": "linkish", title: isCounty(c) ? "See " + c + " on the map" : "Show only " + c }, c));
      tr.appendChild(name);
      tr.addEventListener("click", function (e) { if (!e.target.closest("button") && String(window.getSelection())) return; showOnMap(c); });
      cols.forEach(function (t) {
        var v = cellOf(c, t);
        var td = el("td", { "class": "heat", title: (grid[c][t] || 0) + " of " + (byCounty[c] || 0) + " filings sent back" }, heatShare ? Math.round(v * 100) + "%" : String(v));
        td.style.background = "color-mix(in srgb, var(--accent) " + Math.round(Math.min(1, v / maxCell) * 45) + "%, var(--surface))";
        tr.appendChild(td);
      });
      tr.appendChild(el("td", { "class": "num" }, String(byCounty[c] || 0)));
      if (curHasSubs) tr.appendChild(el("td", { "class": "num" }, share(sentBy[c])));
      tr.appendChild(el("td", { "class": "num" }, byCounty[c] ? pct(fixedByC[c] || 0, byCounty[c]) : "0%"));
      tb.appendChild(tr);
    });
    heat.appendChild(tb);
    if (spot) { var back = heat.querySelector('[data-sort="' + spot.replace(/"/g, '\\"') + '"]'); if (back) back.focus({ preventScroll: true }); }
  }

  function renderCountyCompare() {
    var list = curCounties.filter(isCounty).slice().sort();
    if (!list.length) list = curCounties.slice().sort();
    var c1 = $("cmpC1"), c2 = $("cmpC2"), c3 = $("cmpC3");
    var prev = [c1.value, c2.value, c3.value];
    fillSelect(c1, list);
    fillSelect(c2, list);
    fillSelect(c3, list, "None");
    var selC = $("fCounty").value;
    var d1 = selC && list.indexOf(selC) >= 0 ? selC : (list.indexOf(prev[0]) >= 0 ? prev[0] : (list.indexOf("Marion") >= 0 ? "Marion" : list[0] || ""));
    var d2 = list.indexOf(prev[1]) >= 0 && prev[1] !== d1 ? prev[1] : (list.indexOf("Lake") >= 0 && "Lake" !== d1 ? "Lake" : (list[1] || list[0] || ""));
    var d3 = prev[2] === "" && c3.options.length ? "" : (list.indexOf(prev[2]) >= 0 ? prev[2] : (list.indexOf("Allen") >= 0 ? "Allen" : ""));
    if (!prev[0] && !prev[1] && !prev[2] && list.indexOf("Allen") >= 0) d3 = "Allen";
    c1.value = d1; c2.value = d2; c3.value = d3;

    var grid = $("cmpGrid"); grid.innerHTML = "";
    var picks = [c1.value, c2.value, c3.value].filter(function (v, idx, a) { return v && a.indexOf(v) === idx; });
    var allFlagged = filtered(true), allEvery = curHasSubs ? filtered(true, true) : allFlagged;
    var tagFilter = $("fTag").value;
    var stateSent = curHasSubs ? sentCounts(allEvery, function () { return "state"; }, tagFilter).state : null;
    var from = $("fFrom").value, to = $("fTo").value; if (from > to) { var x = from; from = to; to = x; }
    var ms = curMonths.filter(function (m) { return m >= from && m <= to; });

    picks.forEach(function (name) {
      var rs = allFlagged.filter(function (r) { return r.county === name; });
      var ev = curHasSubs ? allEvery.filter(function (r) { return r.county === name; }) : [];
      var sc = curHasSubs ? sentCounts(ev, function () { return "c"; }, tagFilter).c : null;
      var fixed = rs.filter(function (r) { return r.outcome === "Fixed at counter"; }).length;
      var top3 = topEntries(countTags(rs)).slice(0, 3);
      var card = el("div", { "class": "cmp-card" });
      card.appendChild(el("h3", null, name + (isCounty(name) ? " County" : "")));
      if (dataMode === "sample" && regionOf(name)) card.appendChild(el("p", { "class": "hint" }, regionOf(name) + " \u00b7 " + tierOf(name)));
      card.appendChild(el("div", { "class": "big" }, rs.length.toLocaleString()));
      var sub = "filings sent back";
      if (curHasSubs && sc) {
        var diff = Math.round((sc.f / (sc.n || 1) - (stateSent ? stateSent.f / (stateSent.n || 1) : 0)) * 100);
        sub += " (" + share(sc) + " vs. " + share(stateSent) + " statewide" + (stateSent && stateSent.n ? ", " + (diff >= 0 ? "+" : "") + diff + " pts" : "") + ")";
      }
      card.appendChild(el("p", { "class": "hint" }, sub));
      card.appendChild(el("p", { "class": "hint" }, "Fixed at counter: " + pct(fixed, rs.length)));
      var ul = el("ul", { "class": "cmp-list" });
      top3.forEach(function (t) { ul.appendChild(el("li", null, t[0] + " (" + pct(t[1], rs.length) + ")")); });
      if (!top3.length) ul.appendChild(el("li", { "class": "hint" }, "No filings sent back in range."));
      card.appendChild(ul);
      if (ms.length >= 2) {
        var byM = {}; rs.forEach(function (r) { var ym = r.date.slice(0, 7); byM[ym] = (byM[ym] || 0) + 1; });
        var vals = ms.map(function (m) { return byM[m] || 0; }), mx = Math.max(1, Math.max.apply(null, vals));
        var pts = vals.map(function (v, i) { return (4 + i * (192 / (vals.length - 1))).toFixed(1) + "," + (42 - (v / mx) * 34).toFixed(1); }).join(" ");
        var sv = svgEl("svg", { viewBox: "0 0 200 48", role: "img", "aria-label": name + " monthly trend" });
        sv.appendChild(svgEl("polyline", { fill: "none", stroke: "var(--accent)", "stroke-width": "2", points: pts }));
        card.appendChild(sv);
      }
      grid.appendChild(card);
    });
  }

  // ---------- Forms tab: sortable + expandable drill-down ----------
  function renderFormsTable(rs, every) {
    var ft = $("forms"); ft.innerHTML = "";
    var tagFilter = $("fTag").value;
    var formSent = curHasSubs ? sentCounts(every, function (r) { return r.form || "(not given)"; }, tagFilter) : {};
    var byForm = {};
    rs.forEach(function (r) { var key = r.form || "(not given)"; (byForm[key] = byForm[key] || { ct: r.caseType, rs: [] }).rs.push(r); });
    var rows = Object.keys(byForm).map(function (f) {
      var g = byForm[f], top = topEntries(countTags(g.rs))[0];
      var fixed = g.rs.filter(function (r) { return r.outcome === "Fixed at counter"; }).length;
      var sc = formSent[f];
      return {
        form: f, caseType: g.ct, rs: g.rs, flagged: g.rs.length,
        shareVal: sc && sc.n ? sc.f / sc.n : -1, shareLabel: share(sc),
        fixedVal: g.rs.length ? fixed / g.rs.length : 0, fixedLabel: pct(fixed, g.rs.length),
        topTag: top ? top[0] : "", topShare: top ? Math.round(top[1] / g.rs.length * 100) : 0
      };
    });
    rows.sort(function (a, b) {
      var c = formSort.col, d = formSort.dir, diff = 0;
      if (c === "form") diff = a.form < b.form ? -1 : (a.form > b.form ? 1 : 0);
      else if (c === "caseType") diff = a.caseType < b.caseType ? -1 : (a.caseType > b.caseType ? 1 : 0);
      else if (c === "share") diff = a.shareVal - b.shareVal;
      else if (c === "fixed") diff = a.fixedVal - b.fixedVal;
      else if (c === "topShare") diff = a.topShare - b.topShare;
      else diff = a.flagged - b.flagged;
      return (diff * d) || (a.form < b.form ? -1 : 1);
    });
    var fh = el("thead"), fr = el("tr");
    var colDefs = [
      ["form", "Form", ""],
      ["caseType", "Case type", ""],
      ["flagged", "Sent back", "num"]
    ];
    if (curHasSubs) colDefs.push(["share", tagFilter ? "Share w/ problem" : "Share sent back", "num"]);
    colDefs.push(["fixed", "Fixed at counter", "num"], ["topTag", "Top problem", ""], ["topShare", "Share with top problem", "num"]);
    colDefs.forEach(function (cd) {
      var active = formSort.col === cd[0], th = el("th", { "class": cd[2], "aria-sort": active ? (formSort.dir > 0 ? "ascending" : "descending") : "none" });
      if (cd[0] === "topTag") { th.textContent = cd[1]; fr.appendChild(th); return; }
      var b = el("button", { type: "button", "class": "sort-btn" }, cd[1] + (active ? (formSort.dir > 0 ? " \u2191" : " \u2193") : ""));
      b.addEventListener("click", function () {
        if (formSort.col === cd[0]) formSort.dir *= -1;
        else { formSort.col = cd[0]; formSort.dir = (cd[0] === "form" || cd[0] === "caseType") ? 1 : -1; }
        renderFormsTable(rs, every);
      });
      th.appendChild(b); fr.appendChild(th);
    });
    fh.appendChild(fr); ft.appendChild(fh);

    var fb = el("tbody"), colSpan = colDefs.length;
    rows.forEach(function (row) {
      var open = expandedForm === row.form;
      var tr = el("tr");
      var tdForm = el("td");
      var btn = el("button", { type: "button", "class": "linkish", "aria-expanded": open ? "true" : "false" }, (open ? "\u25be " : "\u25b8 ") + row.form);
      btn.addEventListener("click", function () { expandedForm = open ? "" : row.form; renderFormsTable(rs, every); });
      tdForm.appendChild(btn); tr.appendChild(tdForm);
      tr.appendChild(el("td", null, row.caseType));
      tr.appendChild(el("td", { "class": "num" }, row.flagged.toLocaleString()));
      if (curHasSubs) tr.appendChild(el("td", { "class": "num" }, row.shareLabel));
      tr.appendChild(el("td", { "class": "num" }, row.fixedLabel));
      tr.appendChild(el("td", null, row.topTag));
      tr.appendChild(el("td", { "class": "num" }, row.topTag ? row.topShare + "%" : ""));
      fb.appendChild(tr);

      if (open) {
        var det = el("tr", { "class": "form-detail" });
        var td = el("td", { colspan: String(colSpan) });
        var wrap = el("div", { "class": "form-drill" });
        var left = el("div");
        left.appendChild(el("div", { "class": "label-sm" }, "All problems on this form"));
        var bx = el("div", { "class": "bars" });
        bars(bx, topEntries(countTags(row.rs)), row.rs.length);
        left.appendChild(bx);
        wrap.appendChild(left);

        var right = el("div");
        var oc = {}; row.rs.forEach(function (r) { oc[r.outcome] = (oc[r.outcome] || 0) + 1; });
        right.appendChild(el("div", { "class": "label-sm" }, "Outcomes"));
        right.appendChild(el("p", { "class": "hint" }, OUTCOMES.map(function (o) { return outcomeShort(o) + " " + pct(oc[o] || 0, row.rs.length); }).join(" \u00b7 ")));
        right.appendChild(el("div", { "class": "label-sm", style: "margin-top:12px" }, "Top counties for this form"));
        var byC = {}; row.rs.forEach(function (r) { byC[r.county] = (byC[r.county] || 0) + 1; });
        var ul = el("ul");
        topEntries(byC).slice(0, 5).forEach(function (c) { ul.appendChild(el("li", null, c[0] + ": " + c[1] + " (" + pct(c[1], row.rs.length) + ")")); });
        right.appendChild(ul);
        var act = el("div", { "class": "actions", style: "margin-top:12px" });
        var filt = el("button", { type: "button", "class": "btn secondary sm" }, activeForm === row.form ? "Clear form filter" : "Filter dashboard to this form");
        filt.addEventListener("click", function () { activeForm = activeForm === row.form ? "" : row.form; renderDashboard(); });
        act.appendChild(filt);
        right.appendChild(act);
        wrap.appendChild(right);
        td.appendChild(wrap); det.appendChild(td); fb.appendChild(det);
      }
    });
    ft.appendChild(fb);
  }

  ["countySearch", "countyRegion", "countyTier"].forEach(function (id) {
    $(id).addEventListener(id === "countySearch" ? "input" : "change", function () {
      var rs = filtered(), every = curHasSubs ? filtered(false, true) : rs;
      renderHeatTable(rs, every, topEntries(countTags(rs)));
    });
  });
  $("countyShowAll").addEventListener("click", function () {
    countyShowAll = !countyShowAll;
    var rs = filtered(), every = curHasSubs ? filtered(false, true) : rs;
    renderHeatTable(rs, every, topEntries(countTags(rs)));
  });
  ["cmpC1", "cmpC2", "cmpC3"].forEach(function (id) { $(id).addEventListener("change", renderCountyCompare); });

  function renderDashboard() {
    var rs = filtered(), every = curHasSubs ? filtered(false, true) : rs;
    var tc = countTags(rs), te = topEntries(tc), tagFilter = $("fTag").value;
    renderDataLine();
    renderFlag();
    renderActiveFilters();
    // KPIs
    var k = $("kpis"); k.innerHTML = "";
    var byCounty = {}; rs.forEach(function (r) { byCounty[r.county] = (byCounty[r.county] || 0) + 1; });
    var topC = topEntries(byCounty)[0];
    var fixed = rs.filter(function (r) { return r.outcome === "Fixed at counter"; }).length;
    var multi = rs.filter(function (r) { return r.tags.length > 1; }).length;
    var countyCount = Object.keys(byCounty).length;
    function kpi(label, v, s, small) { var d = el("div", { "class": "kpi" }); d.appendChild(el("div", { "class": "label-sm" }, label)); d.appendChild(el("div", { "class": "v" + (small ? " sm" : "") }, v)); d.appendChild(el("div", { "class": "s" }, s)); k.appendChild(d); }
    var everyF = every.filter(function (r) { return isFlagged(r) && (!tagFilter || r.tags.indexOf(tagFilter) >= 0); }).length;
    kpi("Filings sent back", rs.length.toLocaleString(), curHasSubs ? pct(everyF, every.length) + " of " + every.length.toLocaleString() + " filings " + (tagFilter ? "had this problem" : "were sent back") : "in the selected months");
    kpi("Most common problem", te.length ? te[0][0] : "None", te.length ? "on " + Math.round(te[0][1] / rs.length * 100) + "% of filings sent back" : "", true);
    kpi("County with most", topC ? topC[0] : "None", topC ? topC[1].toLocaleString() + " sent back across " + countyCount + (dataMode === "sample" ? " of 92 counties" : " counties") : "", true);
    kpi("More than one problem", rs.length ? Math.round(multi / rs.length * 100) + "%" : "0%", rs.length ? pct(fixed, rs.length) + " fixed at counter" : "of filings sent back");

    $("barsNote").textContent = "out of " + rs.length.toLocaleString() + " filings sent back";
    bars($("bars"), te, rs.length, segValue("barsBy") === "share", function (tag) {
      $("fTag").value = $("fTag").value === tag ? "" : tag;
      renderDashboard();
    }, tagFilter);
    var oc = {}; rs.forEach(function (r) { oc[r.outcome] = (oc[r.outcome] || 0) + 1; });
    bars($("outBars"), OUTCOMES.filter(function (o) { return oc[o]; }).map(function (o) { return [o, oc[o]]; }), rs.length);
    renderProblemsExtras(rs, te);

    renderHeatTable(rs, every, te);
    renderCountyCompare();
    renderFormsTable(rs, every);

    renderMap();
    var found = renderInsights(rs, every);
    renderSummary(rs, every, te, topC, found);
    renderTrendChart(rs, every);
    renderTimes(rs, every);
    renderTrends(rs);
    fillEvents();
    renderEvent();
    markStuck();
    if (typeof writeUrlParams === "function") writeUrlParams();
  }

  // ---------- Data line: which data is showing ----------
  function renderDataLine() {
    var box = $("dataLine"); box.innerHTML = "";
    var p = el("p", { "class": "hint", id: "dataText", tabindex: "-1" });
    if (dataMode === "sample") {
      p.appendChild(document.createTextNode("Showing the made-up sample: " + COUNTIES.length + " of 92 Indiana counties (~90% of the state), January to October 2026. To try your own export, use "));
      p.appendChild(el("a", { href: "#import" }, "Import"));
      p.appendChild(document.createTextNode("."));
      box.appendChild(p);
      return;
    }
    var sentN = records.filter(function (r) { return r.sentToModel; }).length;
    p.textContent = "Showing only your rows: " + records.length.toLocaleString() + " filings from " + myLabel + ", " + monthLabel(curMonths[0]) + " to " + monthLabel(curMonths[curMonths.length - 1]) + ". "
      + (sentN ? "They stay in this browser, except " + sentN + (sentN === 1 ? " reason" : " reasons") + " the keyword rules could not sort, sent to " + MODEL_NAME + " with names and numbers taken out." : "They stay in this browser and are not sent anywhere.");
    box.appendChild(p);
    var b = el("button", { type: "button", "class": "linkish" }, "Show the made-up sample");
    b.addEventListener("click", function () { useData("sample"); var t = $("dataText"); if (t) t.focus(); });
    box.appendChild(b);
  }
