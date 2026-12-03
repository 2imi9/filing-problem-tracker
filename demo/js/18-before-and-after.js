  // ---------- Before and after a change ----------
  function renderEvent() {
    var ev = currentEvent(), tag = $("evTag").value, show = !!ev;
    ["evCompare", "evChartWrap", "evLegend"].forEach(function (id) { $(id).hidden = !show; });
    $("evRemove").hidden = !(ev && ev.mine);
    if (!ev) {
      $("evDesc").textContent = dataMode === "sample" ? "" : "Mark a change, such as a new form or a guide, to compare the months before and after it.";
      return;
    }
    var where = (ev.county ? ev.county + (isCounty(ev.county) ? " County" : "") : "All counties") + ", " + (ev.caseType ? ev.caseType.toLowerCase() + " filings only" : "every case type");
    $("evDesc").textContent = ev.desc + " Chart shows " + where + ".";
    var scoped = records.filter(function (r) { return r.outcome !== ACCEPTED && (!ev.county || r.county === ev.county) && (!ev.caseType || r.caseType === ev.caseType); });
    var months = curMonths, end = lastDay(), partial = end && +end.slice(8, 10) < 25 ? end.slice(0, 7) : "";
    var series = months.map(function (ym) { return [ym, scoped.filter(function (r) { return r.date.slice(0, 7) === ym && r.tags.indexOf(tag) >= 0; }).length]; });
    var evYm = ev.date.slice(0, 7);
    var before = series.filter(function (s) { return s[0] < evYm; }), after = series.filter(function (s) { return +ev.date.slice(8, 10) > 1 ? s[0] > evYm : s[0] >= evYm; });
    // Leave out the current, partial month from the average
    var afterFull = after.filter(function (s) { return s[0] !== partial; });
    function avg(a) { return a.length ? a.reduce(function (x, s) { return x + s[1]; }, 0) / a.length : 0; }
    var b = avg(before), a = avg(afterFull.length ? afterFull : after);
    var change = b ? Math.round((a - b) / b * 100) : 0;
    var cmp = $("evCompare"); cmp.innerHTML = "";
    function box(label, v, s, cls) { var d = el("div"); d.appendChild(el("div", { "class": "label-sm" }, label)); d.appendChild(el("div", { "class": "v " + (cls || "") }, v)); d.appendChild(el("div", { "class": "s" }, s)); cmp.appendChild(d); }
    box("Before", b.toFixed(1), "per month, " + before.length + " months");
    box("After", a.toFixed(1), "per month, " + (afterFull.length || after.length) + " full months");
    if (!b && a) box("Change", "n/a", "none before the change to compare");
    else box("Change", (change > 0 ? "+" : "") + change + "%", change < 0 ? "fewer filings with this problem" : (change > 0 ? "more filings with this problem" : "no change"), change < 0 ? "down" : (change > 0 ? "up" : ""));

    // Line chart
    var svg = $("evChart"), W = 760, H = 240, L = 40, R = 16, T = 16, B = 34;
    var max = Math.max(4, Math.max.apply(null, series.map(function (s) { return s[1]; })));
    var step = max <= 8 ? 2 : (max <= 20 ? 5 : 10);
    var yMax = Math.ceil(max / step) * step;
    function x(i) { return L + i * (W - L - R) / Math.max(1, series.length - 1); }
    function y(v) { return T + (H - T - B) * (1 - v / yMax); }
    var ns = "http://www.w3.org/2000/svg", parts = [];
    for (var v = 0; v <= yMax; v += step) {
      parts.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--line)" stroke-width="1"/>');
      parts.push('<text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>');
    }
    series.forEach(function (s, i) { parts.push('<text x="' + x(i) + '" y="' + (H - 12) + '" text-anchor="middle">' + MONTHS[+s[0].slice(5) - 1] + '</text>'); });
    var ei = Math.max(0, months.indexOf(evYm)), day = +ev.date.slice(8, 10);
    var ex = x(ei) - (day > 1 ? 0 : 0) + (day - 1) / 30 * (x(1) - x(0)) - (x(1) - x(0)) / 2;
    ex = Math.max(L, ex);
    parts.push('<line x1="' + ex + '" x2="' + ex + '" y1="' + T + '" y2="' + (H - B) + '" stroke="var(--warn)" stroke-width="2" stroke-dasharray="5 4"/>');
    parts.push('<text x="' + (ex + 6) + '" y="' + (T + 10) + '" fill="var(--warn)" style="fill:var(--warn)">Change</text>');
    parts.push('<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="' + series.map(function (s, i) { return x(i) + "," + y(s[1]); }).join(" ") + '"/>');
    series.forEach(function (s, i) {
      var last = i === series.length - 1 && s[0] === partial;
      parts.push('<circle cx="' + x(i) + '" cy="' + y(s[1]) + '" r="' + (last ? 5 : 3.5) + '" fill="' + (last ? "var(--surface)" : "var(--accent)") + '" stroke="var(--accent)" stroke-width="2"><title>' + monthLabel(s[0]) + ": " + s[1] + (last ? " (month in progress)" : "") + '</title></circle>');
    });
    svg.innerHTML = parts.join("");
    svg.setAttribute("aria-label", "Filings with this problem per month: " + series.map(function (s) { return monthLabel(s[0]) + " " + s[1]; }).join(", "));
  }

