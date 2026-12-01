  // ---------- Live suggestion on the Tag tab ----------
  // Where the model is served, it picks one problem from the fixed list; on the Space, OpenJev first thinks
  // the note through in its own words (shown as it writes). Elsewhere the keyword rules suggest at once.
  // Nothing is ticked until the clerk clicks Accept.
  var sugg = null, accepted = {}, liveTimer = null, liveRun = 0, lastNote = "", thinking = null;
  function sameTags(a, b) { return a && b && a.items.map(function (i) { return i.tag; }).join("|") === b.items.map(function (i) { return i.tag; }).join("|"); }
  function renderSuggest() {
    var box = $("suggest"); box.innerHTML = "";
    if (!sugg && !thinking) { box.hidden = true; return; }
    box.hidden = false;
    var removed = scrub($("logNote").value).removed;
    if (thinking) {
      box.appendChild(el("div", { "class": "label-sm src" }, thinking.deciding ? MODEL_NAME + " is choosing a problem..." : MODEL_NAME + " is thinking..."));
      box.appendChild(el("p", { "class": "why thought", "data-think": "1" }, thinking.text ? thinking.text + (thinking.deciding ? "" : " ▍") : "Reading the note..."));
      if (removed) box.appendChild(el("p", { "class": "hint" }, "Sent without " + removed + "."));
      return;
    }
    if (sugg.items.length) {
      box.appendChild(el("div", { "class": "label-sm src" }, sugg.by === "model" ? MODEL_NAME + " suggests"
        : "Keyword rules suggest" + (sugg.modelUnsure ? " (" + MODEL_SHORT + " was not sure)" : MODEL_HOST && !modelReady ? " (" + MODEL_SHORT + " not ready)" : "")));
      var ul = el("ul");
      sugg.items.forEach(function (it) {
        var li = el("li");
        li.appendChild(el("strong", null, it.tag));
        li.appendChild(el("span", { "class": "conf" }, sugg.by === "model" ? "(" + confWord(it.confidence) + ")" : "(keyword match)"));
        li.appendChild(el("div", { "class": "why" }, "Because " + it.why + "."));
        ul.appendChild(li);
      });
      box.appendChild(ul);
      if (sugg.state === "open") {
        var act = el("div", { "class": "actions" });
        var n = sugg.items.length;
        var ok = el("button", { type: "button", "class": "btn secondary sm", id: "suggestAccept" }, n === 1 ? "Accept" : n === 2 ? "Accept both" : "Accept all " + n);
        ok.addEventListener("click", function () {
          sugg.items.forEach(function (it) { pressTag(it.tag, true); accepted[it.tag] = { by: sugg.by, why: it.why, words: sugg.by === "model" ? sugg.thought || "" : "" }; });
          sugg.state = "accepted"; renderSuggest();
          $("logTags").querySelector('[data-t="' + sugg.items[0].tag + '"]').focus({ preventScroll: true });
        });
        act.appendChild(ok);
        if (sugg.thought) act.appendChild(reasoningBox(sugg.thought));
        box.appendChild(act);
      } else {
        box.appendChild(el("p", { "class": "hint" }, "Ticked below."));
        if (sugg.thought) box.appendChild(reasoningBox(sugg.thought));
      }
    } else if (sugg.unsure) {
      box.appendChild(el("p", { "class": "hint" }, MODEL_NAME + " is not sure what this note describes. Pick the problems below."));
      if (sugg.thought) box.appendChild(reasoningBox(sugg.thought));
    }
    if (removed) box.appendChild(el("p", { "class": "hint" }, sugg.by === "model" ? "Sent without " + removed + "." : "When you save, the note loses " + removed + "."));
  }
  function keepState(next) { if (next && sugg && sameTags(sugg, next) && sugg.by === next.by) next.state = sugg.state; return next; }
  function suggestNow() {
    var note = $("logNote").value.trim();
    if (note === lastNote) return;
    lastNote = note;
    var run = ++liveRun;
    function stale() { return run !== liveRun; }
    thinking = null;
    if (note.length < 8 || note.split(/\s+/).length < 2) { sugg = null; renderSuggest(); return; }
    var rules = classifyWhy(note);
    var fromRules = rules.length ? { by: "rules", items: rules, state: "open" } : null;
    function useRules(extra) {
      thinking = null; sugg = keepState(fromRules);
      if (sugg && extra) for (var k in extra) sugg[k] = extra[k];
      renderSuggest();
    }
    var tryModel = MODEL_HOST && window.fetch && (modelReady || Date.now() - modelCheckedAt > 30000);
    if (!tryModel) { useRules(); return; }
    var caseType = $("logCase").value, form = $("logForm1").value;
    thinking = { text: "", deciding: !MODEL_WRITES }; var mine = thinking; renderSuggest();
    (modelReady ? Promise.resolve(true) : modelAvailable()).then(function (ok) {
      if (stale()) return;
      if (!ok) { useRules(); return; }
      return thinkModel(caseType, form, note, stale, function (t) {
        mine.text = t;
        var n = $("suggest").querySelector("[data-think]");
        if (n) n.textContent = t + " ▍"; else renderSuggest();
      }).then(function (thought) {
        if (stale()) return;
        mine.text = thought; mine.deciding = true; renderSuggest();
        return askModel(caseType, form, note, thought).then(function (ans) {
          if (stale()) return;
          thinking = null;
          if (ans.tag) { sugg = keepState({ by: "model", items: [{ tag: ans.tag, why: ans.why, confidence: ans.confidence }], state: "open" }); sugg.thought = thought; renderSuggest(); }
          else if (fromRules) useRules({ modelUnsure: true, thought: thought });
          else { sugg = { by: "model", items: [], unsure: true, thought: thought }; renderSuggest(); }
        });
      });
    }).catch(function () { if (stale()) return; showModel(false); useRules(); });
  }
  $("logNote").addEventListener("input", function () {
    clearTimeout(liveTimer);
    liveTimer = setTimeout(suggestNow, 700);
  });

