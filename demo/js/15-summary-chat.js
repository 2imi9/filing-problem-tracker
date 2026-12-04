  // ---------- Summary & interactive Q&A panel ----------
  // Preview: code writes the summary and answers from the counts on this page. Nothing is sent anywhere.
  var synthText = "";
  function q(t) { return "\u201c" + t.toLowerCase() + "\u201d"; }
  function summaryText(rs, every, te, topC, items) {
    if (!rs.length) return "There are no filings sent back for these filters, so there is nothing to summarize yet. Try a wider range of months or all counties.";
    var county = $("fCounty").value, ct = $("fCase").value, tagF = $("fTag").value;
    var from = $("fFrom").value, to = $("fTo").value;
    var span = from && to ? (from === to ? "in " + monthLabel(from) : "from " + monthLabel(from) + " to " + monthLabel(to)) : "";
    var where = county ? " in " + county + (isCounty(county) ? " County" : "") : "";
    var what = ct ? " " + ct.toLowerCase() : "";
    var out = [];
    var first = "Looking at " + rs.length.toLocaleString() + " sent-back" + what + " filings" + where + (tagF ? " with " + q(tagF) : "") + (span ? " " + span : "");
    if (curHasSubs) {
      var f = every.filter(function (r) { return isFlagged(r) && (!tagF || r.tags.indexOf(tagF) >= 0); }).length;
      first += ", " + pct(f, every.length) + " of the " + every.length.toLocaleString() + " filings sent " + (tagF ? "had this problem" : "came back flagged");
    }
    first += (te[0] ? ", the clearest pattern is " + q(te[0][0]) + ", on " + pct(te[0][1], rs.length) + " of them" + (te[1] ? ", followed by " + q(te[1][0]) + " at " + pct(te[1][1], rs.length) : "") : "") + ".";
    out.push(first);
    if (!county && topC) out.push(topC[0] + (isCounty(topC[0]) ? " County" : "") + " has the most filings sent back, " + topC[1].toLocaleString() + ", so a change there would reach the most people.");
    var lead = items.filter(function (it) { return it.pair; })[0];
    if (lead) out.push("The first place I would look is the " + lead.pair.form + ", where " + lead.pair.n.toLocaleString() + " filings were sent back for " + q(lead.pair.tag) + ". One fix to try: " + FIXES[lead.pair.tag].charAt(0).toLowerCase() + FIXES[lead.pair.tag].slice(1));
    out.push("These counts show where filings are sent back, not why, so check a few of these filings with clerks before changing a form.");
    return out.join(" ");
  }
  function renderSummary(rs, every, te, topC, items) {
    if (!PROPOSAL) return;
    lastRows = rs; lastEvery = every;
    lastAllRows = filtered(true);
    lastAllEvery = curHasSubs ? filtered(true, true) : lastAllRows;
    synthText = summaryText(rs, every, te, topC, items);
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

  var askTimer = null, lastRows = [], lastEvery = [], lastAllRows = [], lastAllEvery = [], shownSynth = "";
  var ASK_TAGS = [[/signat|\bsign(ed)?\b|unsigned/, "Missing signature"], [/wrong form|old form|outdated|form version/, "Wrong form"], [/county or court|wrong county|wrong court|venue|jurisdiction/, "Wrong county or court"],
    [/required details?|missing details?|missing info|no description/, "Missing required details"], [/\bfees?\b|waiver|\bpa(y|id)\b/, "Missing fee or fee waiver"], [/\bcit(e|es|ed|ing|ation|ations)\b|statute|case law|fake case/, "Citation not found or wrong"],
    [/address(es)? for service|missing address|no address|\baddresses\b|\bservice of/, "Missing addresses for service"], [/notar|not verified|unverified|verification|sworn|\boath\b|perjury/, "Not verified or notarized"], [/\bpages?\b|unreadable|\bscan|illegible/, "Pages missing or unreadable"],
    [/repeated|stalk|harass|one incident|single incident/, REPEATED]];
  function says(t, name) { return new RegExp("\\b" + name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(t); }
  function placeName(c) { return c + (isCounty(c) ? " County" : ""); }
  function countyStatsLine(name, ctFilter) {
    var rs = lastAllRows.filter(function (r) { return r.county === name && (!ctFilter || r.caseType === ctFilter); });
    var fixed = rs.filter(function (r) { return r.outcome === "Fixed at counter"; }).length;
    var tp = topEntries(countTags(rs))[0];
    var s = placeName(name) + " has " + rs.length.toLocaleString() + " sent-back";
    if (curHasSubs) {
      var ev = lastAllEvery.filter(function (r) { return r.county === name && (!ctFilter || r.caseType === ctFilter); });
      var f = ev.filter(isFlagged).length;
      s += " (" + pct(f, ev.length) + " of " + ev.length.toLocaleString() + " filings)";
    }
    s += ", " + pct(fixed, rs.length) + " fixed at counter" + (tp ? ", top problem " + q(tp[0]) + " (" + pct(tp[1], rs.length) + ")" : "");
    return s;
  }
  function answerFor(question) {
    var t = question.toLowerCase(), bits = [];
    if (!lastRows.length && !lastAllRows.length) return "There are no filings sent back for these filters, so I have nothing to go on. Try all counties or a wider range of months.";
    var matchedCounties = curCounties.filter(function (c) { return says(t, c); });
    var ct = curCases.filter(function (c) { return says(t, c); })[0] || $("fCase").value;
    var tag = (ASK_TAGS.filter(function (a) { return a[0].test(t); })[0] || [])[1];

    // 1. Two-county comparison
    if (matchedCounties.length >= 2) {
      return "Comparing " + placeName(matchedCounties[0]) + " and " + placeName(matchedCounties[1]) + ": " + countyStatsLine(matchedCounties[0], ct) + ". Meanwhile, " + countyStatsLine(matchedCounties[1], ct) + ".";
    }

    var county = matchedCounties[0] || $("fCounty").value;
    var rows = (matchedCounties[0] ? lastAllRows : lastRows).slice();
    if (county) rows = rows.filter(function (r) { return r.county === county; });
    if (ct && matchedCounties[0]) rows = rows.filter(function (r) { return r.caseType === ct; });
    var scope = (ct ? ct.toLowerCase() + " " : "") + "filings" + (county ? " in " + placeName(county) : "");
    if (!rows.length) return "There are no sent-back " + scope + " on the dashboard right now, so I cannot say anything about them yet.";

    // 2. Statewide / benchmark comparison
    if (/\b(benchmark|statewide|state\s+average|average|compare)\b/.test(t)) {
      var targetC = county || (topEntries(countBy(rows, "county"))[0] || [])[0];
      if (!targetC) return "Pick a county or name one in your question to compare it with the statewide average.";
      var cRs = lastAllRows.filter(function (r) { return r.county === targetC && (!ct || r.caseType === ct); });
      var cTop = topEntries(countTags(cRs))[0];
      var msg = countyStatsLine(targetC, ct) + ".";
      if (curHasSubs && lastAllEvery.length) {
        var stF = lastAllEvery.filter(isFlagged).length;
        var cEv = lastAllEvery.filter(function (r) { return r.county === targetC && (!ct || r.caseType === ct); });
        var cF = cEv.filter(isFlagged).length;
        var diff = Math.round((cF / (cEv.length || 1) - stF / lastAllEvery.length) * 100);
        msg += " Statewide across shown filings, " + pct(stF, lastAllEvery.length) + " are sent back (" + (diff >= 0 ? "+" : "") + diff + " percentage points difference).";
      } else if (cTop) {
        var stTags = countTags(lastAllRows);
        msg += " Statewide, " + q(cTop[0]) + " is " + pct(stTags[cTop[0]] || 0, lastAllRows.length) + " of sent-back filings.";
      }
      return msg;
    }

    // 3. Before & after changes
    if (/\b(before|after|work|worked|helped|impact|change|kiosk|guide|revised|checklist|prompt)\b/.test(t)) {
      var list = evList();
      var evMatch = list.filter(function (e) {
        return (county && e.county === county) || (ct && e.caseType === ct) || (tag && e.tag === tag) || says(t, e.county || "____") || t.indexOf(e.id) >= 0;
      })[0] || currentEvent() || list[0];
      if (!evMatch) return "No court changes are recorded for this data yet. You can add one under Over time, Before and after a change.";
      var evScoped = records.filter(function (r) { return r.outcome !== ACCEPTED && (!evMatch.county || r.county === evMatch.county) && (!evMatch.caseType || r.caseType === evMatch.caseType) && (!evMatch.form || r.form === evMatch.form); });
      var evYm = evMatch.date.slice(0, 7), end = lastDay(), partial = end && +end.slice(8, 10) < 25 ? end.slice(0, 7) : "";
      var bMs = curMonths.filter(function (m) { return m < evYm; }), aMs = curMonths.filter(function (m) { return (+evMatch.date.slice(8, 10) > 1 ? m > evYm : m >= evYm) && m !== partial; });
      var bN = evScoped.filter(function (r) { return bMs.indexOf(r.date.slice(0, 7)) >= 0 && r.tags.indexOf(evMatch.tag) >= 0; }).length / Math.max(1, bMs.length);
      var aN = evScoped.filter(function (r) { return aMs.indexOf(r.date.slice(0, 7)) >= 0 && r.tags.indexOf(evMatch.tag) >= 0; }).length / Math.max(1, aMs.length);
      var ch = bN ? Math.round((aN - bN) / bN * 100) : 0;
      return evMatch.name + " targeted " + q(evMatch.tag) + ": it went from " + bN.toFixed(1) + " per month before to " + aN.toFixed(1) + " per full month after (" + (ch > 0 ? "+" : "") + ch + "%). Open Over time to see the full chart.";
    }

    // 4. Trends & forecast
    if (/\b(trend|grow|growing|ris|rising|increas|shrink|fall|falling|drop|forecast|next)\b/.test(t)) {
      var from = $("fFrom").value, to = $("fTo").value; if (from > to) { var x = from; from = to; to = x; }
      var ms = curMonths.filter(function (m) { return m >= from && m <= to; });
      var end2 = lastDay(), part2 = end2 && +end2.slice(8, 10) < 25 && ms[ms.length - 1] === end2.slice(0, 7);
      var full = part2 ? ms.slice(0, -1) : ms, k = Math.min(3, Math.floor(full.length / 2));
      if (k < 1) return "There are not enough full months in range to compute a trend yet.";
      var recM = full.slice(-k), befM = full.slice(-2 * k, -k);
      var rN = rows.filter(function (r) { return recM.indexOf(r.date.slice(0, 7)) >= 0; }), bN2 = rows.filter(function (r) { return befM.indexOf(r.date.slice(0, 7)) >= 0; });
      var ch2 = bN2.length ? Math.round((rN.length - bN2.length) / bN2.length * 100) : 0;
      var rc = countTags(rN), bc = countTags(bN2), up = null;
      TAGS.forEach(function (tg) {
        var r = rc[tg] || 0, b = bc[tg] || 0, c = b >= 3 ? Math.round((r - b) / b * 100) : 0;
        if (r >= 6 && c >= 20 && (!up || r - b > up.r - up.b)) up = { t: tg, r: r, b: b, c: c };
      });
      return "Across " + scope + ", filings sent back averaged " + Math.round(rN.length / k) + " per month recently vs. " + Math.round(bN2.length / k) + " before (" + (ch2 > 0 ? "+" : "") + ch2 + "%)." + (up ? " The fastest-growing problem is " + q(up.t) + " (+" + up.c + "%)." : "") + " At that pace, expect about " + Math.round((rN.length / k) * 3).toLocaleString() + " over the next three months.";
    }

    // 5. Co-occurring problems
    if (/\b(together|pair|pairs|multiple|more than one|combo|both)\b/.test(t)) {
      var multi = rows.filter(function (r) { return r.tags.length > 1; });
      if (!multi.length) return "None of the sent-back " + scope + " shown have more than one problem.";
      var pairs = {};
      multi.forEach(function (r) {
        var s = r.tags.filter(function (tg) { return tg !== NEEDS_REVIEW; }).slice().sort();
        for (var i = 0; i < s.length; i++) for (var j = i + 1; j < s.length; j++) { var pk = s[i] + " + " + s[j]; pairs[pk] = (pairs[pk] || 0) + 1; }
      });
      var topP = topEntries(pairs).slice(0, 2);
      return pct(multi.length, rows.length) + " of sent-back " + scope + " have more than one problem (" + multi.length.toLocaleString() + " filings)." + (topP[0] ? " The most common pair is " + topP[0][0].toLowerCase() + " (" + topP[0][1] + " filings)" + (topP[1] ? ", followed by " + topP[1][0].toLowerCase() + " (" + topP[1][1] + ")" : "") + "." : "");
    }

    // 6. Outcomes / counter fixes
    if (/\b(outcome|counter|fixed|reject|rejected|returned|start over)\b/.test(t)) {
      var oc = {}; rows.forEach(function (r) { oc[r.outcome] = (oc[r.outcome] || 0) + 1; });
      return "Among " + rows.length.toLocaleString() + " sent-back " + scope + ": " + pct(oc["Rejected"] || 0, rows.length) + " were rejected outright, " + pct(oc["Returned to fix"] || 0, rows.length) + " were returned to fix, and " + pct(oc["Fixed at counter"] || 0, rows.length) + " were fixed at the counter the same day.";
    }

    // 7. Regions or county tiers
    if (dataMode === "sample" && /\b(region|metro|mid-?size|rural|central|northwest|north central|northeast|west central|east central|southwest|southeast)\b/.test(t)) {
      var hitTier = TIERS.filter(function (tr) { return t.indexOf(tr.toLowerCase()) >= 0; })[0];
      var hitReg = REGIONS.filter(function (rg) { return t.indexOf(rg.toLowerCase()) >= 0; })[0];
      var grp = lastAllRows.filter(function (r) { return (!hitTier || tierOf(r.county) === hitTier) && (!hitReg || regionOf(r.county) === hitReg); });
      var label = (hitTier ? hitTier.toLowerCase() + " " : "") + (hitReg ? hitReg + " " : "") + "counties";
      var gTe = topEntries(countTags(grp))[0];
      var gEv = curHasSubs ? lastAllEvery.filter(function (r) { return (!hitTier || tierOf(r.county) === hitTier) && (!hitReg || regionOf(r.county) === hitReg); }) : [];
      return "In " + label + ", there are " + grp.length.toLocaleString() + " sent-back filings" + (curHasSubs && gEv.length ? " (" + pct(gEv.filter(isFlagged).length, gEv.length) + " of " + gEv.length.toLocaleString() + " sent)" : "") + (gTe ? ", most often for " + q(gTe[0]) + " (" + pct(gTe[1], grp.length) + ")." : ".");
    }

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
      var bc2 = topEntries(countBy(rows, "county"));
      var top = rows.filter(function (r) { return r.county === bc2[0][0]; }), tp2 = topEntries(countTags(top))[0];
      return "I would start with " + placeName(bc2[0][0]) + ": it has " + bc2[0][1].toLocaleString() + " of the " + rows.length.toLocaleString() + " sent-back " + scope + " shown (" + pct(bc2[0][1], rows.length) + ")" + (tp2 ? ", most often for " + q(tp2[0]) + " (" + tp2[1] + ")" : "") + "." + (bc2[1] ? " " + placeName(bc2[1][0]) + " comes next with " + bc2[1][1].toLocaleString() + "." : "");
    }
    if (/fix|\bdo\b|change|improve|help/.test(t) && te[0]) {
      return "The biggest problem in the " + scope + " shown is " + q(te[0][0]) + ", on " + pct(te[0][1], rows.length) + " of them. One fix to try: " + FIXES[te[0][0]].charAt(0).toLowerCase() + FIXES[te[0][0]].slice(1) + (te[1] ? " Next would be " + q(te[1][0]) + ": " + FIXES[te[1][0]].charAt(0).toLowerCase() + FIXES[te[1][0]].slice(1) : "");
    }
    if (/why/.test(t)) return "The counts show where filings are sent back, not why. " + (te[0] ? "The most common reason clerks gave is " + q(te[0][0]) + ", on " + pct(te[0][1], rows.length) + " of the sent-back " + scope + "; " : "") + "a few conversations with clerks would tell us what filers misunderstand.";
    return "There are " + rows.length.toLocaleString() + " sent-back " + scope + " shown" + (te[0] ? ", most often for " + q(te[0][0]) + " (" + pct(te[0][1], rows.length) + ")" + (te[1] ? " and " + q(te[1][0]) + " (" + pct(te[1][1], rows.length) + ")" : "") : "") + ". You can ask to compare two counties, check trends, see outcomes, ask about a change, or ask about a problem or form.";
  }
  function countBy(rows, key) { var o = {}; rows.forEach(function (r) { var k = r[key] || "form not given"; o[k] = (o[k] || 0) + 1; }); return o; }
  function starterQuestions() {
    var c = $("fCounty").value;
    if (c) return ["Compare " + c + " to the state average", "What problems happen together here?", "What is the trend over recent months?"];
    return ["Compare Marion and Lake", "Which problem is growing most?", "Did the Marion small claims form change help?"];
  }
  function showTries() {
    var log = $("askLog"); if (log.childNodes.length) return;
    shownSynth = synthText; answer("AI summary, preview", synthText, "Reading the dashboard...");
    var d = el("div", { "class": "try" });
    d.appendChild(el("p", { "class": "hint" }, "Try one of these:"));
    starterQuestions().forEach(function (t) { var b = el("button", { type: "button" }, t); b.addEventListener("click", function () { ask(t); $("askQ").focus(); }); d.appendChild(b); });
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
  $("askPanel").addEventListener("keydown", function (e) { if (e.key === "Escape") closeChat(true); });
  document.addEventListener("focusin", function (e) {
    var panel = $("askPanel"); if (panel.hidden || panel.contains(e.target) || !e.target.getBoundingClientRect) return;
    var a = e.target.getBoundingClientRect(), b = panel.getBoundingClientRect();
    if (a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom) closeChat(false);
  });
