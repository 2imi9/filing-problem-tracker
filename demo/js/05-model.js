  // ---------- Sorting model (Kev) ----------
  // Sorting model. Used only where the page is served next to the model at the same address: Kev-0.8B on
  // this computer by scripts/serve-local.py or on the Hugging Face Space by space/server.py. The static site
  // never looks for it. Kev only picks; OpenJev on a Space could also write its reasoning (/v1/explain).
  var ON_THIS_COMPUTER = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var MODEL_HOST = ON_THIS_COMPUTER || /\.hf\.space$/.test(location.hostname);
  var MODEL_PLACE = ON_THIS_COMPUTER ? "on this computer" : "in this Space", MODEL_WRITES = !ON_THIS_COMPUTER;
  // The Hugging Face copy shows the original proposal, including a preview of the dashboard summary.
  var PROPOSAL = /\.hf\.space$/.test(location.hostname);
  var MODEL_SHORT, MODEL_NAME, MODEL_FULL, MODEL_ID, MIN_CONFIDENCE, HIGH_CONFIDENCE, MEDIUM_CONFIDENCE;
  // The server says which model it runs in GET /v1/version, e.g. { "model": "jaredpalmer/kev-0.8b@v1.0" }.
  function nameModel(id) {
    var kev = /kev/i.test(id), size = /kev-([\d.]+b)/i.exec(id);
    MODEL_SHORT = kev ? "Kev" : "OpenJev"; MODEL_NAME = MODEL_SHORT + " (AI)"; MODEL_WRITES = !ON_THIS_COMPUTER && !kev;
    MODEL_FULL = kev ? "Kev" + (size ? "-" + size[1].toUpperCase() : "") : "OpenJev Flash 9B";
    MODEL_ID = kev ? "kev-latest" : "openjev-flash-9b";
    // Kev-0.8B spreads its chances more thinly than OpenJev, so its cut-offs are lower. They come from
    // scripts/check-space.py on 54 made-up notes: at 0.15 Kev suggested 37 right and 2 wrong, and every pick at 0.5 or more was right.
    MIN_CONFIDENCE = kev ? 0.15 : 0.6; HIGH_CONFIDENCE = kev ? 0.5 : 0.8; MEDIUM_CONFIDENCE = kev ? 0.3 : 0.6;
    if (MODEL_HOST) $("aiNote").textContent = "AI use: the " + MODEL_FULL + " model suggests a problem while a clerk types a note on the Tag tab, and sorts the rows the keyword rules cannot on Import. "
      + (MODEL_WRITES ? "It first thinks the note through in its own words, which can be wrong, then picks the problem from a fixed list." : "It picks the problem and the reason from a fixed list and writes nothing of its own.")
      + " The clerk makes every final call, names and case numbers are taken out before a note is sent, the dashboard uses no AI, and every number is counted by code."
      + (PROPOSAL ? " The dashboard's chat panel, with its summary and answers, is a preview of a proposed AI feature: on this copy, code writes them from the counts." : "");
  }
  nameModel("kev-0.8b");
  function fetchWithin(ms, url, options) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl && setTimeout(function () { ctl.abort(); }, ms);
    options = options || {}; if (ctl) options.signal = ctl.signal;
    return fetch(url, options).then(function (r) { clearTimeout(timer); return r; }, function (e) { clearTimeout(timer); throw e; });
  }
  var NONE_OF_THESE = "None of these";
  var TAG_HELP = {
    "Missing signature": "The filing or a page of it was not signed.",
    "Wrong form": "The wrong form, or an old version of the form, was used.",
    "Wrong county or court": "It was filed in a county or court that cannot hear it.",
    "Missing required details": "Facts the form asks for were left out, such as dates, amounts or a description.",
    "Missing fee or fee waiver": "The filing fee was not paid and no fee waiver was filed.",
    "Citation not found or wrong": "It cites a case or statute that does not exist or does not say that.",
    "Missing addresses for service": "An address needed to serve the other party is missing.",
    "Not verified or notarized": "It needed to be sworn, verified or notarized and was not.",
    "Pages missing or unreadable": "Pages are missing, blank or cannot be read.",
    "Missing repeated-conduct facts": "A stalking or harassment petition describes only one incident, but the law asks for repeated or continuing conduct."
  };
  // The reason the model gives for each problem. It picks one problem; it never writes its own text.
  var REASONS = [
    [REPEATED, "the note says the petition describes only one incident, not repeated conduct"],
    ["Missing required details", "the note says dates, an amount, a description or another required fact is missing"],
    ["Missing signature", "the note says the filing or a page is not signed"],
    ["Wrong form", "the note says the wrong form or an old version was used"],
    ["Wrong county or court", "the note says it belongs in another county or court"],
    ["Missing fee or fee waiver", "the note says the fee was not paid and no waiver was filed"],
    ["Citation not found or wrong", "the note says a cited case or statute does not exist or is wrong"],
    ["Missing addresses for service", "the note says an address for the other party is missing"],
    ["Not verified or notarized", "the note says it was not sworn, verified or notarized"],
    ["Pages missing or unreadable", "the note says pages are missing, blank or unreadable"],
    [NONE_OF_THESE, "the note does not say what was wrong with the filing"]
  ];
  // On the Space, OpenJev thinks the note through in its own words before it picks a problem. onText gets the
  // cleaned text so far; the promise gives the final text, or "" where the model does not write (Kev).
  function tidy(t) {
    t = scrub(t.replace(/\s+/g, " ").trim()).text;
    return t.length > 360 ? t.slice(0, 360).replace(/\s+\S*$/, "") + "..." : t;
  }
  function thinkModel(caseType, form, note, stale, onText) {
    if (!MODEL_WRITES || !window.fetch || !window.ReadableStream || !window.TextDecoder) return Promise.resolve("");
    var text = "";
    return fetchWithin(120000, "/v1/explain", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ case_type: caseType || "not given", form: form || "not given", clerk_note: scrub(note).text, problems: TAGS })
    }).then(function (r) {
      if (!r.ok || !r.body) return "";
      var reader = r.body.getReader(), dec = new TextDecoder();
      return (function pump() {
        return reader.read().then(function (x) {
          if (stale()) { reader.cancel(); return ""; }
          if (x.done) return tidy(text);
          text += dec.decode(x.value, { stream: true });
          if (text.length > 480) { reader.cancel(); return tidy(text); }
          onText(tidy(text));
          return pump();
        });
      })();
    }).catch(function () { return text ? tidy(text) : ""; });
  }
  // "Show reasoning": the model's own words, folded away once the suggestion is up.
  function reasoningBox(text) {
    var d = el("details", { "class": "reasoning" });
    d.appendChild(el("summary", { "data-act": "why" }, "Show reasoning"));
    d.appendChild(el("p", null, text));
    d.appendChild(el("p", { "class": "by" }, MODEL_NAME + ", in its own words. It can be wrong."));
    return d;
  }
  function confWord(c) { return c >= HIGH_CONFIDENCE ? "high confidence" : c >= MEDIUM_CONFIDENCE ? "medium confidence" : "low confidence"; }
  // Says on the Import tab whether the model is there, so its work is not invisible.
  var modelReady = null, modelCheckedAt = 0;
  function showModel(ready) {
    modelReady = ready; modelCheckedAt = Date.now();
    if (!MODEL_HOST) return;
    $("aiLine").textContent = ready ? MODEL_NAME + " suggests here, running " + MODEL_PLACE + "." : MODEL_NAME + " is not ready yet, so keyword rules suggest.";
    $("modelLine").textContent = ready ? MODEL_NAME + " sorts the rows the keyword rules cannot, running " + MODEL_PLACE + "." : MODEL_NAME + " is not ready yet, so keyword rules sort every row.";
  }
  function modelAvailable() {
    if (!MODEL_HOST || !window.fetch) return Promise.resolve(false);
    return fetchWithin(5000, "/v1/version").then(function (r) {
      return r.json().then(function (j) { var id = j && (j.model || j.model_dir); if (typeof id === "string") nameModel(id); }, function () {}).then(function () { return r.ok; });
    }, function () { return false; }).then(function (ok) { showModel(ok); return ok; });
  }
  modelAvailable();
  // One typed decision per note: { tag, why, confidence }. tag is null when the model is unsure or picks
  // "None of these". The note is cleaned of names and case numbers before it is sent.
  function askModel(caseType, form, note, thought) {
    // One option per problem, described by its reason ("The note says ..."). On 54 made-up notes this asked
    // Kev-0.8B better than problem-and-reason pairs whose chances were added up (scripts/check-space.py).
    var criteria = {};
    REASONS.forEach(function (r) { criteria[r[0]] = r[1].charAt(0).toUpperCase() + r[1].slice(1) + "."; });
    return fetchWithin(120000, "/v1/systemone", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL_ID,
        state: thought ? { case_type: caseType || "not given", form: form || "not given", clerk_note: scrub(note).text.slice(0, 1000), your_reasoning: thought }
          : { case_type: caseType || "not given", form: form || "not given", clerk_note: scrub(note).text.slice(0, 1000) },
        questions: { problem: { type: "choice", instructions: "A court clerk turned this filing away and typed the note. Which problem does the note describe, and why?", criteria: criteria } }
      })
    }).then(function (r) {
      if (r.status === 422) return null;  // the server turned this one note down: unsure, not a stopped model
      if (!r.ok) throw new Error("model " + r.status); return r.json();
    }).then(function (j) {
      var a = j && j.answers && j.answers.problem, p = a && a.probabilities;
      if (!a || !criteria.hasOwnProperty(a.choice)) return { tag: null };
      // The likeliest problem wins; confidence is 0 at an even spread and 1 when all the chance is on it.
      var win = a.choice, n = REASONS.length;
      if (p) REASONS.forEach(function (r) { if ((p[r[0]] || 0) > (p[win] || 0)) win = r[0]; });
      var conf = p ? Math.max(0, ((p[win] || 0) - 1 / n) / (1 - 1 / n)) : a.confidence;
      if (TAGS.indexOf(win) < 0 || !(conf >= MIN_CONFIDENCE)) return { tag: null, confidence: conf };
      return { tag: win, why: REASONS.filter(function (r) { return r[0] === win; })[0][1], confidence: conf };
    });
  }
