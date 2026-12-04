  // ---------- Tab 2: tag a filing ----------
  var DESK_COUNTY_KEY = "cfa-desk-county", NUM_KEYS_KEY = "cfa-numkeys";
  var selTags = [], selOutcome = "Rejected", startedAt = null, lastRemovedClerk = null;
  function refreshLogCounties() {
    var list = typeof IN_COUNTIES !== "undefined" ? IN_COUNTIES.map(function (c) { return c[0]; }).sort() : COUNTIES;
    var cur = $("logCounty").value;
    if (!cur) { try { cur = localStorage.getItem(DESK_COUNTY_KEY) || ""; } catch (x) { cur = ""; } }
    fillSelect($("logCounty"), list, "Select county");
    if (cur && list.indexOf(cur) >= 0) $("logCounty").value = cur;
  }
  refreshLogCounties();
  $("logCounty").addEventListener("change", function () {
    try { if ($("logCounty").value) localStorage.setItem(DESK_COUNTY_KEY, $("logCounty").value); else localStorage.removeItem(DESK_COUNTY_KEY); } catch (x) { /* ignore */ }
  });

  fillSelect($("logCase"), caseNames, "Select case type");
  function syncForms() {
    var ct = $("logCase").value;
    fillSelect($("logForm1"), ct ? CASES[ct] : [], "Select form");
    $("logForm1").disabled = !ct;
    if (ct && CASES[ct].length === 1) $("logForm1").value = CASES[ct][0];
  }
  $("logCase").addEventListener("change", syncForms);
  syncForms();

  var numKeysOn = true;
  try { numKeysOn = localStorage.getItem(NUM_KEYS_KEY) !== "0"; } catch (x) { numKeysOn = true; }
  $("logNumKeys").checked = numKeysOn;

  TAGS.forEach(function (t, idx) {
    var b = el("button", { type: "button", "class": "chip", "aria-pressed": "false", "data-t": t });
    b.appendChild(document.createTextNode(t));
    var keyLbl = String((idx + 1) % 10);
    var kbd = el("kbd", { "aria-hidden": "true" }, keyLbl);
    kbd.hidden = !numKeysOn;
    b.appendChild(kbd);
    b.addEventListener("click", function () { pressTag(t, selTags.indexOf(t) < 0); });
    $("logTags").appendChild(b);
  });
  function syncKeyBadges() {
    $("logTags").querySelectorAll(".chip kbd").forEach(function (k) { k.hidden = !numKeysOn; });
  }
  $("logNumKeys").addEventListener("change", function () {
    numKeysOn = $("logNumKeys").checked;
    try { localStorage.setItem(NUM_KEYS_KEY, numKeysOn ? "1" : "0"); } catch (x) { /* ignore */ }
    syncKeyBadges();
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
  function updateLivePiiWarn() {
    var box = $("logPiiWarn"), val = $("logNote").value;
    if (!val.trim()) { box.hidden = true; box.innerHTML = ""; return; }
    var res = scrub(val);
    if (!res.removed) { box.hidden = true; box.innerHTML = ""; return; }
    box.innerHTML = "";
    box.appendChild(el("strong", null, "Personal details will be removed before saving or sending: " + res.removed + "."));
    var p = el("div", { "class": "hint" }, "Saved text: ");
    p.appendChild(masked(res.text));
    box.appendChild(p);
    box.hidden = false;
  }
  $("logNote").addEventListener("input", function () {
    if (!startedAt && $("logNote").value.trim()) startedAt = Date.now();
    updateLivePiiWarn();
  });

  function clearLog() {
    selTags = []; startedAt = null; sugg = null; accepted = {}; lastNote = ""; deciding = false; liveRun++; clearTimeout(liveTimer); renderSuggest();
    $("logTags").querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
    $("logNote").value = "";
    $("logPiiWarn").hidden = true; $("logPiiWarn").innerHTML = "";
    $("logKeyStatus").textContent = "";
    $("logSave").disabled = true;
  }
  ["logCounty", "logDate", "logCase", "logForm1"].forEach(function (id) {
    $(id).addEventListener("change", function () {
      if ($("logErr").hidden) return;
      if ($(id).value) { $(id).removeAttribute("aria-invalid"); $(id).removeAttribute("aria-describedby"); }
      if ($("logCounty").value && $("logDate").value && $("logCase").value && $("logForm1").value) $("logErr").hidden = true;
    });
  });
  $("logClear").addEventListener("click", function () { clearLog(); $("logStatus").textContent = ""; $("logErr").hidden = true; });

  function saveClerkStore() {
    try { localStorage.setItem(CLERK_STORE_KEY, JSON.stringify(savedClerkEntries)); } catch (x) { /* kept for this visit only */ }
  }
  function removeClerkEntry(id) {
    var idx = -1;
    for (var i = 0; i < savedClerkEntries.length; i++) if (savedClerkEntries[i].id === id) { idx = i; break; }
    if (idx < 0) return;
    lastRemovedClerk = savedClerkEntries.splice(idx, 1)[0];
    sampleRecords = sampleRecords.filter(function (r) { return r.id !== id; });
    recent = recent.filter(function (r) { return r.id !== id; });
    if (dataMode === "sample") { records = sampleRecords; refreshDims(); }
    saveClerkStore();
    renderRecent();
    var st = $("logStatus"); st.innerHTML = "";
    st.appendChild(document.createTextNode("Entry removed. "));
    var putBack = el("button", { type: "button", "class": "linkish" }, "Put back");
    putBack.addEventListener("click", function () { restoreClerkEntry(); });
    st.appendChild(putBack);
  }
  function restoreClerkEntry() {
    if (!lastRemovedClerk) return;
    var rec = lastRemovedClerk; lastRemovedClerk = null;
    savedClerkEntries.unshift(rec);
    sampleRecords.push(rec);
    recent.unshift(rec);
    if (dataMode === "sample") { records = sampleRecords; refreshDims(); }
    saveClerkStore();
    renderRecent();
    $("logStatus").textContent = "Entry put back.";
  }

  $("logForm").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!selTags.length) return;
    var FIELD_IDS = ["logCounty", "logDate", "logCase", "logForm1"];
    var missing = FIELD_IDS.filter(function (id) { return !$(id).value; });
    var dateVal = $("logDate").value;
    var badDate = !dateVal || !/^\d{4}-\d{2}-\d{2}$/.test(dateVal) || dateVal < "2020-01-01" || dateVal > "2026-10-30";
    FIELD_IDS.forEach(function (id) { $(id).removeAttribute("aria-invalid"); $(id).removeAttribute("aria-describedby"); });
    if (missing.length || badDate) {
      $("logStatus").textContent = "";
      $("logErr").textContent = badDate && !missing.length ? "Choose a filing date between 2020-01-01 and 2026-10-30." : "Choose a county, filing date, case type and form first.";
      $("logErr").hidden = false;
      missing.forEach(function (id) { $(id).setAttribute("aria-invalid", "true"); $(id).setAttribute("aria-describedby", "logErr"); });
      if (badDate) { $("logDate").setAttribute("aria-invalid", "true"); $("logDate").setAttribute("aria-describedby", "logErr"); }
      $(missing[0] || "logDate").focus();
      return;
    }
    $("logErr").hidden = true;
    var secs = startedAt ? Math.max(1, Math.round((Date.now() - startedAt) / 1000)) : null;
    var note = scrub($("logNote").value.trim());
    var ai = selTags.filter(function (t) { return accepted[t]; }).map(function (t) { return { tag: t, by: accepted[t].by, why: accepted[t].why }; });
    var id = "clerk-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
    var rec = { id: id, date: dateVal, county: $("logCounty").value, caseType: $("logCase").value, form: $("logForm1").value, tags: selTags.slice(), outcome: selOutcome, note: note.text, ai: ai, source: "clerk", known: false };
    // Clerk entries belong to the sample desk, whichever data the dashboard shows. Only sent-back filings are
    // logged here, so they stay out of shares of filings sent.
    sampleRecords.push(rec);
    savedClerkEntries.unshift(rec);
    saveClerkStore();
    if (dataMode === "sample") refreshDims();
    recent.unshift(rec);
    renderRecent();
    var st = $("logStatus"); st.innerHTML = "";
    st.appendChild(document.createTextNode("Saved. " + rec.tags.length + (rec.tags.length === 1 ? " problem" : " problems") + " logged" + (secs ? " in " + secs + (secs === 1 ? " second." : " seconds.") : ".") + (note.removed ? " Taken out of the note: " + note.removed + "." : "") + " "));
    var undoBtn = el("button", { type: "button", "class": "linkish" }, "Undo");
    undoBtn.addEventListener("click", function () { removeClerkEntry(id); });
    st.appendChild(undoBtn);
    clearLog();
    $("logTags").querySelector(".chip").focus({ preventScroll: true });
  });

  // Keyboard shortcuts: 1-9 and 0 toggle problems, Enter on a problem chip saves.
  document.addEventListener("keydown", function (e) {
    if (currentView !== "log" || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    var target = e.target;
    var tagName = target && target.tagName ? target.tagName : "";
    var inField = (tagName === "INPUT" && target.type !== "checkbox") || tagName === "TEXTAREA" || tagName === "SELECT" || (target && target.isContentEditable);
    if (/^[0-9]$/.test(e.key)) {
      if (!numKeysOn || inField) return;
      var idx = e.key === "0" ? 9 : +e.key - 1;
      var tag = TAGS[idx];
      if (!tag) return;
      e.preventDefault();
      var turnOn = selTags.indexOf(tag) < 0;
      pressTag(tag, turnOn);
      $("logKeyStatus").textContent = tag + (turnOn ? " selected." : " cleared.");
      return;
    }
    if (e.key === "Enter" && !inField && target && target.closest && target.closest("#logTags")) {
      e.preventDefault();
      if ($("logForm").requestSubmit) $("logForm").requestSubmit(); else $("logForm").dispatchEvent(new Event("submit", { cancelable: true }));
    }
  });

  // Recent entries start with saved desk entries plus a few sample rows from the made-up desk
  var DEFAULT_RECENT = [
    { id: "sr-1", date: "2026-10-29", county: "Marion", caseType: "Small claims", form: "Small claims notice of claim", tags: ["Missing signature", "Wrong county or court"], outcome: "Returned to fix", source: "sample" },
    { id: "sr-2", date: "2026-10-29", county: "Marion", caseType: "Protective order", form: "Petition for order of protection", tags: ["Missing required details"], outcome: "Fixed at counter", source: "sample" },
    { id: "sr-3", date: "2026-10-28", county: "Marion", caseType: "Family", form: "Petition for dissolution, with children", tags: ["Not verified or notarized", "Missing fee or fee waiver"], outcome: "Rejected", source: "sample" }
  ];
  var recent = savedClerkEntries.concat(DEFAULT_RECENT);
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
      var meta = el("div", { "class": "meta" }, r.date + " · " + r.county + " · " + r.caseType + (r.source === "clerk" ? " · just added" : " · sample"));
      if (r.source === "clerk" && r.id) {
        var rm = el("button", { type: "button", "class": "linkish act-link", "aria-label": "Remove entry for " + r.form + " on " + r.date }, "Remove");
        rm.addEventListener("click", function () { removeClerkEntry(r.id); });
        meta.appendChild(rm);
      }
      li.appendChild(meta);
      var tg = el("div", { "class": "tags" });
      r.tags.forEach(function (t) { tg.appendChild(el("span", { "class": "tag" }, t)); });
      li.appendChild(tg);
      (r.ai || []).forEach(function (a) {
        li.appendChild(el("div", { "class": "by" }, a.tag + ": suggested by " + (a.by === "model" ? MODEL_NAME : "keyword rules") + ", accepted by the clerk."));
      });
      if (r.note) li.appendChild(elMasked("div", { "class": "meta" }, "Note: " + r.note));
      ul.appendChild(li);
    });
    $("recentClear").hidden = savedClerkEntries.length === 0;
  }
  $("recentClear").addEventListener("click", function () {
    var ids = {}; savedClerkEntries.forEach(function (r) { ids[r.id] = true; });
    savedClerkEntries = [];
    sampleRecords = sampleRecords.filter(function (r) { return !ids[r.id]; });
    recent = DEFAULT_RECENT.slice();
    if (dataMode === "sample") { records = sampleRecords; refreshDims(); }
    saveClerkStore();
    renderRecent();
    $("logStatus").textContent = "Desk entries cleared.";
  });
  renderRecent();
