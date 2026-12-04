  // ---------- Before and after a change ----------
  var evByRate = false;
  $("evBy").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-v]"); if (!b) return;
    evByRate = b.getAttribute("data-v") === "share";
    $("evBy").querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
    renderEvent();
  });
  $("evBench").addEventListener("change", renderEvent);

  function renderEvent() {
    var ev = currentEvent(), tag = $("evTag").value, show = !!ev;
    ["evCompare", "evChartWrap", "evLegend"].forEach(function (id) { $(id).hidden = !show; });
    $("evRemove").hidden = !(ev && ev.mine);
    $("evBy").hidden = !(show && curHasSubs);
    if (!curHasSubs) evByRate = false;
    $("evBy").querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", (x.getAttribute("data-v") === "share") === evByRate ? "true" : "false"); });
    var canBench = show && !!ev.county && curCounties.length > 1;
    $("evBenchWrap").hidden = !canBench;
    var showBench = canBench && $("evBench").checked;
    $("evLegendBench").hidden = !showBench;
    if (!show) {
      $("evDesc").textContent = dataMode === "sample" ? "" : "Mark a change, such as a new form or a guide, to compare the months before and after it.";
      $("evFoot").hidden = true;
      return;
    }
    $("evFoot").hidden = false;
    var where = (ev.county ? ev.county + (isCounty(ev.county) ? " County" : "") : "All counties")
      + ", " + (ev.caseType ? ev.caseType.toLowerCase() + " filings" : "every case type")
      + (ev.form ? " (" + ev.form + ")" : "");
    $("evDesc").textContent = ev.desc + " Chart shows " + where + ".";

    var months = curMonths, end = lastDay(), partial = end && +end.slice(8, 10) < 25 ? end.slice(0, 7) : "";
    var evYm = ev.date.slice(0, 7), afterOnFirst = +ev.date.slice(8, 10) === 1;
    function buildSeries(countyMatchFn) {
      var allInScope = records.filter(function (r) {
        return countyMatchFn(r) && (!ev.caseType || r.caseType === ev.caseType) && (!ev.form || r.form === ev.form);
      });
      return months.map(function (ym) {
        var inM = allInScope.filter(function (r) { return r.date.slice(0, 7) === ym; });
        var hits = inM.filter(function (r) { return r.outcome !== ACCEPTED && r.tags.indexOf(tag) >= 0; }).length;
        var knownInM = inM.filter(function (r) { return r.known !== false; });
        var knownHits = knownInM.filter(function (r) { return r.outcome !== ACCEPTED && r.tags.indexOf(tag) >= 0; }).length;
        var rate = knownInM.length ? (knownHits / knownInM.length * 100) : 0;
        return { ym: ym, count: hits, knownTotal: knownInM.length, knownHits: knownHits, rate: rate };
      });
    }
    var series = buildSeries(function (r) { return !ev.county || r.county === ev.county; });
    var otherCountiesCount = Math.max(1, curCounties.filter(function (c) { return c !== ev.county; }).length);
    var benchSeries = showBench ? buildSeries(function (r) { return r.county !== ev.county; }) : null;

    function valOf(pt, isBench) {
      if (evByRate) return pt.rate;
      return isBench ? pt.count / otherCountiesCount : pt.count;
    }
    function splitPhases(ser) {
      var before = ser.filter(function (s) { return s.ym < evYm; });
      var after = ser.filter(function (s) { return afterOnFirst ? s.ym >= evYm : s.ym > evYm; });
      var afterFull = after.filter(function (s) { return s.ym !== partial; });
      return { before: before, after: afterFull.length ? afterFull : after };
    }
    function avg(a, isBench) { return a.length ? a.reduce(function (x, s) { return x + valOf(s, isBench); }, 0) / a.length : 0; }
    function sumHits(a) { return a.reduce(function (x, s) { return x + s.count; }, 0); }

    var ph = splitPhases(series);
    var b = avg(ph.before, false), a = avg(ph.after, false);
    var bTotal = sumHits(ph.before), aTotal = sumHits(ph.after);
    var change = b ? Math.round((a - b) / b * 100) : 0;

    var cmp = $("evCompare"); cmp.innerHTML = "";
    function box(label, v, s, cls) { var d = el("div"); d.appendChild(el("div", { "class": "label-sm" }, label)); d.appendChild(el("div", { "class": "v " + (cls || "") }, v)); d.appendChild(el("div", { "class": "s" }, s)); cmp.appendChild(d); }
    var unit = evByRate ? "% of filings sent" : "per month";
    box("Before", b.toFixed(1) + (evByRate ? "%" : ""), unit + ", " + ph.before.length + " months (" + bTotal + " total)");
    box("After", a.toFixed(1) + (evByRate ? "%" : ""), unit + ", " + ph.after.length + " full months (" + aTotal + " total)");
    if (!b && a) box("Change", "n/a", "none before the change to compare");
    else box("Change", (change > 0 ? "+" : "") + change + "%", change < 0 ? "fewer filings with this problem" : (change > 0 ? "more filings with this problem" : "no change"), change < 0 ? "down" : (change > 0 ? "up" : ""));

    if (benchSeries) {
      var bPh = splitPhases(benchSeries);
      var bO = avg(bPh.before, true), aO = avg(bPh.after, true);
      var chO = bO ? Math.round((aO - bO) / bO * 100) : 0;
      box("Other counties", (chO > 0 ? "+" : "") + chO + "%", bO.toFixed(1) + (evByRate ? "%" : "") + " \u2192 " + aO.toFixed(1) + (evByRate ? "%" : "") + (evByRate ? " share" : " avg/county"));
    }

    // Line chart
    var svg = $("evChart"), W = 760, H = 240, L = 44, R = 16, T = 16, B = 34;
    var maxVal = 4;
    series.forEach(function (s) { maxVal = Math.max(maxVal, valOf(s, false)); });
    if (benchSeries) benchSeries.forEach(function (s) { maxVal = Math.max(maxVal, valOf(s, true)); });
    var step = evByRate ? (maxVal <= 10 ? 2 : maxVal <= 25 ? 5 : 10) : (maxVal <= 8 ? 2 : (maxVal <= 20 ? 5 : maxVal <= 50 ? 10 : 20));
    var yMax = Math.ceil(maxVal / step) * step;
    function x(i) { return L + i * (W - L - R) / Math.max(1, series.length - 1); }
    function y(v) { return T + (H - T - B) * (1 - v / yMax); }
    var years = months.length && months[0].slice(0, 4) !== months[months.length - 1].slice(0, 4);
    var labelEvery = Math.max(1, Math.ceil(series.length / (years ? 8 : 12)));
    var parts = [];
    for (var v = 0; v <= yMax; v += step) {
      parts.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--line)" stroke-width="1"/>');
      parts.push('<text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + (evByRate ? "%" : "") + '</text>');
    }
    series.forEach(function (s, i) {
      if (i % labelEvery === 0 || i === series.length - 1) {
        parts.push('<text x="' + x(i) + '" y="' + (H - 12) + '" text-anchor="middle">' + shortMonth(s.ym, years) + '</text>');
      }
    });
    var ei = Math.max(0, months.indexOf(evYm)), day = +ev.date.slice(8, 10), dx = series.length > 1 ? x(1) - x(0) : 0;
    var ex = Math.max(L, x(ei) + (day - 1) / 30 * dx - dx / 2);
    parts.push('<line x1="' + ex + '" x2="' + ex + '" y1="' + T + '" y2="' + (H - B) + '" stroke="var(--warn)" stroke-width="2" stroke-dasharray="5 4"/>');
    parts.push('<text x="' + Math.min(W - R - 50, ex + 6) + '" y="' + (T + 10) + '" fill="var(--warn)" style="fill:var(--warn)">Change</text>');
    if (benchSeries) {
      parts.push('<polyline fill="none" stroke="var(--muted)" stroke-width="2" stroke-dasharray="4 3" points="' + benchSeries.map(function (s, i) { return x(i) + "," + y(valOf(s, true)); }).join(" ") + '"/>');
    }
    parts.push('<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="' + series.map(function (s, i) { return x(i) + "," + y(valOf(s, false)); }).join(" ") + '"/>');
    series.forEach(function (s, i) {
      var last = i === series.length - 1 && s.ym === partial;
      var valTxt = evByRate ? s.rate.toFixed(1) + "% (" + s.knownHits + " of " + s.knownTotal + ")" : String(s.count);
      parts.push('<circle cx="' + x(i) + '" cy="' + y(valOf(s, false)) + '" r="' + (last ? 5 : 3.5) + '" fill="' + (last ? "var(--surface)" : "var(--accent)") + '" stroke="var(--accent)" stroke-width="2"><title>' + monthLabel(s.ym) + ": " + valTxt + (last ? " (month in progress)" : "") + '</title></circle>');
    });
    svg.innerHTML = parts.join("");
    svg.setAttribute("aria-label", (evByRate ? "Share of filings sent with this problem per month: " : "Filings with this problem per month: ") + series.map(function (s) { return monthLabel(s.ym) + " " + (evByRate ? s.rate.toFixed(1) + "%" : s.count); }).join(", "));

    var foot = evByRate
      ? "Share of all filings sent in that scope that came back with this problem, so busy months do not look worse than they are."
      : (curHasSubs ? "These are counts. Switch to \u201cShare of filings sent\u201d above to divide by total volume." : "These are counts. A real version would divide by all filings of that form, so busy months do not look worse than they are.");
    if (bTotal < 15 || aTotal < 15) foot += " Small sample caution: fewer than 15 filings with this problem in one side of the comparison.";
    $("evFoot").textContent = foot;
  }
