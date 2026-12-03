  // ---------- When flagged filings were sent ----------
  var DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  var BANDS = [["Before 8 am", 0, 8], ["8 am to noon", 8, 12], ["Noon to 5 pm", 12, 17], ["After 5 pm", 17, 24]];
  function dayIndex(date) { return (new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)).getDay() + 6) % 7; }
  function bandIndex(time) { var h = +time.slice(0, 2); for (var i = 0; i < BANDS.length; i++) if (h >= BANDS[i][1] && h < BANDS[i][2]) return i; return -1; }
  function offHours(r) { var h = +r.time.slice(0, 2); return dayIndex(r.date) >= 5 || h < 8 || h >= 17; }
  function renderTimes(rs, every) {
    var t = $("times"); t.innerHTML = "";
    var timed = rs.filter(function (r) { return r.time; }).length, bands = (curHasSubs ? every : rs).some(function (r) { return r.time; }), nCols = bands ? BANDS.length : 1;
    function grid(list) {
      var g = DAYS.map(function () { var a = []; for (var i = 0; i <= nCols; i++) a.push(0); return a; });
      list.forEach(function (r) { var d = dayIndex(r.date); g[d][nCols]++; if (!bands) g[d][0]++; else if (r.time) g[d][bandIndex(r.time)]++; });
      return g;
    }
    var gf = grid(rs), ga = curHasSubs ? grid(every) : null, gk = curHasSubs ? grid(every.filter(isFlagged)) : null, maxCell = 1;
    gf.forEach(function (row) { for (var i = 0; i < nCols; i++) maxCell = Math.max(maxCell, row[i]); });
    var hr = el("tr"); hr.appendChild(el("th", null, "Day"));
    (bands ? BANDS.map(function (b) { return b[0]; }) : ["Any time"]).forEach(function (h) { hr.appendChild(el("th", { "class": "num" }, h)); });
    hr.appendChild(el("th", { "class": "num" }, "All"));
    var th = el("thead"); th.appendChild(hr); t.appendChild(th);
    var tb = el("tbody");
    DAYS.forEach(function (d, di) {
      var tr = el("tr"); tr.appendChild(el("td", null, d));
      for (var i = 0; i < nCols; i++) {
        var td = el("td", { "class": "heat" }, String(gf[di][i]));
        td.style.background = "color-mix(in srgb, var(--accent) " + Math.round(gf[di][i] / maxCell * 45) + "%, var(--surface))";
        tr.appendChild(td);
      }
      tr.appendChild(el("td", { "class": "num" }, String(gf[di][nCols])));
      tb.appendChild(tr);
    });
    if (ga) {
      var sr = el("tr"); sr.appendChild(el("td", null, "Share sent back"));
      for (var i = 0; i <= nCols; i++) {
        var f = 0, a = 0; DAYS.forEach(function (d, di) { f += gk[di][i]; a += ga[di][i]; });
        sr.appendChild(el("td", { "class": i < nCols ? "mid" : "num" }, pct(f, a)));
      }
      tb.appendChild(sr);
    }
    t.appendChild(tb);
    $("timeNote").textContent = bands ? "by day of the week and time sent" : "by day of the week";
    var untimed = rs.length - timed;
    $("timeHint").textContent = (!rs.length ? "No filings sent back match these filters. " : "")
      + (bands ? "Office hours are 8 am to 5 pm. " + (untimed ? untimed + " filings sent back have no time, so they count only under All. " : "") : "This data has no times, so only the day of the week is shown. ")
      + (dataMode === "sample" ? "Times in the sample are made up." : "");
  }

  // ---------- Where to act first ----------
  // Fixed rules over the counts, no AI. Each item says what was counted, then one possible fix.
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
      return {
        pair: pr,
        head: pr.form + ": " + pr.n + " sent back for \u201c" + pr.tag.toLowerCase() + "\u201d.",
        body: "That is " + pct(pr.n, formN[pr.form]) + " of the filings sent back on this form." + (!oneCounty && many ? " " + tc[0] + (isCounty(tc[0]) ? " County" : "") + " has the most, " + tc[1] + "." : ""),
        fix: FIXES[pr.tag]
      };
    }
    if (ranked[0]) items.push(pairItem(ranked[0]));
    // The county with the most filings sent back beyond what the other counties' share would give.
    // Ranking by that excess, not by the share alone, keeps a small county with a few bad weeks from coming first.
    if (curHasSubs && !oneCounty) {
      var byC = {}, allN = 0, allF = 0, best = null;
      every.forEach(function (r) { var c = byC[r.county] || (byC[r.county] = { n: 0, f: 0 }); c.n++; allN++; if (r.outcome !== ACCEPTED) { c.f++; allF++; } });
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
          body: "That is about " + Math.round(best.extra) + " more filings sent back than the other counties' share would give." + (tp ? " Its most common problem is \u201c" + tp[0].toLowerCase() + "\u201d, on " + tp[1] + " filings." : ""),
          fix: tp ? FIXES[tp[0]] : ""
        });
      }
    }
    var second = ranked.filter(function (pr) { return pr.tag !== ranked[0].tag; })[0];
    if (second) items.push(pairItem(second));
    // Filings sent when the clerk's office is closed
    var timedAll = every.filter(function (r) { return r.time; }), timedF = rs.filter(function (r) { return r.time; });
    var afterFix = "People filing alone after hours may need the help built into the form, or a help line with evening hours.";
    if (curHasSubs && timedAll.length >= 40) {
      var offN = 0, offF = 0, onN = 0, onF = 0;
      timedAll.forEach(function (r) { var flagged = r.outcome !== ACCEPTED; if (offHours(r)) { offN++; if (flagged) offF++; } else { onN++; if (flagged) onF++; } });
      if (offN >= 20 && onN >= 20 && offF / offN - onF / onN >= 0.05)
        items.push({ head: "Filings sent outside office hours are sent back more often: " + pct(offF, offN) + ", against " + pct(onF, onN) + " in office hours.", body: offN.toLocaleString() + " of " + timedAll.length.toLocaleString() + " filings were sent in the evening, at night or on a weekend.", fix: afterFix });
    } else if (!curHasSubs && timedF.length >= 30) {
      var off = timedF.filter(offHours).length;
      if (off / timedF.length >= 0.3) items.push({ head: pct(off, timedF.length) + " of filings sent back were sent outside office hours.", body: "No one at the clerk's office could answer questions then.", fix: afterFix });
    }
    items.forEach(function (it) {
      var li = el("li");
      li.appendChild(el("strong", null, it.head));
      if (it.body) li.appendChild(el("p", null, it.body));
      if (it.fix) li.appendChild(el("p", { "class": "fix" }, "Possible fix: " + it.fix));
      list.appendChild(li);
    });
    if (!items.length) list.appendChild(el("li", null, "Not enough filings sent back here to point anywhere yet."));
    return items;
  }


  // ---------- Trends: recent months against the months before, and a simple forecast ----------
  // Counted by code. The last month is left out when the data stops early in it, so a half month does not look like a drop.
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
    // The problem that grew the most, and the one that fell the most, among problems with enough filings to tell.
    var rc = countTags(rN), bc = countTags(bN), up = null, down = null;
    TAGS.forEach(function (t) {
      var r = rc[t] || 0, b = bc[t] || 0, c = change(r, b);
      if (r >= 6 && b >= 3 && c >= 25 && (!up || r - b > up.r - up.b)) up = { t: t, r: r, b: b, c: c };
      if (b >= 6 && c !== null && c <= -25 && (!down || b - r > down.b - down.r)) down = { t: t, r: r, b: b, c: c };
    });
    function fl(n) { return n + (n === 1 ? " filing" : " filings"); }
    if (up) items.push({ head: "Growing: “" + up.t.toLowerCase() + "”, " + fl(up.r) + " in " + span(recent) + " against " + up.b + " before (+" + up.c + "%).", body: "Worth a look before it becomes one of the most common problems.", fix: FIXES[up.t] });
    if (down) items.push({ head: "Shrinking: “" + down.t.toLowerCase() + "”, " + fl(down.r) + " in " + span(recent) + " against " + down.b + " before (" + down.c + "%).", body: "If something changed around then, check it under Over time, Before and after a change." });
    // Forecast: the recent monthly pace, carried forward three months.
    var top = topEntries(rc)[0];
    items.push({
      head: "If the recent pace holds, expect about " + Math.round(rAvg * 3).toLocaleString() + " filings sent back in the next three months.",
      body: top ? "About " + Math.round(top[1] / k * 3) + " of them for “" + top[0].toLowerCase() + "”, the most common problem lately." : ""
    });
    items.forEach(function (it) {
      var li = el("li");
      li.appendChild(el("strong", null, it.head));
      if (it.body) li.appendChild(el("p", null, it.body));
      if (it.fix) li.appendChild(el("p", { "class": "fix" }, "Possible fix: " + it.fix));
      list.appendChild(li);
    });
    if (part) list.appendChild(el("li", { "class": "note" }, monthLabel(end.slice(0, 7)) + " is left out because the data stops on " + MONTHS[+end.slice(5, 7) - 1] + " " + +end.slice(8, 10) + "."));
  }
