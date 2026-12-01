  // ---------- Exports ----------
  function csvCell(v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function download(name, rows) {
    var text = rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n";
    var a = el("a", { href: URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" })), download: name });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function fileTag(county) {
    var from = $("fFrom").value, to = $("fTo").value; if (from > to) { var x = from; from = to; to = x; }
    return (county ? county.toLowerCase().replace(/[^a-z]+/g, "-") : "all-counties") + ($("fCase").value ? "-" + $("fCase").value.toLowerCase().replace(/[^a-z]+/g, "-") : "") + "-" + from + "-to-" + to;
  }
  // One row per flagged filing. Notes and raw import reasons stay out, so the file holds no names.
  function exportRows(rs, county, name) {
    download(name || "filing-problems-" + fileTag(county) + ".csv", [["date", "time", "county", "case_type", "form", "problems", "outcome", "source"]].concat(rs.map(function (r) {
      return [r.date, r.time || "", r.county, r.caseType, r.form, r.tags.join("; "), r.outcome, r.source];
    })));
  }
  $("exRows").addEventListener("click", function () { exportRows(filtered(), $("fCounty").value); });
  // Every filing on the dashboard, whatever the filters say, oldest first.
  $("exAll").addEventListener("click", function () {
    exportRows(records.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }), "", "filing-problems-all.csv");
  });
  $("exCounties").addEventListener("click", function () {
    var all = filtered(true), sel = $("fCounty").value;
    var names = sel ? [sel] : curCounties.slice();
    var sent = {}; if (curHasSubs) filtered(true, true).forEach(function (r) { sent[r.county] = (sent[r.county] || 0) + 1; });
    download("county-counts-" + fileTag(sel) + ".csv", [["county", "flagged_filings"].concat(curHasSubs ? ["filings_sent"] : []).concat(TAGS).concat(OUTCOMES)].concat(names.map(function (c) {
      var rs = all.filter(function (r) { return r.county === c; }), tc = countTags(rs), oc = {};
      rs.forEach(function (r) { oc[r.outcome] = (oc[r.outcome] || 0) + 1; });
      return [c, rs.length].concat(curHasSubs ? [sent[c] || 0] : []).concat(TAGS.map(function (t) { return tc[t] || 0; })).concat(OUTCOMES.map(function (o) { return oc[o] || 0; }));
    })));
  });
  $("exPrint").addEventListener("click", function () { $("exMenu").open = false; $("exMenu").querySelector("summary").focus(); window.print(); });
  ["exRows", "exCounties", "exAll"].forEach(function (id) { $(id).addEventListener("click", function () { $("exMenu").open = false; $("exMenu").querySelector("summary").focus(); }); });
  // The list opens to the right of the button, or to its left when there is no room.
  function placeExMenu() {
    var m = $("exMenu"); m.classList.remove("end");
    if (m.open && m.querySelector(".menu-list").getBoundingClientRect().right > document.documentElement.clientWidth - 8) m.classList.add("end");
  }
  $("exMenu").addEventListener("toggle", placeExMenu);
  window.addEventListener("resize", placeExMenu);
  $("exMenu").addEventListener("focusout", function (e) { if (e.relatedTarget && !$("exMenu").contains(e.relatedTarget)) $("exMenu").open = false; });
  document.addEventListener("click", function (e) { if ($("exMenu").open && !$("exMenu").contains(e.target)) $("exMenu").open = false; });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && $("exMenu").open) { $("exMenu").open = false; $("exMenu").querySelector("summary").focus(); } });

  function renderEvent() {
    var ev = currentEvent(), tag = $("evTag").value;
    $("evDesc").textContent = ev.desc + " Chart shows " + ev.county + " County, " + ev.caseType.toLowerCase() + " filings only.";
    var scoped = records.filter(function (r) { return r.county === ev.county && r.caseType === ev.caseType; });
    var series = monthsAll.map(function (ym) { return [ym, scoped.filter(function (r) { return r.date.slice(0, 7) === ym && r.tags.indexOf(tag) >= 0; }).length]; });
    var evYm = ev.date.slice(0, 7);
    var before = series.filter(function (s) { return s[0] < evYm; }), after = series.filter(function (s) { return +ev.date.slice(8, 10) > 1 ? s[0] > evYm : s[0] >= evYm; });
    // Leave out the current, partial month from the average
    var afterFull = after.filter(function (s) { return s[0] !== "2026-10"; });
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
    function x(i) { return L + i * (W - L - R) / (series.length - 1); }
    function y(v) { return T + (H - T - B) * (1 - v / yMax); }
    var ns = "http://www.w3.org/2000/svg", parts = [];
    for (var v = 0; v <= yMax; v += step) {
      parts.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--line)" stroke-width="1"/>');
      parts.push('<text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>');
    }
    series.forEach(function (s, i) { parts.push('<text x="' + x(i) + '" y="' + (H - 12) + '" text-anchor="middle">' + MONTHS[+s[0].slice(5) - 1] + '</text>'); });
    var ei = monthsAll.indexOf(evYm), day = +ev.date.slice(8, 10);
    var ex = x(ei) - (day > 1 ? 0 : 0) + (day - 1) / 30 * (x(1) - x(0)) - (x(1) - x(0)) / 2;
    ex = Math.max(L, ex);
    parts.push('<line x1="' + ex + '" x2="' + ex + '" y1="' + T + '" y2="' + (H - B) + '" stroke="var(--warn)" stroke-width="2" stroke-dasharray="5 4"/>');
    parts.push('<text x="' + (ex + 6) + '" y="' + (T + 10) + '" fill="var(--warn)" style="fill:var(--warn)">Change</text>');
    parts.push('<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="' + series.map(function (s, i) { return x(i) + "," + y(s[1]); }).join(" ") + '"/>');
    series.forEach(function (s, i) {
      var last = i === series.length - 1;
      parts.push('<circle cx="' + x(i) + '" cy="' + y(s[1]) + '" r="' + (last ? 5 : 3.5) + '" fill="' + (last ? "var(--surface)" : "var(--accent)") + '" stroke="var(--accent)" stroke-width="2"><title>' + monthLabel(s[0]) + ": " + s[1] + (last ? " (month in progress)" : "") + '</title></circle>');
    });
    svg.innerHTML = parts.join("");
    svg.setAttribute("aria-label", "Filings with this problem per month: " + series.map(function (s) { return monthLabel(s[0]) + " " + s[1]; }).join(", "));
  }

