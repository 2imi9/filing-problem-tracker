  // ---------- View 1: clerk tagging ----------
  var selTags = [], selOutcome = "Rejected", startedAt = null;
  fillSelect($("logCounty"), COUNTIES, "Select county");
  fillSelect($("logCase"), caseNames, "Select case type");
  function syncForms() {
    var ct = $("logCase").value;
    fillSelect($("logForm1"), ct ? CASES[ct] : [], "Select form");
    $("logForm1").disabled = !ct;
    if (ct && CASES[ct].length === 1) $("logForm1").value = CASES[ct][0];
  }
  $("logCase").addEventListener("change", syncForms);
  syncForms();

  TAGS.forEach(function (t) {
    var b = el("button", { type: "button", "class": "chip", "aria-pressed": "false", "data-t": t }, t);
    b.addEventListener("click", function () { pressTag(t, selTags.indexOf(t) < 0); });
    $("logTags").appendChild(b);
  });
  OUTCOMES.forEach(function (o) {
    var b = el("button", { type: "button", "class": "chip", "data-o": o, "aria-pressed": o === selOutcome ? "true" : "false" }, o);
    b.addEventListener("click", function () {
      selOutcome = o;
      $("logOutcome").querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-o") === o ? "true" : "false"); });
    });
    $("logOutcome").appendChild(b);
  });
  function pressTag(t, on) {
    if (!startedAt) startedAt = Date.now();
    var i = selTags.indexOf(t);
    if (on && i < 0) selTags.push(t);
    if (!on && i >= 0) { selTags.splice(i, 1); delete accepted[t]; }
    $("logTags").querySelector('[data-t="' + t + '"]').setAttribute("aria-pressed", on ? "true" : "false");
    $("logSave").disabled = selTags.length === 0;
    $("logStatus").textContent = "";
  }
  function clearLog() {
    selTags = []; startedAt = null; sugg = null; accepted = {}; lastNote = ""; thinking = null; liveRun++; clearTimeout(liveTimer); renderSuggest();
    $("logTags").querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
    $("logNote").value = "";
    $("logSave").disabled = true;
  }
  ["logCounty", "logCase", "logForm1"].forEach(function (id) {
    $(id).addEventListener("change", function () {
      if ($("logErr").hidden) return;
      if ($(id).value) { $(id).removeAttribute("aria-invalid"); $(id).removeAttribute("aria-describedby"); }
      if ($("logCounty").value && $("logCase").value && $("logForm1").value) $("logErr").hidden = true;
    });
  });
  $("logClear").addEventListener("click", function () { clearLog(); $("logStatus").textContent = ""; $("logErr").hidden = true; });
  $("logForm").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!selTags.length) return;
    var FIELD_IDS = ["logCounty", "logCase", "logForm1"];
    var missing = FIELD_IDS.filter(function (id) { return !$(id).value; });
    FIELD_IDS.forEach(function (id) { $(id).removeAttribute("aria-invalid"); $(id).removeAttribute("aria-describedby"); });
    if (missing.length) {
      $("logStatus").textContent = "";
      $("logErr").textContent = "Choose a county, case type and form first.";
      $("logErr").hidden = false;
      missing.forEach(function (id) { $(id).setAttribute("aria-invalid", "true"); $(id).setAttribute("aria-describedby", "logErr"); });
      $(missing[0]).focus();
      return;
    }
    $("logErr").hidden = true;
    var secs = startedAt ? Math.max(1, Math.round((Date.now() - startedAt) / 1000)) : null;
    var note = scrub($("logNote").value.trim());
    var ai = selTags.filter(function (t) { return accepted[t]; }).map(function (t) { return { tag: t, by: accepted[t].by, why: accepted[t].why, words: accepted[t].words }; });
    var rec = { date: iso(new Date(2026, 9, 30)), county: $("logCounty").value, caseType: $("logCase").value, form: $("logForm1").value, tags: selTags.slice(), outcome: selOutcome, note: note.text, ai: ai, source: "clerk" };
    // Clerk entries belong to the sample desk, whichever data the dashboard shows. Only sent-back filings are
    // logged here, so they stay out of shares of filings sent.
    rec.known = false;
    sampleRecords.push(rec);
    if (dataMode === "sample") refreshDims();
    recent.unshift(rec);
    renderRecent();
    $("logStatus").textContent = "Saved. " + rec.tags.length + (rec.tags.length === 1 ? " problem" : " problems") + " logged" + (secs ? " in " + secs + (secs === 1 ? " second." : " seconds.") : ".") + (note.removed ? " Taken out of the note: " + note.removed + "." : "");
    clearLog();
    $("logTags").querySelector(".chip").focus({ preventScroll: true });
  });

  // Recent entries start with a few sample rows from the made-up desk
  var recent = [
    { date: "2026-10-29", county: "Marion", caseType: "Small claims", form: "Small claims notice of claim", tags: ["Missing signature", "Wrong county or court"], outcome: "Returned to fix", source: "sample" },
    { date: "2026-10-29", county: "Marion", caseType: "Protective order", form: "Petition for order of protection", tags: ["Missing required details"], outcome: "Fixed at counter", source: "sample" },
    { date: "2026-10-28", county: "Marion", caseType: "Family", form: "Petition for dissolution, with children", tags: ["Not verified or notarized", "Missing fee or fee waiver"], outcome: "Rejected", source: "sample" }
  ];
  function renderRecent() {
    var ul = $("recentList"); ul.innerHTML = "";
    recent.slice(0, 6).forEach(function (r) {
      var li = el("li");
      var top = el("div", { "class": "head" });
      top.appendChild(el("strong", null, r.form));
      var pill = el("span", { "class": "pill " + outcomeClass(r.outcome), title: r.outcome }, outcomeShort(r.outcome));
      pill.appendChild(el("span", { "class": "sr" }, " (" + r.outcome + ")"));
      var slot = el("span", { "class": "pill-slot" });
      slot.appendChild(pill);
      slot.appendChild(el("span", { "class": "pill sizer", "aria-hidden": "true" }, "Reject"));
      top.appendChild(slot);
      li.appendChild(top);
      li.appendChild(el("div", { "class": "meta" }, r.date + " · " + r.county + " · " + r.caseType + (r.source === "clerk" ? " · just added" : " · sample")));
      var tg = el("div", { "class": "tags" });
      r.tags.forEach(function (t) { tg.appendChild(el("span", { "class": "tag" }, t)); });
      li.appendChild(tg);
      (r.ai || []).forEach(function (a) {
        li.appendChild(el("div", { "class": "by" }, a.tag + ": suggested by " + (a.by === "model" ? MODEL_NAME : "keyword rules") + ", accepted by the clerk."));
      });
      if (r.note) li.appendChild(elMasked("div", { "class": "meta" }, "Note: " + r.note));
      ul.appendChild(li);
    });
  }
  renderRecent();

