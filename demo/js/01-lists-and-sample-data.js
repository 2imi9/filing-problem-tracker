  // ---------- Reference lists ----------
  // Made-up weights, baseline sent-back shares, regions and court-size tiers for 83 of Indiana's 92 counties
  // (~90% of the state). Nine smaller counties (Benton, Blackford, Crawford, Martin, Ohio, Switzerland,
  // Tipton, Union, Warren) are intentionally left out so the "no data" state on the map remains testable.
  var COUNTY_INFO = {
    "Adams":       { w: 0.9,  share: 0.16, region: "Northeast",     tier: "Rural" },
    "Allen":       { w: 8.0,  share: 0.14, region: "Northeast",     tier: "Metro" },
    "Bartholomew": { w: 2.1,  share: 0.15, region: "Southeast",     tier: "Mid-size" },
    "Boone":       { w: 1.8,  share: 0.11, region: "Central",       tier: "Mid-size" },
    "Brown":       { w: 0.55, share: 0.18, region: "Southeast",     tier: "Rural" },
    "Carroll":     { w: 0.65, share: 0.19, region: "North Central", tier: "Rural" },
    "Cass":        { w: 1.05, share: 0.21, region: "North Central", tier: "Rural" },
    "Clark":       { w: 2.9,  share: 0.18, region: "Southeast",     tier: "Mid-size" },
    "Clay":        { w: 0.8,  share: 0.22, region: "West Central",  tier: "Rural" },
    "Clinton":     { w: 0.95, share: 0.20, region: "West Central",  tier: "Rural" },
    "Daviess":     { w: 0.9,  share: 0.19, region: "Southwest",     tier: "Rural" },
    "DeKalb":      { w: 1.15, share: 0.17, region: "Northeast",     tier: "Rural" },
    "Dearborn":    { w: 1.4,  share: 0.16, region: "Southeast",     tier: "Mid-size" },
    "Decatur":     { w: 0.75, share: 0.18, region: "Southeast",     tier: "Rural" },
    "Delaware":    { w: 2.7,  share: 0.21, region: "East Central",  tier: "Mid-size" },
    "Dubois":      { w: 1.15, share: 0.13, region: "Southwest",     tier: "Rural" },
    "Elkhart":     { w: 4.8,  share: 0.19, region: "North Central", tier: "Metro" },
    "Fayette":     { w: 0.75, share: 0.24, region: "East Central",  tier: "Rural" },
    "Floyd":       { w: 2.0,  share: 0.15, region: "Southeast",     tier: "Mid-size" },
    "Fountain":    { w: 0.55, share: 0.21, region: "West Central",  tier: "Rural" },
    "Franklin":    { w: 0.65, share: 0.17, region: "Southeast",     tier: "Rural" },
    "Fulton":      { w: 0.65, share: 0.20, region: "North Central", tier: "Rural" },
    "Gibson":      { w: 0.95, share: 0.18, region: "Southwest",     tier: "Rural" },
    "Grant":       { w: 1.6,  share: 0.23, region: "East Central",  tier: "Mid-size" },
    "Greene":      { w: 0.9,  share: 0.22, region: "West Central",  tier: "Rural" },
    "Hamilton":    { w: 7.0,  share: 0.09, region: "Central",       tier: "Metro" },
    "Hancock":     { w: 2.1,  share: 0.12, region: "Central",       tier: "Mid-size" },
    "Harrison":    { w: 1.05, share: 0.18, region: "Southeast",     tier: "Rural" },
    "Hendricks":   { w: 3.9,  share: 0.11, region: "Central",       tier: "Metro" },
    "Henry":       { w: 1.25, share: 0.22, region: "East Central",  tier: "Rural" },
    "Howard":      { w: 2.1,  share: 0.20, region: "North Central", tier: "Mid-size" },
    "Huntington":  { w: 1.0,  share: 0.18, region: "Northeast",     tier: "Rural" },
    "Jackson":     { w: 1.2,  share: 0.19, region: "Southeast",     tier: "Rural" },
    "Jasper":      { w: 0.95, share: 0.17, region: "Northwest",     tier: "Rural" },
    "Jay":         { w: 0.65, share: 0.22, region: "East Central",  tier: "Rural" },
    "Jefferson":   { w: 0.9,  share: 0.20, region: "Southeast",     tier: "Rural" },
    "Jennings":    { w: 0.85, share: 0.23, region: "Southeast",     tier: "Rural" },
    "Johnson":     { w: 3.8,  share: 0.13, region: "Central",       tier: "Mid-size" },
    "Knox":        { w: 1.05, share: 0.21, region: "Southwest",     tier: "Rural" },
    "Kosciusko":   { w: 2.0,  share: 0.15, region: "North Central", tier: "Mid-size" },
    "LaGrange":    { w: 1.05, share: 0.16, region: "Northeast",     tier: "Rural" },
    "LaPorte":     { w: 2.6,  share: 0.19, region: "Northwest",     tier: "Mid-size" },
    "Lake":        { w: 10.0, share: 0.27, region: "Northwest",     tier: "Metro" },
    "Lawrence":    { w: 1.25, share: 0.21, region: "Southwest",     tier: "Mid-size" },
    "Madison":     { w: 3.1,  share: 0.22, region: "Central",       tier: "Mid-size" },
    "Marion":      { w: 18.0, share: 0.17, region: "Central",       tier: "Metro" },
    "Marshall":    { w: 1.2,  share: 0.17, region: "North Central", tier: "Rural" },
    "Miami":       { w: 1.0,  share: 0.21, region: "North Central", tier: "Rural" },
    "Monroe":      { w: 3.3,  share: 0.12, region: "West Central",  tier: "Mid-size" },
    "Montgomery":  { w: 1.05, share: 0.18, region: "West Central",  tier: "Rural" },
    "Morgan":      { w: 1.85, share: 0.17, region: "Central",       tier: "Mid-size" },
    "Newton":      { w: 0.5,  share: 0.21, region: "Northwest",     tier: "Rural" },
    "Noble":       { w: 1.25, share: 0.18, region: "Northeast",     tier: "Rural" },
    "Orange":      { w: 0.6,  share: 0.23, region: "Southwest",     tier: "Rural" },
    "Owen":        { w: 0.65, share: 0.22, region: "West Central",  tier: "Rural" },
    "Parke":       { w: 0.5,  share: 0.21, region: "West Central",  tier: "Rural" },
    "Perry":       { w: 0.6,  share: 0.20, region: "Southwest",     tier: "Rural" },
    "Pike":        { w: 0.5,  share: 0.23, region: "Southwest",     tier: "Rural" },
    "Porter":      { w: 4.0,  share: 0.15, region: "Northwest",     tier: "Metro" },
    "Posey":       { w: 0.75, share: 0.16, region: "Southwest",     tier: "Rural" },
    "Pulaski":     { w: 0.5,  share: 0.22, region: "Northwest",     tier: "Rural" },
    "Putnam":      { w: 1.0,  share: 0.19, region: "West Central",  tier: "Rural" },
    "Randolph":    { w: 0.75, share: 0.22, region: "East Central",  tier: "Rural" },
    "Ripley":      { w: 0.85, share: 0.18, region: "Southeast",     tier: "Rural" },
    "Rush":        { w: 0.55, share: 0.20, region: "East Central",  tier: "Rural" },
    "Scott":       { w: 0.75, share: 0.25, region: "Southeast",     tier: "Rural" },
    "Shelby":      { w: 1.25, share: 0.18, region: "Central",       tier: "Mid-size" },
    "Spencer":     { w: 0.65, share: 0.17, region: "Southwest",     tier: "Rural" },
    "St. Joseph":  { w: 6.0,  share: 0.20, region: "North Central", tier: "Metro" },
    "Starke":      { w: 0.75, share: 0.24, region: "Northwest",     tier: "Rural" },
    "Steuben":     { w: 1.0,  share: 0.16, region: "Northeast",     tier: "Rural" },
    "Sullivan":    { w: 0.65, share: 0.23, region: "West Central",  tier: "Rural" },
    "Tippecanoe":  { w: 4.2,  share: 0.15, region: "West Central",  tier: "Metro" },
    "Vanderburgh": { w: 4.4,  share: 0.22, region: "Southwest",     tier: "Metro" },
    "Vermillion":  { w: 0.5,  share: 0.22, region: "West Central",  tier: "Rural" },
    "Vigo":        { w: 2.6,  share: 0.22, region: "West Central",  tier: "Mid-size" },
    "Wabash":      { w: 0.9,  share: 0.19, region: "North Central", tier: "Rural" },
    "Warrick":     { w: 1.6,  share: 0.13, region: "Southwest",     tier: "Mid-size" },
    "Washington":  { w: 0.8,  share: 0.23, region: "Southeast",     tier: "Rural" },
    "Wayne":       { w: 1.65, share: 0.22, region: "East Central",  tier: "Mid-size" },
    "Wells":       { w: 0.8,  share: 0.16, region: "Northeast",     tier: "Rural" },
    "White":       { w: 0.75, share: 0.18, region: "North Central", tier: "Rural" },
    "Whitley":     { w: 0.95, share: 0.15, region: "Northeast",     tier: "Rural" }
  };
  var COUNTIES = Object.keys(COUNTY_INFO).sort();
  var COUNTY_W = COUNTIES.map(function (c) { return COUNTY_INFO[c].w; });
  var REGIONS = ["Central", "Northwest", "North Central", "Northeast", "West Central", "East Central", "Southwest", "Southeast"];
  var TIERS = ["Metro", "Mid-size", "Rural"];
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
  // as "Missing required details" and relabelled after the draw.
  var TAG_W = {
    "Small claims":     [6, 2, 4, 5, 3, 1, 4, 1, 1, 0],
    "Protective order": [4, 2, 2, 7, 0.3, 1, 3, 3, 1, 0],
    "Family":           [4, 4, 2, 5, 3, 1.5, 2, 4, 2, 0],
    "Eviction":         [3, 3, 3, 4, 1, 2.5, 1, 1, 1, 0],
    "Name change":      [3, 2, 2, 3, 3, 0.3, 1, 3, 1, 0]
  };
  var IDX_SIG = TAGS.indexOf("Missing signature");
  var IDX_FORM = TAGS.indexOf("Wrong form");
  var IDX_COUNTY = TAGS.indexOf("Wrong county or court");
  var IDX_DETAILS = TAGS.indexOf("Missing required details");
  var IDX_FEE = TAGS.indexOf("Missing fee or fee waiver");
  var IDX_NOTARY = TAGS.indexOf("Not verified or notarized");
  var IDX_PAGES = TAGS.indexOf("Pages missing or unreadable");

  // Made-up changes for the before/after panel
  var EVENTS = [
    { id: "sc-form", name: "Revised small claims form (Marion, Jun 1)", date: "2026-06-01", county: "Marion", caseType: "Small claims", form: "Small claims notice of claim", tag: "Missing signature", factor: 0.35,
      desc: "Sample change: Marion County small claims court adds a clearer signature box and a one-page checklist to its notice of claim form on June 1, 2026." },
    { id: "po-guide", name: "Protective order guide (Lake, Jul 15)", date: "2026-07-15", county: "Lake", caseType: "Protective order", form: "Petition for order of protection", tag: "Missing repeated-conduct facts", factor: 0.45,
      desc: "Sample change: Lake County starts giving stalking and harassment filers a short guide on July 15, 2026, explaining that the petition must describe every incident, not only the latest one." },
    { id: "fam-kiosk", name: "Self-help kiosk (Allen, Aug 1)", date: "2026-08-01", county: "Allen", caseType: "Family", form: "", tag: "Wrong form", factor: 0.55,
      desc: "Sample change: Allen County puts a form-finder kiosk in the clerk's lobby for family cases on August 1, 2026." },
    { id: "state-fee", name: "E-filing fee-waiver prompt (Statewide, Jul 1)", date: "2026-07-01", county: "", caseType: "", form: "", tag: "Missing fee or fee waiver", factor: 0.62,
      desc: "Sample change: Indiana e-filing adds a fee-waiver reminder before checkout statewide on July 1, 2026." },
    { id: "vigo-evict", name: "Eviction answer checklist (Vigo, Aug 15)", date: "2026-08-15", county: "Vigo", caseType: "Eviction", form: "", tag: "Citation not found or wrong", factor: 0.40,
      desc: "Sample change: Vigo County adds a plain-language hearing answer checklist for eviction cases on August 15, 2026." }
  ];

  // ---------- Seeded sample data ----------
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var rnd = mulberry32(4535);
  function pickW(items, w, rng) { var s = 0, i; for (i = 0; i < w.length; i++) s += w[i]; var r = (rng || rnd)() * s; for (i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  var HOUR_MS = 3600000, RANGE_START = Date.UTC(2026, 0, 1, 5), RANGE_END = Date.UTC(2026, 9, 28, 4), DAYLIGHT_START = Date.UTC(2026, 2, 8, 7);
  function easternDate(utcMs) {
    var local = new Date(utcMs - (utcMs >= DAYLIGHT_START ? 4 : 5) * HOUR_MS);
    return local.getUTCFullYear() + "-" + pad(local.getUTCMonth() + 1) + "-" + pad(local.getUTCDate());
  }

  var records = [];
  var caseNames = Object.keys(CASES);
  var OUTCOME_BY_TIER = { "Metro": [3.6, 3.8, 2.6], "Mid-size": [4.0, 4.1, 1.9], "Rural": [4.5, 4.3, 1.2] };
  var poDetails = 0, preFlaggedBy = {}, convertedAccepted = {};
  for (var k = 0; k < 4500; k++) {
    var date = easternDate(RANGE_START + rnd() * (RANGE_END - RANGE_START));
    var county = pickW(COUNTIES, COUNTY_W);
    var tier = COUNTY_INFO[county].tier;
    var ct = pickW(caseNames, CASE_W);
    var form = CASES[ct][Math.floor(rnd() * CASES[ct].length)];
    var w = TAG_W[ct].slice();
    if (tier === "Rural") {
      w[IDX_COUNTY] *= 1.35;
      w[IDX_NOTARY] *= 1.35;
      w[IDX_PAGES] *= 1.25;
    }
    var nTags = rnd() < 0.55 ? 1 : (rnd() < 0.75 ? 2 : 3);
    var tags = [];
    var guard = 0;
    while (tags.length < nTags && guard++ < 20) {
      var drawW = w.slice();
      if (tags.indexOf(TAGS[IDX_SIG]) >= 0) drawW[IDX_NOTARY] *= 2.2;
      if (tags.indexOf(TAGS[IDX_FORM]) >= 0) drawW[IDX_DETAILS] *= 1.7;
      if (tags.indexOf(TAGS[IDX_FEE]) >= 0) drawW[IDX_DETAILS] *= 1.6;
      var t = pickW(TAGS, drawW);
      if (tags.indexOf(t) < 0) tags.push(t);
    }
    // Most protective order petitions sent back for missing details lack facts showing repeated conduct.
    var detIdx = tags.indexOf("Missing required details");
    if (ct === "Protective order" && detIdx >= 0 && poDetails++ % 5 < 3) tags[detIdx] = REPEATED;

    var key = county + "|" + ct;
    preFlaggedBy[key] = (preFlaggedBy[key] || 0) + 1;

    // Event effect: reduce the targeted problem after the event date; if no problems remain, the filing is accepted
    // so both the count and the share sent back reflect the improvement.
    EVENTS.forEach(function (ev) {
      if ((!ev.county || county === ev.county) && (!ev.caseType || ct === ev.caseType) && (!ev.form || form === ev.form) && date >= ev.date) {
        var pos = tags.indexOf(ev.tag);
        if (pos >= 0 && rnd() >= ev.factor) tags.splice(pos, 1);
      }
    });
    if (!tags.length) {
      convertedAccepted[key] = (convertedAccepted[key] || 0) + 1;
      records.push({ id: "s" + k, date: date, county: county, caseType: ct, form: form, tags: [], outcome: ACCEPTED, source: "sample" });
    } else {
      var outcome = pickW(OUTCOMES, OUTCOME_BY_TIER[tier]);
      records.push({ id: "s" + k, date: date, county: county, caseType: ct, form: form, tags: tags, outcome: outcome, source: "sample" });
    }
  }

  // Focused pilot cohorts so county-specific before/after panels (Lake, Allen, Vigo) also have enough filings
  // before and after each change to compare monthly counts and rejection rates reliably.
  [
    { ev: EVENTS[1], n: 44, keepRate: 0.32 },
    { ev: EVENTS[2], n: 40, keepRate: 0.38 },
    { ev: EVENTS[4], n: 36, keepRate: 0.32 }
  ].forEach(function (cohort, ci) {
    var ev = cohort.ev, forms = ev.form ? [ev.form] : CASES[ev.caseType], tier = COUNTY_INFO[ev.county].tier;
    for (var j = 0; j < cohort.n; j++) {
      var d = easternDate(RANGE_START + rnd() * (RANGE_END - RANGE_START));
      var fm = forms[Math.floor(rnd() * forms.length)];
      var key = ev.county + "|" + ev.caseType;
      preFlaggedBy[key] = (preFlaggedBy[key] || 0) + 1;
      if (d >= ev.date && rnd() >= cohort.keepRate) {
        convertedAccepted[key] = (convertedAccepted[key] || 0) + 1;
        records.push({ id: "sp" + ci + "-" + j, date: d, county: ev.county, caseType: ev.caseType, form: fm, tags: [], outcome: ACCEPTED, source: "sample" });
      } else {
        records.push({ id: "sp" + ci + "-" + j, date: d, county: ev.county, caseType: ev.caseType, form: fm, tags: [ev.tag], outcome: pickW(OUTCOMES, OUTCOME_BY_TIER[tier]), source: "sample" });
      }
    }
  });

  // Times sent and accepted filings come from a second random sequence. Sent-back filings come in more often
  // in the evening when the clerk's office is closed, and some counties send back a larger share than others.
  var rnd2 = mulberry32(1016);
  var HOUR_W_FLAGGED = [1, 0.6, 0.4, 0.3, 0.3, 0.5, 1, 2, 4, 5, 5, 5, 5, 5, 5, 5, 4, 4, 5, 6, 6, 5, 4, 2];
  var HOUR_W_ACCEPTED = [0.4, 0.2, 0.1, 0.1, 0.1, 0.3, 1, 3, 7, 9, 9, 8, 7, 8, 9, 8, 6, 4, 3, 3, 2.5, 2, 1.5, 0.8];
  var HOURS = []; for (var hh = 0; hh < 24; hh++) HOURS.push(hh);
  function sampleTime(w) { return pad(pickW(HOURS, w, rnd2)) + ":" + pad(Math.floor(rnd2() * 60)); }
  records.forEach(function (r) { r.time = sampleTime(r.outcome === ACCEPTED ? HOUR_W_ACCEPTED : HOUR_W_FLAGGED); });
  var SHARE_CT = { "Small claims": 0.9, "Protective order": 1.45, "Family": 1.1, "Eviction": 1, "Name change": 0.75 };
  var monthDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 28], dayTotal = monthDays.reduce(function (a, b) { return a + b; }, 0);
  Object.keys(preFlaggedBy).sort().forEach(function (key) {
    var p = key.split("|"), share = Math.min(0.6, COUNTY_INFO[p[0]].share * SHARE_CT[p[1]]);
    var accepted = Math.max(0, Math.round(preFlaggedBy[key] * (1 - share) / share) - (convertedAccepted[key] || 0));
    for (var a = 0; a < accepted; a++) {
      var dayN = Math.floor(rnd2() * dayTotal), mo = 0;
      while (dayN >= monthDays[mo]) { dayN -= monthDays[mo]; mo++; }
      var forms = CASES[p[1]];
      records.push({ id: "sa-" + key + "-" + a, date: "2026-" + pad(mo + 1) + "-" + pad(dayN + 1), time: sampleTime(HOUR_W_ACCEPTED), county: p[0], caseType: p[1], form: forms[Math.floor(rnd2() * forms.length)], tags: [], outcome: ACCEPTED, source: "sample" });
    }
  });

  // Restore any desk entries saved in this browser so refreshing does not lose work.
  var CLERK_STORE_KEY = "cfa-clerk-entries";
  var savedClerkEntries = [];
  try {
    var rawClerk = JSON.parse(localStorage.getItem(CLERK_STORE_KEY) || "[]");
    if (Array.isArray(rawClerk)) {
      savedClerkEntries = rawClerk.filter(function (r) {
        return r && typeof r.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && typeof r.county === "string"
          && CASES.hasOwnProperty(r.caseType) && Array.isArray(r.tags) && r.tags.length > 0 && OUTCOMES.indexOf(r.outcome) >= 0;
      }).map(function (r) {
        return {
          id: r.id, date: r.date, county: r.county, caseType: r.caseType, form: r.form || CASES[r.caseType][0],
          tags: r.tags.filter(function (t) { return TAGS.indexOf(t) >= 0; }),
          outcome: r.outcome, note: typeof r.note === "string" ? r.note : "",
          ai: Array.isArray(r.ai) ? r.ai : [], source: "clerk", known: false
        };
      }).filter(function (r) { return r.tags.length > 0; });
      savedClerkEntries.forEach(function (r) { records.push(r); });
    }
  } catch (x) { savedClerkEntries = []; }

  // The dashboard shows either the made-up sample or only the rows someone imported.
  var sampleRecords = records, myRecords = null, myLabel = "", dataMode = "sample";
