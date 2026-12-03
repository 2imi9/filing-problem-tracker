  // ---------- Tab 1: dashboard ----------
  var monthsAll = [];  // the made-up sample's months
  for (var m = 1; m <= 10; m++) monthsAll.push("2026-" + pad(m));
  // Lists for the filters and the map, from whichever data is showing.
  var curMonths = monthsAll, curCounties = COUNTIES, curCases = caseNames, curHasSubs = false;
  // Every month from the first to the last; past five years only the months that have rows, so one stray old
  // date cannot hide the rest behind a long list.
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
    var keep = { fCounty: $("fCounty").value, fCase: $("fCase").value, fFrom: $("fFrom").value, fTo: $("fTo").value };
    fillSelect($("fCounty"), curCounties, "All counties");
    fillSelect($("fCase"), curCases, "All case types");
    var mo = curMonths.map(function (x) { return { value: x, label: monthLabel(x) }; });
    fillSelect($("fFrom"), mo); fillSelect($("fTo"), mo);
    $("fCounty").value = curCounties.indexOf(keep.fCounty) >= 0 ? keep.fCounty : "";
    $("fCase").value = curCases.indexOf(keep.fCase) >= 0 ? keep.fCase : "";
    $("fFrom").value = curMonths.indexOf(keep.fFrom) >= 0 ? keep.fFrom : curMonths[0];
    $("fTo").value = curMonths.indexOf(keep.fTo) >= 0 ? keep.fTo : curMonths[curMonths.length - 1];
    if (!curHasSubs) mapByRate = false;
  }
  function useData(mode) {
    dataMode = mode;
    records = mode === "mine" ? myRecords : sampleRecords;
    if (mode === "sample" && addedHow === "only") { addedText = null; addedHow = ""; if (!$("previewPanel").hidden && !sorting) previewReady(); }
    mapNote = "";
    $("fCounty").value = ""; $("fCase").value = ""; $("fFrom").value = ""; $("fTo").value = "";
    refreshDims();
    fillMark(); fillEvents();
    if (currentView === "dashboard") renderDashboard(); else renderFlag();
  }
  function renderFlag() {
    $("sampleFlag").textContent = dataMode === "mine" ? "Prototype. Showing rows you loaded." : "Prototype. All data is made up.";
  }
  refreshDims();
  ["fCounty", "fCase", "fFrom", "fTo"].forEach(function (id) { $(id).addEventListener("change", renderDashboard); });
  // On a wide screen the filters stay under the tabs (styles.css). Once they are held there they get a line underneath.
  function markStuck() {
    var bar = $("filterBar"), cs = getComputedStyle(bar);
    bar.classList.toggle("stuck", cs.position === "sticky" && window.scrollY > 0 && bar.getBoundingClientRect().top <= parseFloat(cs.top) + 1);
  }
  window.addEventListener("scroll", markStuck, { passive: true });
  window.addEventListener("resize", markStuck);

  // ---------- Dashboard tabs: one kind of data at a time ----------
  var DTABS = ["overview", "problems", "counties", "forms", "time"], dtab = "overview";
  function showDtab(name, focus) {
    dtab = name;
    DTABS.forEach(function (n) {
      var on = n === name, b = $("st-" + n);
      $("tab-" + n).hidden = !on;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    });
    if (focus) $("st-" + name).focus();
    markStuck();
  }
  DTABS.forEach(function (n, i) {
    var b = $("st-" + n);
    b.addEventListener("click", function () { showDtab(n); });
    b.addEventListener("keydown", function (e) {  // arrow keys move between tabs, as in any tab list
      var to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? DTABS.length - 1 : null;
      if (to === null) return;
      e.preventDefault();
      showDtab(DTABS[(to + DTABS.length) % DTABS.length], true);
    });
  });

  // ---------- Two-way switches (Number or Share) ----------
  function segValue(id) { var b = $(id).querySelector('[aria-pressed="true"]'); return b ? b.getAttribute("data-v") : ""; }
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
  function fillMark() {
    fillSelect($("mkCounty"), curCounties, "All counties");
    fillSelect($("mkCase"), curCases, "All case types");
    if (!$("mkTag").options.length) { fillSelect($("mkTag"), TAGS); $("mkTag").value = TAGS[0]; }
    // A change needs at least one month of data before it and a day of data after it.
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
    var county = $("mkCounty").value, ct = $("mkCase").value, tag = $("mkTag").value;
    var when = MONTHS[+date.slice(5, 7) - 1] + " " + +date.slice(8, 10);
    var ev = { id: "mine-" + myEvents.length + "-" + date + "-" + hashText(name), name: name + " (" + (county || "all counties") + ", " + when + ")", date: date, county: county, caseType: ct, tag: tag,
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

  // Flagged filings that match the filters. withAccepted gives instead every filing with a known status, accepted
  // or not, for shares of filings sent; rows whose status is unknown are left out of those shares.
  function filtered(anyCounty, withAccepted) {
    var c = anyCounty ? "" : $("fCounty").value, ct = $("fCase").value, from = $("fFrom").value, to = $("fTo").value;
    if (from > to) { var x = from; from = to; to = x; }
    return records.filter(function (r) {
      if (withAccepted ? r.known === false : r.outcome === ACCEPTED) return false;
      var ym = r.date.slice(0, 7);
      return (!c || r.county === c) && (!ct || r.caseType === ct) && ym >= from && ym <= to;
    });
  }
  function countTags(rs) {
    var counts = {}; rs.forEach(function (r) { r.tags.forEach(function (t) { if (t !== NEEDS_REVIEW) counts[t] = (counts[t] || 0) + 1; }); });
    return counts;
  }
  function topEntries(counts) { return Object.keys(counts).map(function (k) { return [k, counts[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); }
  function bars(container, entries, total, asShare) {
    container.innerHTML = "";
    var max = entries.reduce(function (m, e) { return Math.max(m, e[1]); }, 0) || 1;
    entries.forEach(function (e) {
      var row = el("div", { "class": "bar-row" });
      row.appendChild(el("div", null, e[0]));
      var tr = el("div", { "class": "bar-track" }); var fill = el("div", { "class": "bar-fill" }); fill.style.width = (e[1] / max * 100) + "%"; tr.appendChild(fill);
      row.appendChild(tr);
      row.appendChild(el("div", { "class": "n", title: asShare ? e[1] + " filings" : (total ? Math.round(e[1] / total * 100) + "% of filings sent back" : "") }, asShare ? pct(e[1], total) : String(e[1])));
      container.appendChild(row);
    });
    if (!entries.length) container.appendChild(el("p", { "class": "hint" }, "No filings sent back match these filters."));
  }

  function pct(a, b) { return b ? Math.round(a / b * 100) + "%" : "0%"; }
  function isFlagged(r) { return r.outcome !== ACCEPTED; }
  // Filings sent and how many of them were flagged, per key, over rows with a known status.
  function sentCounts(list, key) {
    var out = {}; list.forEach(function (r) { var k = key(r), c = out[k] || (out[k] = { n: 0, f: 0 }); c.n++; if (isFlagged(r)) c.f++; });
    return out;
  }
  function share(c) { return c && c.n ? pct(c.f, c.n) : "n/a"; }  // n/a: no filings with a known status
  function renderDashboard() {
    var rs = filtered(), every = curHasSubs ? filtered(false, true) : rs;
    var tc = countTags(rs), te = topEntries(tc);
    renderDataLine();
    renderFlag();
    // KPIs
    var k = $("kpis"); k.innerHTML = "";
    var byCounty = {}; rs.forEach(function (r) { byCounty[r.county] = (byCounty[r.county] || 0) + 1; });
    var topC = topEntries(byCounty)[0];
    var fixed = rs.filter(function (r) { return r.outcome === "Fixed at counter"; }).length;
    var multi = rs.filter(function (r) { return r.tags.length > 1; }).length;
    function kpi(label, v, s, small) { var d = el("div", { "class": "kpi" }); d.appendChild(el("div", { "class": "label-sm" }, label)); d.appendChild(el("div", { "class": "v" + (small ? " sm" : "") }, v)); d.appendChild(el("div", { "class": "s" }, s)); k.appendChild(d); }
    var everyF = every.filter(isFlagged).length;
    kpi("Filings sent back", rs.length.toLocaleString(), curHasSubs ? pct(everyF, every.length) + " of " + every.length.toLocaleString() + " filings were sent back" : "in the selected months");
    kpi("Most common problem", te.length ? te[0][0] : "None", te.length ? "on " + Math.round(te[0][1] / rs.length * 100) + "% of filings sent back" : "", true);
    kpi("County with most", topC ? topC[0] : "None", topC ? topC[1] + " filings sent back" : "", true);
    kpi("More than one problem", rs.length ? Math.round(multi / rs.length * 100) + "%" : "0%", "of filings sent back");

    $("barsNote").textContent = "out of " + rs.length.toLocaleString() + " filings sent back";
    bars($("bars"), te, rs.length, segValue("barsBy") === "share");
    var oc = {}; rs.forEach(function (r) { oc[r.outcome] = (oc[r.outcome] || 0) + 1; });
    bars($("outBars"), OUTCOMES.filter(function (o) { return oc[o]; }).map(function (o) { return [o, oc[o]]; }), rs.length);

    // Heat table
    var heat = $("heat"); heat.innerHTML = "";
    var cols = te.slice(0, 6).map(function (e) { return e[0]; });
    var thead = el("thead"), hr = el("tr");
    hr.appendChild(el("th", null, "County"));
    cols.forEach(function (c) { hr.appendChild(el("th", { "class": "num" }, c)); });
    hr.appendChild(el("th", { "class": "num right" }, "All sent back"));
    if (curHasSubs) hr.appendChild(el("th", { "class": "num right" }, "Share sent back"));
    thead.appendChild(hr); heat.appendChild(thead);
    var sentBy = curHasSubs ? sentCounts(every, function (r) { return r.county; }) : {};
    var tb = el("tbody"), maxCell = 1, grid = {};
    var countiesShown = $("fCounty").value ? [$("fCounty").value] : curCounties.filter(function (c) { return dataMode === "sample" ? COUNTIES.indexOf(c) >= 0 || byCounty[c] : byCounty[c] || sentBy[c]; });
    var heatShare = segValue("heatBy") === "share";  // share: of that county's filings sent back, so a small county compares with a big one
    function cellOf(c, t) { var v = grid[c][t] || 0; return heatShare ? (byCounty[c] ? v / byCounty[c] : 0) : v; }
    countiesShown.forEach(function (c) { grid[c] = countTags(rs.filter(function (r) { return r.county === c; })); });
    countiesShown.forEach(function (c) { cols.forEach(function (t) { maxCell = Math.max(maxCell, cellOf(c, t)); }); });
    if (heatShare) { maxCell = 0.01; countiesShown.forEach(function (c) { cols.forEach(function (t) { maxCell = Math.max(maxCell, cellOf(c, t)); }); }); }
    $("heatNote").textContent = heatShare ? "share of each county's filings sent back with each problem" : "filings sent back with each problem";
    countiesShown.forEach(function (c) {
      // The whole row goes to this county on the map; the name is a button so the keyboard can do it too.
      var tr = el("tr"), name = el("td");
      name.appendChild(el("button", { type: "button", "class": "linkish", title: isCounty(c) ? "See " + c + " on the map" : "Show only " + c }, c));
      tr.appendChild(name);
      // A click that ends a text selection is not a request to go to the map.
      tr.addEventListener("click", function (e) { if (!e.target.closest("button") && String(window.getSelection())) return; showOnMap(c); });
      cols.forEach(function (t) {
        var v = cellOf(c, t);
        var td = el("td", { "class": "heat", title: (grid[c][t] || 0) + " of " + (byCounty[c] || 0) + " filings sent back" }, heatShare ? Math.round(v * 100) + "%" : String(v));
        td.style.background = "color-mix(in srgb, var(--accent) " + Math.round(Math.min(1, v / maxCell) * 45) + "%, var(--surface))";
        tr.appendChild(td);
      });
      tr.appendChild(el("td", { "class": "num" }, String(byCounty[c] || 0)));
      if (curHasSubs) tr.appendChild(el("td", { "class": "num" }, share(sentBy[c])));
      tb.appendChild(tr);
    });
    heat.appendChild(tb);

    // Forms table
    var ft = $("forms"); ft.innerHTML = "";
    var fh = el("thead"), fr = el("tr");
    var formSent = curHasSubs ? sentCounts(every, function (r) { return r.form || "(not given)"; }) : {};
    (curHasSubs ? ["Form", "Case type", "Sent back", "Share sent back", "Top problem", "Share with top problem"] : ["Form", "Case type", "Sent back", "Top problem", "Share with top problem"]).forEach(function (h) { fr.appendChild(el("th", h === "Sent back" || /^Share/.test(h) ? { "class": "num" } : null, h)); });
    fh.appendChild(fr); ft.appendChild(fh);
    var fb = el("tbody"), byForm = {};
    rs.forEach(function (r) { var key = r.form || "(not given)"; (byForm[key] = byForm[key] || { ct: r.caseType, rs: [] }).rs.push(r); });
    Object.keys(byForm).sort(function (a, b) { return byForm[b].rs.length - byForm[a].rs.length; }).forEach(function (f) {
      var g = byForm[f], top = topEntries(countTags(g.rs))[0];
      var tr = el("tr");
      tr.appendChild(el("td", null, f));
      tr.appendChild(el("td", null, g.ct));
      tr.appendChild(el("td", { "class": "num" }, String(g.rs.length)));
      if (curHasSubs) tr.appendChild(el("td", { "class": "num" }, share(formSent[f])));
      tr.appendChild(el("td", null, top ? top[0] : ""));
      tr.appendChild(el("td", { "class": "num" }, top ? Math.round(top[1] / g.rs.length * 100) + "%" : ""));
      fb.appendChild(tr);
    });
    ft.appendChild(fb);

    renderMap();
    var found = renderInsights(rs, every);
    renderSummary(rs, every, te, topC, found);
    renderTimes(rs, every);
    renderTrends(rs);
    fillEvents();
    renderEvent();
    markStuck();
  }

  // ---------- Data line: which data is showing ----------
  function renderDataLine() {
    var box = $("dataLine"); box.innerHTML = "";
    var p = el("p", { "class": "hint", id: "dataText", tabindex: "-1" });
    if (dataMode === "sample") {
      p.appendChild(document.createTextNode("Showing the made-up sample: 8 pilot counties, January to October 2026. To try your own export, use "));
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

