  // ---------- Reference lists ----------
  var COUNTIES = ["Marion", "Lake", "Allen", "Hamilton", "St. Joseph", "Vanderburgh", "Monroe", "Tippecanoe"];
  var COUNTY_W = [9, 5, 4, 3.5, 3, 2.2, 1.6, 1.8];
  var CASES = {
    "Small claims": ["Small claims notice of claim", "Small claims counterclaim"],
    "Protective order": ["Petition for order of protection", "Petition to modify or extend order"],
    "Family": ["Petition for dissolution, no children", "Petition for dissolution, with children", "Petition to modify child support"],
    "Eviction": ["Tenant answer or request for hearing"],
    "Name change": ["Petition for change of name"]
  };
  var CASE_W = [6, 3, 4, 2.5, 1];
  var TAGS = ["Missing signature", "Wrong form", "Wrong county or court", "Missing required details", "Missing fee or fee waiver", "Citation not found or wrong", "Missing addresses for service", "Not verified or notarized", "Pages missing or unreadable", "Missing repeated-conduct facts"];
  var REPEATED = "Missing repeated-conduct facts";
  var OUTCOMES = ["Rejected", "Returned to fix", "Fixed at counter"];
  var ACCEPTED = "Accepted";  // imported or sample filings that were not sent back; they have no problems
  var NEEDS_REVIEW = "Needs review";

  // How likely each problem is for each case type (sample weights). Repeated-conduct facts are drawn
  // as "Missing required details" and relabelled after the draw, so the random sequence stays the same.
  var TAG_W = {
    "Small claims":     [6, 2, 4, 5, 3, 1, 4, 1, 1, 0],
    "Protective order": [4, 2, 2, 7, 0.3, 1, 3, 3, 1, 0],
    "Family":           [4, 4, 2, 5, 3, 1.5, 2, 4, 2, 0],
    "Eviction":         [3, 3, 3, 4, 1, 2.5, 1, 1, 1, 0],
    "Name change":      [3, 2, 2, 3, 3, 0.3, 1, 3, 1, 0]
  };

  // Made-up changes for the before/after panel
  var EVENTS = [
    { id: "sc-form", name: "Revised small claims form (Marion, Jun 1)", date: "2026-06-01", county: "Marion", caseType: "Small claims", tag: "Missing signature", factor: 0.35,
      desc: "Sample change: Marion County small claims court adds a clearer signature box and a one-page checklist to its notice of claim form on June 1, 2026." },
    { id: "po-guide", name: "Protective order guide (Lake, Jul 15)", date: "2026-07-15", county: "Lake", caseType: "Protective order", tag: "Missing repeated-conduct facts", seedTag: "Missing required details", factor: 0.45,
      desc: "Sample change: Lake County starts giving stalking and harassment filers a short guide on July 15, 2026, explaining that the petition must describe every incident, not only the latest one." },
    { id: "fam-kiosk", name: "Self-help kiosk (Allen, Aug 1)", date: "2026-08-01", county: "Allen", caseType: "Family", tag: "Wrong form", factor: 0.55,
      desc: "Sample change: Allen County puts a form-finder kiosk in the clerk's lobby for family cases on August 1, 2026." }
  ];

  // ---------- Seeded sample data ----------
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var rnd = mulberry32(4535);
  function pickW(items, w, rng) { var s = 0, i; for (i = 0; i < w.length; i++) s += w[i]; var r = (rng || rnd)() * s; for (i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

  var records = [];
  var start = new Date(2026, 0, 1).getTime(), end = new Date(2026, 9, 28).getTime();
  var caseNames = Object.keys(CASES);
  for (var k = 0; k < 900; k++) {
    var d = new Date(start + rnd() * (end - start));
    var date = iso(d);
    var county = pickW(COUNTIES, COUNTY_W);
    var ct = pickW(caseNames, CASE_W);
    var form = CASES[ct][Math.floor(rnd() * CASES[ct].length)];
    var w = TAG_W[ct].slice();
    EVENTS.forEach(function (ev) {
      if (county === ev.county && ct === ev.caseType && date >= ev.date) w[TAGS.indexOf(ev.seedTag || ev.tag)] *= ev.factor;
    });
    var nTags = rnd() < 0.55 ? 1 : (rnd() < 0.75 ? 2 : 3);
    var tags = [];
    var guard = 0;
    while (tags.length < nTags && guard++ < 20) { var t = pickW(TAGS, w); if (tags.indexOf(t) < 0) tags.push(t); }
    // Event effect: remove the targeted tag from some later filings entirely (drop the record if nothing remains)
    var outcome = pickW(OUTCOMES, [4, 4, 2]);
    records.push({ date: date, county: county, caseType: ct, form: form, tags: tags, outcome: outcome, source: "sample" });
  }

  // Most protective order petitions sent back for missing details lack facts showing repeated conduct.
  var poDetails = 0;
  records.forEach(function (r) {
    var i = r.tags.indexOf("Missing required details");
    if (r.caseType === "Protective order" && i >= 0 && poDetails++ % 5 < 3) r.tags[i] = REPEATED;
  });

  // Times sent and accepted filings come from a second random sequence, so the flagged filings above
  // stay exactly as they were. Made up: sent-back filings come in more often in the evening, when the
  // clerk's office is closed, and some counties send back a larger share than others.
  var rnd2 = mulberry32(1016);
  var HOUR_W_FLAGGED = [1, 0.6, 0.4, 0.3, 0.3, 0.5, 1, 2, 4, 5, 5, 5, 5, 5, 5, 5, 4, 4, 5, 6, 6, 5, 4, 2];
  var HOUR_W_ACCEPTED = [0.4, 0.2, 0.1, 0.1, 0.1, 0.3, 1, 3, 7, 9, 9, 8, 7, 8, 9, 8, 6, 4, 3, 3, 2.5, 2, 1.5, 0.8];
  var HOURS = []; for (var hh = 0; hh < 24; hh++) HOURS.push(hh);
  function sampleTime(w) { return pad(pickW(HOURS, w, rnd2)) + ":" + pad(Math.floor(rnd2() * 60)); }
  records.forEach(function (r) { r.time = sampleTime(HOUR_W_FLAGGED); });
  var SHARE_C = { "Marion": 0.17, "Lake": 0.27, "Allen": 0.14, "Hamilton": 0.09, "St. Joseph": 0.2, "Vanderburgh": 0.22, "Monroe": 0.12, "Tippecanoe": 0.15 };
  var SHARE_CT = { "Small claims": 0.9, "Protective order": 1.45, "Family": 1.1, "Eviction": 1, "Name change": 0.75 };
  var flaggedBy = {};
  records.forEach(function (r) { var key = r.county + "|" + r.caseType; flaggedBy[key] = (flaggedBy[key] || 0) + 1; });
  var monthDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 28], dayTotal = monthDays.reduce(function (a, b) { return a + b; }, 0);
  Object.keys(flaggedBy).sort().forEach(function (key) {
    var p = key.split("|"), share = Math.min(0.6, SHARE_C[p[0]] * SHARE_CT[p[1]]);
    var accepted = Math.round(flaggedBy[key] * (1 - share) / share);
    for (var a = 0; a < accepted; a++) {
      var dayN = Math.floor(rnd2() * dayTotal), mo = 0;
      while (dayN >= monthDays[mo]) { dayN -= monthDays[mo]; mo++; }
      var forms = CASES[p[1]];
      records.push({ date: "2026-" + pad(mo + 1) + "-" + pad(dayN + 1), time: sampleTime(HOUR_W_ACCEPTED), county: p[0], caseType: p[1], form: forms[Math.floor(rnd2() * forms.length)], tags: [], outcome: ACCEPTED, source: "sample" });
    }
  });
  // The dashboard shows either the made-up sample or only the rows someone imported.
  var sampleRecords = records, myRecords = null, myLabel = "", dataMode = "sample";

