  // ---------- Exports ----------
  function csvCell(v) {
    v = String(v == null ? "" : v);
    if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
    return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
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
    var all = filtered(true), sel = $("fCounty").value, tagFilter = $("fTag").value;
    var names = sel ? [sel] : curCounties.slice();
    var sent = {}; if (curHasSubs) filtered(true, true).forEach(function (r) { sent[r.county] = (sent[r.county] || 0) + 1; });
    download("county-counts-" + fileTag(sel) + ".csv", [["county", "flagged_filings"].concat(curHasSubs ? ["filings_sent"] : []).concat(TAGS).concat(OUTCOMES)].concat(names.map(function (c) {
      var rs = all.filter(function (r) { return r.county === c; }), tc = countTags(rs), oc = {};
      rs.forEach(function (r) { oc[r.outcome] = (oc[r.outcome] || 0) + 1; });
      return [c, rs.length].concat(curHasSubs ? [sent[c] || 0] : []).concat(TAGS.map(function (t) { return tagFilter && t !== tagFilter ? 0 : (tc[t] || 0); })).concat(OUTCOMES.map(function (o) { return oc[o] || 0; }));
    })));
  });
  $("exPrint").addEventListener("click", function () { $("exMenu").open = false; $("exMenu").querySelector("summary").focus(); window.print(); });
  $("exLink").addEventListener("click", function () {
    var url = location.href.split("#")[0] + buildDashboardHash();
    function done(msg) {
      $("exStatus").textContent = msg;
      $("exMenu").open = false;
      $("exMenu").querySelector("summary").focus();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { done("Shareable dashboard link copied."); }, function () { done("Link ready in address bar: " + url); });
    } else {
      try {
        var tmp = el("input", { type: "text", value: url, "aria-hidden": "true" });
        tmp.style.position = "fixed"; tmp.style.opacity = "0";
        document.body.appendChild(tmp); tmp.select(); document.execCommand("copy"); tmp.remove();
        done("Shareable dashboard link copied.");
      } catch (x) { done("Link ready in address bar: " + url); }
    }
  });
  ["exRows", "exCounties", "exAll"].forEach(function (id) { $(id).addEventListener("click", function () { $("exMenu").open = false; $("exMenu").querySelector("summary").focus(); }); });
  function placeExMenu() {
    var m = $("exMenu"); m.classList.remove("end");
    if (m.open && m.querySelector(".menu-list").getBoundingClientRect().right > document.documentElement.clientWidth - 8) m.classList.add("end");
  }
  $("exMenu").addEventListener("toggle", placeExMenu);
  window.addEventListener("resize", placeExMenu);
  $("exMenu").addEventListener("focusout", function (e) { if (e.relatedTarget && !$("exMenu").contains(e.relatedTarget)) $("exMenu").open = false; });
  document.addEventListener("click", function (e) { if ($("exMenu").open && !$("exMenu").contains(e.target)) $("exMenu").open = false; });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && $("exMenu").open) { $("exMenu").open = false; $("exMenu").querySelector("summary").focus(); } });
