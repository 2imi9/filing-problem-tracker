  // ---------- Import: preview table and fixing a row by hand ----------
  // The table lists the first PREVIEW_MAX rows, plus later rows that needed review, a page at a time.
  // A later row stays listed once it is, so fixing it (by hand or by the model) never makes it vanish, and a page
  // also takes rows that needed review but were sorted meanwhile, so none of the model's picks is out of reach.
  function listMore() {
    for (var i = PREVIEW_MAX, n = 0; i < pending.length && n < PREVIEW_MAX; i++) {
      if (!pending[i].keep && pending[i].review) { pending[i].keep = true; n++; }
    }
  }
  function listed(p) { return p.row < PREVIEW_MAX || p.keep; }
  function rowName(p) { var r = p.reason.replace(MASK, "(removed)"); r = r.length > 60 ? r.slice(0, 60).trim() + "…" : r; return "row " + (p.row + 1) + ", " + p.date + (p.time ? " " + p.time : "") + ", " + p.county + ", “" + r + "”"; }
  // Rows are rebuilt while the model sorts; focus goes back to the same control in the same row.
  function focusSpot() {
    var a = document.activeElement, tr = a && a.closest && a.closest("#previewBody tr");
    return tr && a.getAttribute("data-act") ? [tr.getAttribute("data-row"), a.getAttribute("data-act")] : null;
  }
  function restoreFocus(s) {
    if (!s) return;
    var n = $("previewBody").querySelector("tr[data-row='" + s[0] + "'] [data-act='" + s[1] + "']") || $("previewBody").querySelector("tr[data-row='" + s[0] + "'] [data-act='change']");
    if (n) n.focus({ preventScroll: true });
  }
  function rowHasFocus(p) { var s = focusSpot(); return !!s && s[0] === String(p.row); }
  function buildRow(p) {
    var tr = el("tr", { "data-row": String(p.row) });
    tr.appendChild(el("td", { "class": "num" }, p.date + (p.time ? " " + p.time : "")));
    tr.appendChild(el("td", null, p.county));
    tr.appendChild(el("td", null, p.caseType));
    tr.appendChild(elMasked("td", { "class": "raw" }, p.reason));
    var td = el("td"); var box = el("div", { "class": "tags" });
    p.tags.forEach(function (t) { box.appendChild(el("span", { "class": "tag" + (t === NEEDS_REVIEW ? " none" : "") }, t)); });
    td.appendChild(box);
    if (p.asking) td.appendChild(el("div", { "class": "by" }, p.thinking != null && MODEL_WRITES ? MODEL_NAME + " is thinking... " + p.thinking + " ▍" : MODEL_NAME + " is choosing a problem..."));
    else if (p.sortedBy === "clerk") td.appendChild(el("div", { "class": "by" }, "Tagged by hand"));
    else if (p.sortedBy === "model") td.appendChild(elMasked("div", { "class": "by" }, MODEL_NAME + ", " + confWord(p.confidence) + ": because " + p.why + "."));
    else if (p.sortedBy === "unsure") td.appendChild(el("div", { "class": "by" }, MODEL_NAME + " was not sure"));
    else if (p.why && p.why.length) {
      // A quote of the whole reason only repeats the row, so it is left out.
      var whys = p.why.filter(function (w) { return w !== "the note says “" + p.reason + "”"; });
      td.appendChild(elMasked("div", { "class": "by" }, "Keyword rules" + (whys.length ? ": because " + whys.join("; ") + "." : "")));
    }
    if (p.thought && p.thinking == null) td.appendChild(reasoningBox(p.thought));
    // A clerk fixes a row by hand: "Pick a problem" on a row that needs review, "Change" on the others.
    // Nothing is saved until Save, so looking through the list with the keyboard changes nothing.
    if (!p.asking) {
      var review = p.tags[0] === NEEDS_REVIEW;
      if (editing && editing.p === p) td.appendChild(fixBox(p));
      else {
        var ch = el("button", { type: "button", "class": "linkish change", "data-act": "change", "aria-label": (review ? "Pick a problem for " : "Change " + p.tags.join(", ") + " for ") + rowName(p) }, review ? "Pick a problem" : "Change");
        ch.addEventListener("click", function () { openFix(p); });
        box.appendChild(ch);
      }
    }
    tr.appendChild(td);
    return tr;
  }
  function renderPreviewSummary() {
    var review = 0, byModel = 0, byHand = 0;
    pending.forEach(function (p) { if (p.tags[0] === NEEDS_REVIEW) review++; if (p.sortedBy === "model") byModel++; if (p.sortedBy === "clerk") byHand++; });
    var total = pending.length + pendingAccepted.length, sorted = pending.length - review;
    var parts = [total.toLocaleString() + (total === 1 ? " row read" : " rows read")];
    if (pendingAccepted.length) parts.push(pendingAccepted.length.toLocaleString() + " accepted");
    parts.push((sorted - byModel - byHand) + " sorted by keyword rules");
    if (byModel) parts.push(byModel + " by " + MODEL_NAME);
    if (byHand) parts.push(byHand + " by hand");
    parts.push(review + " need review");
    if (pendingSkipped) parts.push(pendingSkipped + " skipped for no readable date");
    if (pendingUndecided) parts.push(pendingUndecided + " left out because the status says not decided yet");
    $("previewSummary").textContent = parts.join(", ");
    var later = 0, unlisted = 0;
    $("previewCap").hidden = pending.length <= PREVIEW_MAX;
    if (pending.length <= PREVIEW_MAX) return;
    for (var i = PREVIEW_MAX; i < pending.length; i++) { if (pending[i].keep) later++; else if (pending[i].review) unlisted++; }
    // Only text changes here: the button is never replaced, so focus on it and clicks are not lost while rows update.
    setText($("previewCapText"), "The table lists the first " + PREVIEW_MAX + " of " + pending.length.toLocaleString() + " rows that were sent back" +
      (later ? ", plus " + later.toLocaleString() + (later === 1 ? " later row that needed review" : " later rows that needed review") : "") + ". Accepted rows are counted but not listed.");
    $("listMore").hidden = !unlisted;
    if (unlisted) setText($("listMore"), "List " + Math.min(PREVIEW_MAX, unlisted) + " more that needed review (" + unlisted.toLocaleString() + " not listed)");
  }
  function setText(n, t) { if (n.textContent !== t) n.textContent = t; }
  function renderPreview() {
    var spot = focusSpot(), body = $("previewBody"); body.innerHTML = "";
    pending.forEach(function (p) { if (listed(p)) body.appendChild(buildRow(p)); });
    restoreFocus(spot);
    renderPreviewSummary();
    $("previewPanel").hidden = false;
  }
  // One row changed: only that row is redrawn, so a list or link the clerk is using elsewhere stays put.
  function renderRow(p) {
    var old = $("previewBody").querySelector("tr[data-row='" + p.row + "']");
    if (old) {
      var spot = focusSpot(), open = !!old.querySelector("details.reasoning[open]"), nu = buildRow(p);
      if (open && nu.querySelector("details.reasoning")) nu.querySelector("details.reasoning").open = true;
      old.parentNode.replaceChild(nu, old); restoreFocus(spot);
    }
    renderPreviewSummary();
  }
  $("listMore").addEventListener("click", function () {
    var from = pending.filter(function (p) { return p.keep; }).length;
    listMore(); renderPreview();
    var first = pending.filter(function (p) { return p.keep; })[from];
    var b = first && $("previewBody").querySelector("tr[data-row='" + first.row + "'] [data-act='change']");
    if (b) b.focus(); else if (!$("listMore").hidden) $("listMore").focus();
  });
  function focusRow(p, act) { var n = $("previewBody").querySelector("tr[data-row='" + p.row + "'] [data-act='" + act + "']"); if (n) n.focus(); }
  function openFix(p) {
    var was = editing && editing.p;
    editing = { p: p, tags: p.tags[0] === NEEDS_REVIEW ? [] : p.tags.slice() };
    if (was && was !== p) renderRow(was);
    renderRow(p);
    var first = $("previewBody").querySelector("tr[data-row='" + p.row + "'] .fixbox .chip[aria-pressed='true']") || $("previewBody").querySelector("tr[data-row='" + p.row + "'] .fixbox .chip");
    if (first) first.focus();
  }
  function closeFix(p) { editing = null; renderRow(p); focusRow(p, "change"); }
  function fixBox(p) {
    var box = el("div", { "class": "fixbox", role: "group", "aria-label": "Problems for " + rowName(p) });
    var chips = el("div", { "class": "chips" });
    TAGS.forEach(function (t, k) {
      var b = el("button", { type: "button", "class": "chip", "data-act": "chip" + k, "aria-pressed": editing.tags.indexOf(t) >= 0 ? "true" : "false" }, t);
      b.addEventListener("click", function () {
        var at = editing.tags.indexOf(t);
        if (at >= 0) editing.tags.splice(at, 1); else editing.tags.push(t);
        b.setAttribute("aria-pressed", at >= 0 ? "false" : "true");
        msg.textContent = "";
      });
      chips.appendChild(b);
    });
    var acts = el("div", { "class": "fixacts" });
    var save = el("button", { type: "button", "class": "btn secondary sm", "data-act": "save" }, "Save");
    var cancel = el("button", { type: "button", "class": "linkish", "data-act": "cancel" }, "Cancel");
    var msg = el("span", { "class": "by", "aria-live": "polite" });
    save.addEventListener("click", function () {
      if (!editing.tags.length) { msg.textContent = "Pick at least one problem, or Cancel."; return; }
      // In the order of the list, like rows the rules sort.
      p.tags = TAGS.filter(function (t) { return editing.tags.indexOf(t) >= 0; });
      p.sortedBy = "clerk"; p.why = null; p.thought = null; p.confidence = null;
      handFix[fixKey(p)] = p.tags.slice(); lastFixed[fixKey(p)] = true;
      closeFix(p);
      if (!sorting) previewReady();
    });
    cancel.addEventListener("click", function () { closeFix(p); });
    box.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); closeFix(p); } });
    acts.appendChild(save); acts.appendChild(cancel); acts.appendChild(msg);
    box.appendChild(chips); box.appendChild(acts);
    return box;
  }
  function previewReady(note) {
    var already = importKey() === addedText;
    $("csvOnly").disabled = already;
    $("csvStatus").className = "status";
    $("csvStatus").textContent = already ? "These rows are already on the dashboard." : (note || "") + "Preview ready below.";
  }
