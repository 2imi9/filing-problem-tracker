  // ---------- Summary at the top of the dashboard (Hugging Face copy only) ----------
  // A preview of the proposed AI summary. Here code writes it from the same counts as the panels and types it
  // out the way a model would; the label says so. Nothing is sent anywhere.
  var synthText = "";
  function q(t) { return "\u201c" + t.toLowerCase() + "\u201d"; }
  function summaryText(rs, every, te, topC, items) {
    if (!rs.length) return "There are no filings sent back for these filters, so there is nothing to summarize yet. Try a wider range of months or all counties.";
    var county = $("fCounty").value, ct = $("fCase").value;
    var from = $("fFrom").value, to = $("fTo").value;
    var span = from && to ? (from === to ? "in " + monthLabel(from) : "from " + monthLabel(from) + " to " + monthLabel(to)) : "";
    var where = county ? " in " + county + (isCounty(county) ? " County" : "") : "";
    var what = ct ? " " + ct.toLowerCase() : "";
    var out = [];
    var first = "Looking at " + rs.length.toLocaleString() + " sent-back" + what + " filings" + where + (span ? " " + span : "");
    if (curHasSubs) { var f = every.filter(isFlagged).length; first += ", " + pct(f, every.length) + " of the " + every.length.toLocaleString() + " filings sent came back flagged"; }
    first += (te[0] ? ", the clearest pattern is " + q(te[0][0]) + ", on " + pct(te[0][1], rs.length) + " of them" + (te[1] ? ", followed by " + q(te[1][0]) + " at " + pct(te[1][1], rs.length) : "") : "") + ".";
    out.push(first);
    if (!county && topC) out.push(topC[0] + (isCounty(topC[0]) ? " County" : "") + " has the most filings sent back, " + topC[1].toLocaleString() + ", so a change there would reach the most people.");
    var lead = items.filter(function (it) { return it.pair; })[0];
    if (lead) out.push("The first place I would look is the " + lead.pair.form + ", where " + lead.pair.n + " filings were sent back for " + q(lead.pair.tag) + ". One fix to try: " + FIXES[lead.pair.tag].charAt(0).toLowerCase() + FIXES[lead.pair.tag].slice(1));
    out.push("These counts show where filings are sent back, not why, so check a few of these filings with clerks before changing a form.");
    return out.join(" ");
  }
  function renderSummary(rs, every, te, topC, items) {
    if (!PROPOSAL) return;
    lastRows = rs; lastEvery = every;
    synthText = summaryText(rs, every, te, topC, items);
    // When the filters or the data change, an open chat gets a fresh summary; a closed one starts over next time.
    if (shownSynth && synthText !== shownSynth) {
      if (!$("askPanel").hidden) { shownSynth = synthText; answer("AI summary, preview", synthText, "Reading the dashboard..."); }
      else { clearInterval(askTimer); $("askLog").textContent = ""; shownSynth = ""; }
    }
    var box = $("synth");
    if (!box.hidden) return;
    box.hidden = false; $("askFab").hidden = !$("askPanel").hidden;
    var open = el("button", { type: "button", "class": "btn secondary sm", id: "askOpen", "aria-controls": "askPanel", "aria-expanded": "false" }, "Ask about these filings");
    open.addEventListener("click", function () { openedBy = open; if ($("askPanel").hidden) openChat(); else closeChat(true); });
    box.appendChild(open);
  }
  // Types text out two words at a time after a short pause, the way a model streams. Returns the timer.
  function typeOut(node, text, waiting, done) {
    var words = text.split(" "), i = -14;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { node.textContent = text; if (done) done(); return null; }
    node.textContent = waiting + " \u258d";
    var timer = setInterval(function () {
      i += 2;
      if (i <= 0) return;
      node.textContent = words.slice(0, i).join(" ") + (i < words.length ? " \u258d" : "");
      if (i >= words.length) { clearInterval(timer); if (done) done(); }
    }, 45);
    return timer;
  }

  // Question box under the summary (Hugging Face copy only). Code answers from the filings on the dashboard;
  // the question never leaves the browser.
  var askTimer = null, lastRows = [], lastEvery = [], shownSynth = "";
  var ASK_TAGS = [[/signat|\bsign(ed)?\b|unsigned/, "Missing signature"], [/wrong form|old form|outdated|form version/, "Wrong form"], [/county or court|wrong county|wrong court|venue|jurisdiction/, "Wrong county or court"],
    [/required details?|missing details?|missing info|no description/, "Missing required details"], [/\bfees?\b|waiver|\bpa(y|id)\b/, "Missing fee or fee waiver"], [/\bcit(e|es|ed|ing|ation|ations)\b|statute|case law|fake case/, "Citation not found or wrong"],
    [/address(es)? for service|missing address|no address|\baddresses\b|\bservice of/, "Missing addresses for service"], [/notar|not verified|unverified|verification|sworn|\boath\b|perjury/, "Not verified or notarized"], [/\bpages?\b|unreadable|\bscan|illegible/, "Pages missing or unreadable"],
    [/repeated|stalk|harass|one incident|single incident/, REPEATED]];
  function says(t, name) { return new RegExp("\\b" + name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(t); }
  function placeName(c) { return c + (isCounty(c) ? " County" : ""); }
  function answerFor(question) {
    var t = question.toLowerCase(), rows = lastRows.slice(), bits = [];
    if (!rows.length) return "There are no filings sent back for these filters, so I have nothing to go on. Try all counties or a wider range of months.";
    // A county or case type named in the question, else the one picked in the dashboard filters.
    var county = curCounties.filter(function (c) { return says(t, c); })[0] || $("fCounty").value;
    var ct = curCases.filter(function (c) { return says(t, c); })[0] || $("fCase").value;
    var tag = (ASK_TAGS.filter(function (a) { return a[0].test(t); })[0] || [])[1];
    if (county) rows = rows.filter(function (r) { return r.county === county; });
    if (ct) rows = rows.filter(function (r) { return r.caseType === ct; });
    var scope = (ct ? ct.toLowerCase() + " " : "") + "filings" + (county ? " in " + placeName(county) : "");
    if (!rows.length) return "There are no sent-back " + scope + " on the dashboard right now, so I cannot say anything about them yet.";
    if (tag) {
      var hit = rows.filter(function (r) { return r.tags.indexOf(tag) >= 0; });
      if (!hit.length) return "None of the " + rows.length.toLocaleString() + " sent-back " + scope + " shown were sent back for " + q(tag) + ".";
      var hc = topEntries(countBy(hit, "county"))[0], hf = topEntries(countBy(hit, "form"))[0];
      bits.push("\u201c" + tag + "\u201d is on " + hit.length.toLocaleString() + " of the " + rows.length.toLocaleString() + " sent-back " + scope + " shown (" + pct(hit.length, rows.length) + ").");
      if (!county && hc) bits.push(placeName(hc[0]) + " has the most, " + hc[1] + (hf ? ", and the form it shows up on most is the " + hf[0] + " (" + hf[1] + ")." : "."));
      else if (hf) bits.push("The form it shows up on most is the " + hf[0] + ", with " + hf[1] + ".");
      bits.push("One fix to try: " + FIXES[tag].charAt(0).toLowerCase() + FIXES[tag].slice(1));
      return bits.join(" ");
    }
    var te = topEntries(countTags(rows));
    if (/\bwhen\b|\btime|\bhours?\b|night|evening|weekend|\blate\b/.test(t)) {
      var timed = rows.filter(function (r) { return r.time; });
      if (timed.length < 10) return "Too few of these filings have a time sent to say when they come in.";
      var off = timed.filter(offHours).length, said = pct(off, timed.length) + " of the sent-back " + scope + " with a time were sent in the evening, at night or on a weekend, when no one at the clerk's office could answer questions.";
      if (curHasSubs) {
        var sent = lastEvery.filter(function (r) { return r.time && (!county || r.county === county) && (!ct || r.caseType === ct); });
        var so = sent.filter(offHours), si = sent.filter(function (r) { return !offHours(r); });
        if (so.length >= 10 && si.length >= 10) said += " Of all filings sent then, " + pct(so.filter(isFlagged).length, so.length) + " came back flagged, against " + pct(si.filter(isFlagged).length, si.length) + " in office hours.";
      }
      return said + " People filing alone then may need the help built into the form itself.";
    }
    if (/form/.test(t)) {
      var tf = topEntries(countBy(rows, "form")).slice(0, 3);
      return "The forms with the most sent-back " + scope + " are " + tf.map(function (f) { return "the " + f[0] + " (" + f[1] + ")"; }).join(", ") + ". " + (te[0] ? "Across them, the most common problem is " + q(te[0][0]) + "." : "");
    }
    if (/fix|\bdo\b|change|improve|help|first|priorit|start|\bact\b/.test(t) && county) {
      return te[0] ? "In " + placeName(county) + ", I would start with " + q(te[0][0]) + ", on " + te[0][1] + " of " + rows.length + " filings sent back (" + pct(te[0][1], rows.length) + "). One fix to try: " + FIXES[te[0][0]].charAt(0).toLowerCase() + FIXES[te[0][0]].slice(1) : "Nothing stands out in " + placeName(county) + " yet.";
    }
    if (/where|which county|counties|start|first|most|worst|priorit/.test(t)) {
      if (county) return "Only " + placeName(county) + " is in view, with " + rows.length.toLocaleString() + " sent-back " + scope.replace(" in " + placeName(county), "") + ". Pick All counties in the County filter to compare counties.";
      var bc = topEntries(countBy(rows, "county"));
      var top = rows.filter(function (r) { return r.county === bc[0][0]; }), tp = topEntries(countTags(top))[0];
      return "I would start with " + placeName(bc[0][0]) + ": it has " + bc[0][1].toLocaleString() + " of the " + rows.length.toLocaleString() + " sent-back " + scope + " shown (" + pct(bc[0][1], rows.length) + ")" + (tp ? ", most often for " + q(tp[0]) + " (" + tp[1] + ")" : "") + "." + (bc[1] ? " " + placeName(bc[1][0]) + " comes next with " + bc[1][1].toLocaleString() + "." : "");
    }
    if (/fix|\bdo\b|change|improve|help/.test(t) && te[0]) {
      return "The biggest problem in the " + scope + " shown is " + q(te[0][0]) + ", on " + pct(te[0][1], rows.length) + " of them. One fix to try: " + FIXES[te[0][0]].charAt(0).toLowerCase() + FIXES[te[0][0]].slice(1) + (te[1] ? " Next would be " + q(te[1][0]) + ": " + FIXES[te[1][0]].charAt(0).toLowerCase() + FIXES[te[1][0]].slice(1) : "");
    }
    if (/why/.test(t)) return "The counts show where filings are sent back, not why. " + (te[0] ? "The most common reason clerks gave is " + q(te[0][0]) + ", on " + pct(te[0][1], rows.length) + " of the sent-back " + scope + "; " : "") + "a few conversations with clerks would tell us what filers misunderstand.";
    return "There are " + rows.length.toLocaleString() + " sent-back " + scope + " shown" + (te[0] ? ", most often for " + q(te[0][0]) + " (" + pct(te[0][1], rows.length) + ")" + (te[1] ? " and " + q(te[1][0]) + " (" + pct(te[1][1], rows.length) + ")" : "") : "") + ". You can ask which county to start with, about a problem such as missing signatures, about a form, or when filings are sent.";
  }
  function countBy(rows, key) { var o = {}; rows.forEach(function (r) { var k = r[key] || "form not given"; o[k] = (o[k] || 0) + 1; }); return o; }
  var TRY = ["Which county should we start with?", "Tell me about missing signatures", "Summarize the dashboard again"];
  function showTries() {
    var log = $("askLog"); if (log.childNodes.length) return;
    shownSynth = synthText; answer("AI summary, preview", synthText, "Reading the dashboard...");
    var d = el("div", { "class": "try" });
    d.appendChild(el("p", { "class": "hint" }, "Try one of these:"));
    TRY.forEach(function (t) { var b = el("button", { type: "button" }, t); b.addEventListener("click", function () { ask(t); $("askQ").focus(); }); d.appendChild(b); });
    log.appendChild(d);
  }
  function openChat() {
    $("askPanel").hidden = false; $("askFab").hidden = true; showTries();
    var o = $("askOpen"); if (o) o.setAttribute("aria-expanded", "true");
    $("askQ").focus();
  }
  function closeChat(refocus) {
    if ($("askPanel").hidden) return;
    $("askPanel").hidden = true; $("askFab").hidden = false;
    var o = $("askOpen"); if (o) o.setAttribute("aria-expanded", "false");
    if (refocus) (openedBy && openedBy.isConnected && !openedBy.hidden ? openedBy : $("askFab")).focus({ preventScroll: true });
  }
  function ask(question) {
    var log = $("askLog"), tries = log.querySelector(".try"); if (tries) log.removeChild(tries);
    log.appendChild(el("p", { "class": "you" }, question));
    var again = /summar|overview|recap/i.test(question); if (again) shownSynth = synthText;
    answer("AI answer, preview", again ? synthText : answerFor(question), "Looking at the filings...");
  }
  function answer(label, text, waiting) {
    var log = $("askLog");
    var last = log.querySelector(".typing"); if (last) { clearInterval(askTimer); last.classList.remove("typing"); last.textContent = last.getAttribute("data-full"); }
    var a = el("div", { "class": "ans" });
    var av = el("span", { "class": "av", "aria-hidden": "true" }); var mk = $("h-mark").cloneNode(true); mk.removeAttribute("id"); mk.removeAttribute("class"); av.appendChild(mk); a.appendChild(av);
    var lab = el("div", { "class": "label-sm" }, label); lab.appendChild(el("span", { "class": "sr" }, ", written by code from the counts")); a.appendChild(lab);
    var shown = el("p", { "class": "synth-text typing", "aria-hidden": "true", "data-full": text }); a.appendChild(shown);
    a.appendChild(el("p", { "class": "sr" }, text));
    log.appendChild(a);
    log.scrollTop = log.scrollHeight;
    askTimer = typeOut(shown, text, waiting, function () { shown.classList.remove("typing"); log.scrollTop = log.scrollHeight; });
  }
  $("askForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var question = $("askQ").value.trim(); if (!question) { $("askQ").focus(); return; }
    $("askQ").value = ""; $("askSend").disabled = true; ask(question);
  });
  $("askQ").addEventListener("input", function () { $("askSend").disabled = !$("askQ").value.trim(); });
  $("askClose").addEventListener("click", function () { closeChat(true); });
  var openedBy = null;
  $("askFab").addEventListener("click", function () { openedBy = $("askFab"); openChat(); });
  // It stays open while the dashboard is used, like a chat window. Close or Escape shuts it and focus goes back
  // to the button that opened it.
  $("askPanel").addEventListener("keydown", function (e) { if (e.key === "Escape") closeChat(true); });
  // If focus moves to something on the page that the panel covers, the panel gets out of the way.
  document.addEventListener("focusin", function (e) {
    var panel = $("askPanel"); if (panel.hidden || panel.contains(e.target) || !e.target.getBoundingClientRect) return;
    var a = e.target.getBoundingClientRect(), b = panel.getBoundingClientRect();
    if (a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom) closeChat(false);
  });

