  // ---------- Import: sort the rows (rules first, then deduplicated Kev model, drag/drop, clean CSV export) ----------
  function sortCSV(keepMap) {
    var run = ++sortRun;
    sorting = false;
    previewFilter = "all";
    $("csvStop").hidden = true;
    var rows = parseCSV($("csvText").value);
    $("csvStatus").className = "status";
    function fail(msg) { $("csvStatus").className = "status err"; $("csvStatus").textContent = msg; $("previewPanel").hidden = true; pending = []; pendingAccepted = []; $("privacyNote").hidden = true; }
    if (rows.length < 2) { $("colMapBox").hidden = true; fail("No rows found. Paste a CSV with a header row and at least one record."); return; }
    var head = rows[0], sig = head.map(normHead).join("|");
    if (keepMap !== true || !colMap || sig !== colHead) { colMap = guessColumns(head); colHead = sig; }
    renderColMap(head, sig);
    if (colMap.date == null) { fail("Pick the column that holds the date each filing was sent."); return; }
    if (colMap.reason == null) { fail("Pick the column that holds the reason a filing was sent back."); return; }
    function cell(r, k) { return colMap[k] == null ? "" : String(r[colMap[k]] || "").trim(); }
    // Privacy: columns with people or contact details are not kept, and their values plus names after a role or title,
    // phone numbers, emails and case numbers are taken out of the reason and form text before anything is kept or sent.
    var picked = {}; Object.keys(colMap).forEach(function (k) { picked[colMap[k]] = true; });
    var personal = [], notRead = [];
    head.forEach(function (h, i) {
      if (picked[i]) return;
      var nh = normHead(h);
      if (PERSONAL_COL.test(nh) && !NOT_PERSONAL_COL.test(nh)) { personal.push(i); notRead.push(String(h).trim()); }
      else if (/number|caseno|^ssn/.test(nh)) notRead.push(String(h).trim());
    });
    var removed = 0;
    var known = [];
    function clean(text) { var out = scrubImport(text, known); removed += out.n; return out; }
    var hadFix = Object.keys(lastFixed), copies = {};
    pending = []; pendingAccepted = []; pendingSkipped = 0; pendingUndecided = 0; editing = null;
    var hasStatus = colMap.status != null;
    rows.slice(1).forEach(function (r) {
      var when = parseWhen(cell(r, "date"));
      if (!when) { pendingSkipped++; return; }
      // The rules read the reason as written, here in the browser; only the cleaned text is kept, shown or sent to the model.
      known = personal.map(function (i) { return String(r[i] || "").trim(); }).filter(function (v) { return v.length > 2; });
      var raw = cell(r, "reason"), outR = clean(raw), reason = outR.text;
      var outcome = hasStatus ? toOutcome(cell(r, "status"), raw) : "Rejected";
      if (!outcome) { pendingUndecided++; return; }
      var formOut = clean(cell(r, "form"));
      var rec = { date: when.date, time: (colMap.time != null && parseTime(cell(r, "time"))) || when.time, county: matchCounty(cell(r, "county")) || "Not given", caseType: matchCase(cell(r, "caseType")) || "Not given", form: formOut.text, reason: reason, masked: outR.n > 0, outcome: outcome, source: "import", known: hasStatus };
      if (outcome === ACCEPTED) { rec.tags = []; pendingAccepted.push(rec); return; }
      var found = classifyWhy(raw), tags = found.map(function (o) { return o.tag; });
      rec.tags = tags.length ? tags : [NEEDS_REVIEW];
      // The quote comes from the cleaned text; a problem the cleaned text no longer shows gets no quote.
      var cleanWhy = {}; classifyWhy(reason).forEach(function (o) { cleanWhy[o.tag] = o.why; });
      rec.why = found.map(function (o) { return cleanWhy[o.tag] || "the note said so before names were taken out"; });
      var says = rec.date + "\u0000" + hashText(raw);
      copies[says] = (copies[says] || 0) + 1;
      rec.src = says + "\u0000" + copies[says]; rec.row = pending.length;
      rec.review = rec.tags[0] === NEEDS_REVIEW;
      var fix = handFix[fixKey(rec)];
      if (fix) { rec.tags = fix.slice(); rec.why = null; rec.sortedBy = "clerk"; if (rec.row >= PREVIEW_MAX) rec.keep = true; }
      pending.push(rec);
    });
    if (!pending.length && !pendingAccepted.length) { fail(pendingUndecided ? "Every row's status says it is not decided yet, so there is nothing to count." : "No rows with a readable date. Dates can look like 2026-09-14 or 9/14/2026."); return; }
    $("privacyNote").textContent = "Privacy: " + (notRead.length ? notRead.join(", ") + (notRead.length === 1 ? " is" : " are") + " not kept. " : "") +
      (removed ? removed.toLocaleString() + (removed === 1 ? " name, contact detail or case number was" : " names, contact details or case numbers were") + " taken out of the reasons. " : "No names or contact details were found in the reasons. ") +
      "Rules can miss a name, so check before sharing.";
    $("privacyNote").hidden = false;
    var now = {}; pending.forEach(function (p) { if (p.sortedBy === "clerk") now[fixKey(p)] = true; });
    lastFixed = now;
    var kept = Object.keys(now).length, lost = hadFix.filter(function (k) { return !now[k]; }).length;
    var fixNote = (kept ? kept + (kept === 1 ? " row keeps the problem" : " rows keep the problems") + " picked by hand. " : "") +
      (lost ? lost + (lost === 1 ? " row picked by hand no longer matches a row here, so its pick is not used. " : " rows picked by hand no longer match rows here, so their picks are not used. ") : "");
    listMore();
    renderPreview();
    // Rules first. Rows the rules could not sort go to the model (deduplicated by cleaned reason + context), if running.
    var left = pending.filter(function (p) { return p.reason && p.tags[0] === NEEDS_REVIEW; });
    if (!left.length) { previewReady(fixNote); return; }
    sorting = true;
    $("csvOnly").disabled = true;
    modelAvailable().then(function (ok) {
      if (run !== sortRun) return;
      if (!ok) { sorting = false; previewReady(fixNote); return; }
      var groups = {}, order = [];
      left.forEach(function (p) {
        if (p.sortedBy === "clerk" || p.tags[0] !== NEEDS_REVIEW) return;
        var ct = caseNames.indexOf(p.caseType) >= 0 ? p.caseType : "", fm = caseNames.some(function (c) { return CASES[c].indexOf(p.form) >= 0; }) ? p.form : "";
        var gk = ct + "\u0000" + fm + "\u0000" + p.reason;
        if (!groups[gk]) { groups[gk] = { ct: ct, fm: fm, reason: p.reason, rows: [] }; order.push(gk); }
        groups[gk].rows.push(p);
      });
      if (!order.length) { sorting = false; previewReady(fixNote); return; }
      $("csvStop").hidden = false;
      var gi = 0;
      function done(note) { if (run !== sortRun) return; sorting = false; $("csvStop").hidden = true; renderPreviewSummary(); previewReady(fixNote + note); }
      (function next() {
        if (run !== sortRun) return;
        if (gi >= order.length) {
          var byKev = left.filter(function (p) { return p.sortedBy === "model"; }).length;
          var byHand = left.filter(function (p) { return p.sortedBy === "clerk"; }).length;
          var still = left.length - byKev - byHand;
          done("Of " + left.length + (left.length === 1 ? " leftover row (" : " leftover rows (") + order.length + " unique), " + MODEL_NAME + " sorted " + byKev +
            (byHand ? ", " + byHand + " fixed by hand" : "") + " and " + still + (still === 1 ? " still needs" : " still need") + " review. ");
          return;
        }
        var g = groups[order[gi++]];
        var todo = g.rows.filter(function (p) { return p.sortedBy !== "clerk" && p.tags[0] === NEEDS_REVIEW && !(editing && editing.p === p); });
        if (!todo.length) { next(); return; }
        $("csvStatus").textContent = fixNote + "Sorting unique reason " + gi + " of " + order.length + " (" + left.length + " leftover rows) with " + MODEL_NAME + "...";
        todo.forEach(function (p) { p.asking = true; p.sentToModel = true; renderRow(p); });
        askModel(g.ct, g.fm, g.reason).then(function (ans) {
          if (run !== sortRun) return;
          todo.forEach(function (p) {
            p.asking = false;
            if (p.sortedBy !== "clerk" && !(editing && editing.p === p)) {
              if (ans && ans.tag) { p.tags = [ans.tag]; p.why = ans.why; p.confidence = ans.confidence; p.sortedBy = "model"; }
              else p.sortedBy = "unsure";
            }
            renderRow(p);
          });
          next();
        }, function () {
          if (run !== sortRun) return;
          todo.forEach(function (p) { p.asking = false; renderRow(p); });
          showModel(false);
          done(MODEL_NAME + " stopped answering. ");
        });
      })();
    });
  }
  $("csvSort").addEventListener("click", function () { sortCSV(true); });
  $("csvStop").addEventListener("click", function () {
    if (!sorting) return;
    sortRun++;
    sorting = false;
    pending.forEach(function (p) { p.asking = false; });
    renderPreview();
    previewReady("AI sort stopped. ");
  });
  $("csvText").addEventListener("input", function () { pendingName = ""; });
  function loadCsvFile(f) {
    if (!f) return;
    var r = new FileReader();
    r.onload = function () { $("csvText").value = String(r.result).replace(/^\ufeff/, ""); pendingName = f.name; sortCSV(); };
    r.readAsText(f);
  }
  $("csvFile").addEventListener("change", function (e) {
    loadCsvFile(e.target.files && e.target.files[0]);
    e.target.value = "";
  });
  (function initDropzone() {
    var dz = $("csvDrop"); if (!dz) return;
    dz.addEventListener("dragover", function (e) { e.preventDefault(); dz.classList.add("over"); });
    dz.addEventListener("dragleave", function (e) { if (!dz.contains(e.relatedTarget)) dz.classList.remove("over"); });
    dz.addEventListener("drop", function (e) {
      e.preventDefault(); dz.classList.remove("over");
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadCsvFile(f);
    });
  })();
  $("csvDemo").addEventListener("click", function () { $("csvText").value = demoExport(); pendingName = "the made-up Odyssey-style export"; sortCSV(); });
  $("csvOnly").addEventListener("click", function () {
    var rows = pending.concat(pendingAccepted);
    if (!rows.length) return;
    // Copies, so a later fix in the preview reaches the dashboard only when this button is pressed again.
    myRecords = rows.map(function (r) { var c = Object.assign({}, r); c.tags = r.tags.slice(); return c; }); myLabel = pendingName || "the pasted rows";
    useData("mine");
    addedText = importKey(); addedHow = "only";
    $("csvOnly").disabled = true;
    $("csvStatus").className = "status";
    $("csvStatus").textContent = "The dashboard shows only these " + rows.length.toLocaleString() + " rows.";
    location.hash = "#dashboard";
    setTimeout(function () { var t = $("dataText"); if (t) t.focus({ preventScroll: true }); }, 0);
  });
  $("csvCleanExport").addEventListener("click", function () {
    var rows = pending.concat(pendingAccepted);
    if (!rows.length) return;
    download("cleaned-sorted-filings.csv", [["date", "time", "county", "case_type", "form", "problems", "outcome", "scrubbed_reason", "sorted_by"]].concat(rows.map(function (r) {
      return [r.date, r.time || "", r.county, r.caseType, r.form, r.tags.join("; "), r.outcome, r.reason || "", r.outcome === ACCEPTED ? "accepted" : (r.sortedBy || "rules")];
    })));
  });
