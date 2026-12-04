  // ---------- Monthly trend chart + When flagged filings were sent ----------
  var DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  var BANDS = [["Before 8 am", 0, 8], ["8 am to noon", 8, 12], ["Noon to 5 pm", 12, 17], ["After 5 pm", 17, 24]];
  function dayIndex(date) { return (new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)).getDay() + 6) % 7; }
  function bandIndex(time) { var h = +time.slice(0, 2); for (var i = 0; i < BANDS.length; i++) if (h >= BANDS[i][1] && h < BANDS[i][2]) return i; return -1; }
  function offHours(r) { var h = +r.time.slice(0, 2); return dayIndex(r.date) >= 5 || h < 8 || h >= 17; }

  var trendByRate = false, timeByRate = false;
  $("trendBy").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-v]"); if (!b) return;
    trendByRate = b.getAttribute("data-v") === "share";
    $("trendBy").querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
    var rs = filtered(), every = curHasSubs ? filtered(false, true) : rs;
    renderTrendChart(rs, every);
  });
  $("trendSeries").addEventListener("change", function () {
    var rs = filtered(), every = curHasSubs ? filtered(false, true) : rs;
    renderTrendChart(rs, every);
  });
  $("timeBy").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-v]"); if (!b) return;
    timeByRate = b.getAttribute("data-v") === "share";
    $("timeBy").querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
    var rs = filtered(), every = curHasSubs ? filtered(false, true) : rs;
    renderTimes(rs, every);
  });

  function renderTrendChart(rs, every) {
    var sel = $("trendSeries"), prev = sel.value;
    var te = topEntries(countTags(rs));
    var opts = [{ value: "", label: "All filings sent back" }];
    te.slice(0, 6).forEach(function (t) { opts.push({ value: "tag:" + t[0], label: "Problem: " + t[0] }); });
    curCases.forEach(function (ct) { opts.push({ value: "case:" + ct, label: "Case type: " + ct }); });
    fillSelect(sel, opts);
    if (opts.some(function (o) { return o.value === prev; })) sel.value = prev;
    var pick = sel.value;

    $("trendBy").hidden = !curHasSubs;
    if (!curHasSubs) trendByRate = false;
    $("trendBy").querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", (x.getAttribute("data-v") === "share") === trendByRate ? "true" : "false"); });

    var from = $("fFrom").value, to = $("fTo").value; if (from > to) { var x = from; from = to; to = x; }
    var ms = curMonths.filter(function (m) { return m >= from && m <= to; });
    var end = lastDay(), partial = end && +end.slice(8, 10) < 25 ? end.slice(0, 7) : "";
    var isTagS = pick.indexOf("tag:") === 0 ? pick.slice(4) : "";
    var isCaseS = pick.indexOf("case:") === 0 ? pick.slice(5) : "";
    var tagFilter = $("fTag").value;
    var everyMatch = every.filter(function (r) { return !isCaseS || r.caseType === isCaseS; });

    var series = ms.map(function (ym) {
      var mRs = rs.filter(function (r) {
        return r.date.slice(0, 7) === ym && (!isTagS || r.tags.indexOf(isTagS) >= 0) && (!isCaseS || r.caseType === isCaseS);
      });
      var n = mRs.length, tot = 0, rate = 0;
      if (curHasSubs) {
        var mEv = everyMatch.filter(function (r) { return r.date.slice(0, 7) === ym; });
        tot = mEv.length;
        var flaggedKnown = mEv.filter(function (r) {
          return isFlagged(r) && (!tagFilter || r.tags.indexOf(tagFilter) >= 0) && (!isTagS || r.tags.indexOf(isTagS) >= 0);
        }).length;
        rate = tot ? Math.round(flaggedKnown / tot * 100) : 0;
      }
      return { ym: ym, n: n, tot: tot, rate: rate, val: trendByRate ? rate : n };
    });

    $("trendChartNote").textContent = (trendByRate ? "share sent back per month" : "filings sent back per month") + (pick ? " (" + (isTagS || isCaseS) + ")" : "");
    var svg = $("trendChart"), W = 760, H = 240, L = 44, R = 16, T = 20, B = 34;
    var max = Math.max(trendByRate ? 10 : 4, Math.max.apply(null, series.map(function (s) { return s.val; })));
    var step = trendByRate ? (max <= 25 ? 5 : 10) : (max <= 10 ? 2 : max <= 30 ? 5 : max <= 100 ? 20 : max <= 300 ? 50 : 100);
    var yMax = Math.ceil(max / step) * step;
    function px(i) { return L + i * (W - L - R) / Math.max(1, series.length - 1); }
    function py(v) { return T + (H - T - B) * (1 - v / yMax); }
    var years = ms.length && ms[0].slice(0, 4) !== ms[ms.length - 1].slice(0, 4);
    var labelEvery = Math.max(1, Math.ceil(ms.length / (years ? 8 : 12)));
    var parts = [];
    for (var v = 0; v <= yMax; v += step) {
      parts.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + py(v) + '" y2="' + py(v) + '" stroke="var(--line)" stroke-width="1"/>');
      parts.push('<text x="' + (L - 8) + '" y="' + (py(v) + 4) + '" text-anchor="end">' + v + (trendByRate ? "%" : "") + '</text>');
    }
    series.forEach(function (s, i) {
      if (i % labelEvery === 0 || i === series.length - 1) {
        parts.push('<text x="' + px(i) + '" y="' + (H - 12) + '" text-anchor="middle">' + shortMonth(s.ym, years) + '</text>');
      }
    });
    // Event markers in range
    function escXml(s) { return String(s).replace(/[&<>"]/g, function (c) { return c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&quot;"; }); }
    var shownEv = 0;
    evList().forEach(function (ev) {
      var evYm = ev.date.slice(0, 7), ei = ms.indexOf(evYm);
      if (ei < 0) return;
      var day = +ev.date.slice(8, 10), dx = ms.length > 1 ? px(1) - px(0) : 0;
      var ex = Math.max(L, Math.min(W - R, px(ei) + (day - 1) / 30 * dx - dx / 2));
      var ly = T + 10 + (shownEv % 2) * 12;
      shownEv++;
      parts.push('<line x1="' + ex + '" x2="' + ex + '" y1="' + T + '" y2="' + (H - B) + '" stroke="var(--warn)" stroke-width="1.6" stroke-dasharray="5 4"><title>' + escXml(ev.name) + '</title></line>');
      parts.push('<text x="' + Math.min(W - R - 60, ex + 4) + '" y="' + ly + '" style="fill:var(--warn); font-size:9.5px">' + escXml(ev.name.split(" (")[0].slice(0, 18)) + '</text>');
    });
    if (series.length > 1) {
      parts.push('<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="' + series.map(function (s, i) { return px(i) + "," + py(s.val); }).join(" ") + '"/>');
    }
    series.forEach(function (s, i) {
      var isPart = s.ym === partial;
      parts.push('<circle cx="' + px(i) + '" cy="' + py(s.val) + '" r="' + (isPart ? 5 : 3.5) + '" fill="' + (isPart ? "var(--surface)" : "var(--accent)") + '" stroke="var(--accent)" stroke-width="2"><title>' + monthLabel(s.ym) + ": " + (trendByRate ? s.rate + "% (" + s.n + " of " + s.tot + ")" : s.n + " sent back") + (isPart ? " (month in progress)" : "") + '</title></circle>');
    });
    svg.innerHTML = parts.join("");
    svg.setAttribute("aria-label", "Monthly " + (trendByRate ? "share sent back" : "filings sent back") + ": " + series.map(function (s) { return monthLabel(s.ym) + " " + s.val + (trendByRate ? "%" : ""); }).join(", "));

    // Accessible data table
    var tbl = $("trendTable"); tbl.innerHTML = "";
    var th = el("thead"), hr = el("tr");
    (curHasSubs ? ["Month", "Sent back", "Filings sent", "Share sent back"] : ["Month", "Sent back"]).forEach(function (h, i) {
      hr.appendChild(el("th", i ? { "class": "num" } : null, h));
    });
    th.appendChild(hr); tbl.appendChild(th);
    var tb = el("tbody");
    series.forEach(function (s) {
      var tr = el("tr");
      tr.appendChild(el("td", null, monthLabel(s.ym) + (s.ym === partial ? " (in progress)" : "")));
      tr.appendChild(el("td", { "class": "num" }, s.n.toLocaleString()));
      if (curHasSubs) {
        tr.appendChild(el("td", { "class": "num" }, s.tot.toLocaleString()));
        tr.appendChild(el("td", { "class": "num" }, s.rate + "%"));
      }
      tb.appendChild(tr);
    });
    tbl.appendChild(tb);
  }

  function renderTimes(rs, every) {
    var t = $("times"); t.innerHTML = "";
    var timed = rs.filter(function (r) { return r.time; }).length, bands = (curHasSubs ? every : rs).some(function (r) { return r.time; }), nCols = bands ? BANDS.length : 1;
    $("timeBy").hidden = !(curHasSubs && bands);
    if (!(curHasSubs && bands)) timeByRate = false;
    $("timeBy").querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", (x.getAttribute("data-v") === "share") === timeByRate ? "true" : "false"); });

    function grid(list) {
      var g = DAYS.map(function () { var a = []; for (var i = 0; i <= nCols; i++) a.push(0); return a; });
      list.forEach(function (r) { var d = dayIndex(r.date); g[d][nCols]++; if (!bands) g[d][0]++; else if (r.time) g[d][bandIndex(r.time)]++; });
      return g;
    }
    var tagFilter = $("fTag").value;
    var gf = grid(rs), ga = curHasSubs ? grid(every) : null;
    var gk = curHasSubs ? grid(every.filter(function (r) { return isFlagged(r) && (!tagFilter || r.tags.indexOf(tagFilter) >= 0); })) : null;
    var maxCell = timeByRate ? 0.01 : 1;
    DAYS.forEach(function (d, di) {
      for (var i = 0; i < nCols; i++) {
        var v = timeByRate && ga ? (ga[di][i] ? gk[di][i] / ga[di][i] : 0) : gf[di][i];
        maxCell = Math.max(maxCell, v);
      }
    });
    var hr = el("tr"); hr.appendChild(el("th", null, "Day"));
    (bands ? BANDS.map(function (b) { return b[0]; }) : ["Any time"]).forEach(function (h) { hr.appendChild(el("th", { "class": "num" }, h)); });
    hr.appendChild(el("th", { "class": "num" }, "All"));
    var th = el("thead"); th.appendChild(hr); t.appendChild(th);
    var tb = el("tbody");
    DAYS.forEach(function (d, di) {
      var tr = el("tr"); tr.appendChild(el("td", null, d));
      for (var i = 0; i < nCols; i++) {
        var v = timeByRate && ga ? (ga[di][i] ? gk[di][i] / ga[di][i] : 0) : gf[di][i];
        var txt = timeByRate && ga ? (ga[di][i] ? Math.round(v * 100) + "%" : "n/a") : String(gf[di][i]);
        var td = el("td", { "class": "heat", title: ga ? gk[di][i] + " of " + ga[di][i] + " filings sent back" : "" }, txt);
        td.style.background = "color-mix(in srgb, var(--accent) " + Math.round(Math.min(1, v / maxCell) * 45) + "%, var(--surface))";
        tr.appendChild(td);
      }
      var rowEnd = timeByRate && ga ? (ga[di][nCols] ? pct(gk[di][nCols], ga[di][nCols]) : "n/a") : String(gf[di][nCols]);
      tr.appendChild(el("td", { "class": "num" }, rowEnd));
      tb.appendChild(tr);
    });
    if (ga) {
      var sr = el("tr", { "class": timeByRate ? "bench-row" : "" }); sr.appendChild(el("td", null, "Share sent back"));
      for (var i = 0; i <= nCols; i++) {
        var f = 0, a = 0; DAYS.forEach(function (d, di) { f += gk[di][i]; a += ga[di][i]; });
        sr.appendChild(el("td", { "class": i < nCols ? "mid" : "num" }, pct(f, a)));
      }
      tb.appendChild(sr);
    }
    t.appendChild(tb);
    $("timeNote").textContent = bands ? (timeByRate ? "share sent back by day and time sent" : "by day of the week and time sent") : "by day of the week";
    var untimed = rs.length - timed;
    $("timeHint").textContent = (!rs.length ? "No filings sent back match these filters. " : "")
      + (bands ? "Office hours are 8 am to 5 pm. " + (untimed ? untimed + " filings sent back have no time, so they count only under All. " : "") : "This data has no times, so only the day of the week is shown. ")
      + (dataMode === "sample" ? "Times in the sample are made up." : "");

    // Which problem spikes most outside office hours?
    var timedF = rs.filter(function (r) { return r.time; });
    var ah = $("afterHoursNote");
    if (timedF.length >= 30) {
      var offRs = timedF.filter(offHours), onRs = timedF.filter(function (r) { return !offHours(r); });
      var offC = countTags(offRs), onC = countTags(onRs), bestSpike = null;
      if (offRs.length >= 10 && onRs.length >= 10) {
        TAGS.forEach(function (tg) {
          var oN = offC[tg] || 0, iN = onC[tg] || 0;
          var oP = oN / offRs.length, iP = iN / onRs.length, gap = oP - iP;
          if (oN >= 10 && gap >= 0.03 && (!bestSpike || gap > bestSpike.gap)) bestSpike = { tag: tg, oP: oP, iP: iP, gap: gap };
        });
      }
      if (bestSpike) {
        ah.textContent = "After hours, \u201c" + bestSpike.tag.toLowerCase() + "\u201d accounts for " + Math.round(bestSpike.oP * 100) + "% of sent-back filings, vs. " + Math.round(bestSpike.iP * 100) + "% during office hours.";
        ah.hidden = false;
      } else ah.hidden = true;
    } else ah.hidden = true;
  }

  // ---------- Where to act first ----------
  var FIXES = {
    "Missing signature": "Make the signature line hard to miss, for example a short checklist at the end of the form.",
    "Wrong form": "Make the right form easier to find, for example a form finder or plainer form names.",
    "Wrong county or court": "Add a short note on which county and court to file in.",
    "Missing required details": "Add prompts on the form for the details clerks most often find missing.",
    "Missing fee or fee waiver": "Show the fee and the fee waiver option before people send the filing.",
    "Citation not found or wrong": "Point filers to where they can check a case or statute number.",
    "Missing addresses for service": "Make the address for service a required field.",
    "Not verified or notarized": "Explain the verification statement, or where to find a notary, on the form itself.",
    "Pages missing or unreadable": "Check page count and readability when the file is uploaded.",
    "Missing repeated-conduct facts": "Give filers a short guide asking them to describe every incident, not only the latest one."
  };
  function renderInsights(rs, every) {
    var list = $("insights"); list.innerHTML = "";
    var items = [], oneCounty = $("fCounty").value;
    var pairs = {}, formN = {};
    rs.forEach(function (r) {
      var f = r.form || "(form not given)";
      formN[f] = (formN[f] || 0) + 1;
      r.tags.forEach(function (t) {
        if (t === NEEDS_REVIEW) return;
        var key = f + "\u0000" + t, pr = pairs[key] || (pairs[key] = { form: f, tag: t, n: 0, counties: {} });
        pr.n++; pr.counties[r.county] = (pr.counties[r.county] || 0) + 1;
      });
    });
    var ranked = Object.keys(pairs).map(function (k) { return pairs[k]; }).filter(function (pr) { return pr.n >= 3; })
      .sort(function (a, b) { return b.n - a.n || (a.form + a.tag < b.form + b.tag ? -1 : 1); });
    function pairItem(pr) {
      var tc = topEntries(pr.counties)[0], many = Object.keys(pr.counties).length > 1;
      var savedEst = Math.max(1, Math.round(pr.n / 2));
      return {
        pair: pr,
        head: pr.form + ": " + pr.n.toLocaleString() + " sent back for \u201c" + pr.tag.toLowerCase() + "\u201d.",
        body: "That is " + pct(pr.n, formN[pr.form]) + " of the filings sent back on this form." + (!oneCounty && many ? " " + tc[0] + (isCounty(tc[0]) ? " County" : "") + " has the most (" + tc[1] + ")." : "") + " Cutting this in half would avoid about " + savedEst.toLocaleString() + " sent-back filings in this period.",
        fix: FIXES[pr.tag],
        actLabel: "Filter to this form & problem",
        act: function () { activeForm = pr.form === "(form not given)" ? "" : pr.form; $("fTag").value = pr.tag; showDtab("forms"); renderDashboard(); }
      };
    }
    if (ranked[0]) items.push(pairItem(ranked[0]));
    if (curHasSubs && !oneCounty) {
      var byC = {}, allN = 0, allF = 0, best = null;
      var tagFilter = $("fTag").value;
      every.forEach(function (r) { var c = byC[r.county] || (byC[r.county] = { n: 0, f: 0 }); c.n++; allN++; if (isFlagged(r) && (!tagFilter || r.tags.indexOf(tagFilter) >= 0)) { c.f++; allF++; } });
      Object.keys(byC).sort().forEach(function (name) {
        var c = byC[name], oN = allN - c.n, oF = allF - c.f;
        if (c.n < 30 || oN < 30) return;
        var oR = oF / oN, extra = c.f - c.n * oR;
        if (c.f / c.n - oR >= 0.05 && extra >= 5 && (!best || extra > best.extra)) best = { name: name, c: c, oN: oN, oF: oF, extra: extra };
      });
      if (best) {
        var tp = topEntries(countTags(rs.filter(function (r) { return r.county === best.name; })))[0];
        items.push({
          head: best.name + (isCounty(best.name) ? " County" : "") + " sends back " + pct(best.c.f, best.c.n) + " of filings, against " + pct(best.oF, best.oN) + " in the other counties shown.",
          body: "That is about " + Math.round(best.extra).toLocaleString() + " more filings sent back than the other counties' share would give." + (tp ? " Its most common problem is \u201c" + tp[0].toLowerCase() + "\u201d, on " + tp[1] + " filings." : ""),
          fix: tp ? FIXES[tp[0]] : "",
          actLabel: "Focus on " + best.name + " County",
          act: function () { showOnMap(best.name); }
        });
      }
    }
    var second = ranked[0] ? ranked.filter(function (pr) { return pr.tag !== ranked[0].tag; })[0] : null;
    if (second) items.push(pairItem(second));
    var timedAll = every.filter(function (r) { return r.time; }), timedF = rs.filter(function (r) { return r.time; });
    var afterFix = "People filing alone after hours may need the help built into the form, or a help line with evening hours.";
    var tagFilter2 = $("fTag").value;
    if (curHasSubs && timedAll.length >= 40) {
      var offN = 0, offF = 0, onN = 0, onF = 0;
      timedAll.forEach(function (r) { var flagged = isFlagged(r) && (!tagFilter2 || r.tags.indexOf(tagFilter2) >= 0); if (offHours(r)) { offN++; if (flagged) offF++; } else { onN++; if (flagged) onF++; } });
      if (offN >= 20 && onN >= 20 && offF / offN - onF / onN >= 0.05)
        items.push({
          head: "Filings sent outside office hours are sent back more often: " + pct(offF, offN) + ", against " + pct(onF, onN) + " in office hours.",
          body: offN.toLocaleString() + " of " + timedAll.length.toLocaleString() + " filings were sent in the evening, at night or on a weekend.",
          fix: afterFix,
          actLabel: "See day & time breakdown",
          act: function () { showDtab("time"); }
        });
    } else if (!curHasSubs && timedF.length >= 30) {
      var off = timedF.filter(offHours).length;
      if (off / timedF.length >= 0.3) items.push({
        head: pct(off, timedF.length) + " of filings sent back were sent outside office hours.",
        body: "No one at the clerk's office could answer questions then.",
        fix: afterFix,
        actLabel: "See day & time breakdown",
        act: function () { showDtab("time"); }
      });
    }
    items.forEach(function (it) {
      var li = el("li");
      li.appendChild(el("strong", null, it.head));
      if (it.body) li.appendChild(el("p", null, it.body));
      if (it.fix) li.appendChild(el("p", { "class": "fix" }, "Possible fix: " + it.fix));
      if (it.act) {
        var row = el("div", { "class": "ins-acts" });
        var btn = el("button", { type: "button", "class": "linkish" }, it.actLabel || "Filter to this");
        btn.addEventListener("click", it.act);
        row.appendChild(btn);
        li.appendChild(row);
      }
      list.appendChild(li);
    });
    if (!items.length) list.appendChild(el("li", null, "Not enough filings sent back here to point anywhere yet."));
    return items;
  }

  // ---------- Trends: recent months against the months before, and a simple forecast ----------
  function renderTrends(rs) {
    var list = $("trends"); list.innerHTML = "";
    var from = $("fFrom").value, to = $("fTo").value; if (from > to) { var x = from; from = to; to = x; }
    var ms = curMonths.filter(function (m) { return m >= from && m <= to; });
    var end = lastDay(), part = end && +end.slice(8, 10) < 25 && ms[ms.length - 1] === end.slice(0, 7);
    var full = part ? ms.slice(0, -1) : ms, k = Math.min(3, Math.floor(full.length / 2)), items = [];
    function span(a) { return a.length === 1 ? monthLabel(a[0]) : MONTHS[+a[0].slice(5, 7) - 1] + " to " + monthLabel(a[a.length - 1]); }
    if (k < 1 || !rs.length) {
      list.appendChild(el("li", null, rs.length ? "Pick at least two full months in From and To to see a trend." : "No filings sent back match these filters."));
      return;
    }
    var recent = full.slice(-k), before = full.slice(-2 * k, -k);
    function inM(r, set) { return set.indexOf(r.date.slice(0, 7)) >= 0; }
    var rN = rs.filter(function (r) { return inM(r, recent); }), bN = rs.filter(function (r) { return inM(r, before); });
    var rAvg = rN.length / k, bAvg = bN.length / k;
    function change(a, b) { return b ? Math.round((a - b) / b * 100) : null; }
    var ch = change(rAvg, bAvg);
    items.push({
      head: "Filings sent back: about " + Math.round(rAvg) + " a month in " + span(recent) + ", against " + Math.round(bAvg) + " in " + span(before) + (ch === null ? "." : " (" + (ch > 0 ? "+" : "") + ch + "%)."),
      body: ch === null ? "" : (ch >= 10 ? "More filings are being sent back than before." : ch <= -10 ? "Fewer filings are being sent back than before." : "About the same as before.")
    });
    var rc = countTags(rN), bc = countTags(bN), up = null, down = null;
    TAGS.forEach(function (t) {
      var r = rc[t] || 0, b = bc[t] || 0, c = change(r, b);
      if (r >= 6 && b >= 3 && c >= 25 && (!up || r - b > up.r - up.b)) up = { t: t, r: r, b: b, c: c };
      if (b >= 6 && c !== null && c <= -25 && (!down || b - r > down.b - down.r)) down = { t: t, r: r, b: b, c: c };
    });
    function fl(n) { return n + (n === 1 ? " filing" : " filings"); }
    if (up) items.push({ head: "Growing: \u201c" + up.t.toLowerCase() + "\u201d, " + fl(up.r) + " in " + span(recent) + " against " + up.b + " before (+" + up.c + "%).", body: "Worth a look before it becomes one of the most common problems.", fix: FIXES[up.t], tag: up.t });
    if (down) items.push({ head: "Shrinking: \u201c" + down.t.toLowerCase() + "\u201d, " + fl(down.r) + " in " + span(recent) + " against " + down.b + " before (" + down.c + "%).", body: "If something changed around then, check it under Over time, Before and after a change.", tag: down.t });
    var top = topEntries(rc)[0];
    items.push({
      head: "If the recent pace holds, expect about " + Math.round(rAvg * 3).toLocaleString() + " filings sent back in the next three months.",
      body: top ? "About " + Math.round(top[1] / k * 3) + " of them for \u201c" + top[0].toLowerCase() + "\u201d, the most common problem lately." : ""
    });
    items.forEach(function (it) {
      var li = el("li");
      li.appendChild(el("strong", null, it.head));
      if (it.body) li.appendChild(el("p", null, it.body));
      if (it.fix) li.appendChild(el("p", { "class": "fix" }, "Possible fix: " + it.fix));
      if (it.tag) {
        var row = el("div", { "class": "ins-acts" });
        var btn = el("button", { type: "button", "class": "linkish" }, "See monthly chart");
        btn.addEventListener("click", function () {
          showDtab("time");
          $("trendSeries").value = "tag:" + it.tag;
          var rsNow = filtered(), evNow = curHasSubs ? filtered(false, true) : rsNow;
          renderTrendChart(rsNow, evNow);
          $("trendPanel").scrollIntoView({ behavior: "smooth", block: "start" });
        });
        row.appendChild(btn); li.appendChild(row);
      }
      list.appendChild(li);
    });
    if (part) list.appendChild(el("li", { "class": "note" }, monthLabel(end.slice(0, 7)) + " is left out because the data stops on " + MONTHS[+end.slice(5, 7) - 1] + " " + +end.slice(8, 10) + "."));
  }
