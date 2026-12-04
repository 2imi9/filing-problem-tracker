  // ---------- Keyword rules and the note scrub ----------
  // Keyword rules: clerk free text to categories. Each rule also says why, in the clerk's own words.
  var ONE_INCIDENT = /\b(only|just)\s+(one|1|a single)\s+(incident|event|time|occasion|instance)\b|\bsingle (incident|event|occasion)\b|\bone[- ]time\b|\bonce\b|\bisolated\b/i;
  var RULES = [
    [/\b(sign|signed|signature|unsigned)\b/i, "Missing signature"],
    [/\b(wrong|old|outdated)\s+(version|form)|\bused .*form|incorrect form/i, "Wrong form"],
    [/wrong (county|court)|lives in|\bvenue\b|jurisdiction/i, "Wrong county or court"],
    [new RegExp(ONE_INCIDENT.source + "|\\brepeated\\b|\\bcourse of conduct\\b|\\bpattern\\b|more than (once|one)", "i"), REPEATED],
    [/\b(needs?|missing|lacks?)\b.*\b(date|dates|detail|details|description|incident|amount|facts)\b/i, "Missing required details"],
    [/\bfee\b|waiver|\bpaid\b|payment/i, "Missing fee or fee waiver"],
    [/\bcit(e|es|ed|ing|ation)\b|case that does not exist|statute|fake/i, "Citation not found or wrong"],
    [/\baddress\b|service/i, "Missing addresses for service"],
    [/notar|verif|sworn|affirm/i, "Not verified or notarized"],
    [/\bpages?\b.*\b(missing|blank)\b|\b(missing|blank)\b.*\bpages?\b|scan|unreadable|illegible/i, "Pages missing or unreadable"]
  ];
  // The part of the note a rule matched: its clause if short, else the matched words.
  function quoteFor(text, m) {
    var start = m.index, end = m.index + m[0].length, cut = /[;,.\/]|\s-\s/g, x, from = 0, to = text.length;
    while ((x = cut.exec(text))) { if (x.index < start) from = x.index + x[0].length; else if (x.index >= end) { to = x.index; break; } }
    var clause = text.slice(from, to).trim();
    return clause.length <= 48 ? clause : m[0].trim();
  }
  // Problems the rules find, each with a reason, e.g. { tag: "Missing signature", why: 'the note says "unsigned"' }.
  function classifyWhy(text) {
    var out = [];
    RULES.forEach(function (r) {
      var m = r[0].exec(text);
      if (!m || out.some(function (o) { return o.tag === r[1]; })) return;
      out.push({ tag: r[1], why: r[1] === REPEATED && ONE_INCIDENT.test(text) ? "the note mentions only one incident" : "the note says “" + quoteFor(text, m) + "”" });
    });
    return out;
  }

  // Takes out what looks like a name, case number, phone or email before a note is saved or sent anywhere.
  // Keep only non-surname Indiana places here; surname counties (Johnson, Brown, Clark, White, Scott, etc.)
  // are protected below only when paired with County, Court, Superior, Circuit, Probate or Township.
  var NON_SURNAME_PLACES = "Tippecanoe Vanderburgh Kosciusko Bartholomew Elkhart LaPorte LaGrange DeKalb Steuben Vermillion Warrick Delaware Marion Monroe Hamilton Lake";
  var KEEP_WORDS = ("I Indiana County Court Clerk Judge Petitioner Respondent Filer Plaintiff Defendant Odyssey AI OpenJev Kev The This It Missing Wrong Citation Not Pages Protective Order Petition Small Claims Notice Form Eviction Family Name Change Tenant Answer Superior Circuit Probate Township " +
    NON_SURNAME_PLACES + " " + MONTHS.join(" ") + " January February March April June July August September October November December Monday Tuesday Wednesday Thursday Friday Saturday Sunday").split(/\s+/);
  var COUNTY_PLACE_RE = null;
  function countyPlacePattern() {
    if (COUNTY_PLACE_RE) return COUNTY_PLACE_RE;
    var names = typeof IN_COUNTIES !== "undefined" ? IN_COUNTIES.map(function (c) { return c[0]; }) : COUNTIES.slice();
    var alts = [];
    names.forEach(function (name) {
      var esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      alts.push(esc);
      if (name === "St. Joseph") alts.push("St\\.?\\s+Joseph", "Saint\\s+Joseph");
      else if (name === "LaPorte") alts.push("La\\s+Porte");
      else if (name === "LaGrange") alts.push("La\\s+Grange");
      else if (name === "DeKalb") alts.push("De\\s+Kalb");
    });
    alts.sort(function (a, b) { return b.length - a.length; });
    COUNTY_PLACE_RE = new RegExp("\\b(?:" + alts.join("|") + ")\\s+(?:County|Court|Superior|Circuit|Probate|Township)\\b", "g");
    return COUNTY_PLACE_RE;
  }
  function scrub(text) {
    var gone = { name: 0, "case number": 0, "contact detail": 0 };
    function cut(kind, label) { return function () { gone[kind]++; return "[" + label + "]"; }; }
    var t = String(text).replace(/\u0001/g, "")
      .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, cut("contact detail", "email"))
      .replace(/(\+?1[-. ]?)?\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/g, cut("contact detail", "phone"))
      .replace(/\b(case|cause)\s*(no\.?|number|#)\s*:?\s*\S*\d\S*/gi, cut("case number", "case number"))
      .replace(/\b(?=[\w-]*\d)(?=[\w-]*[A-Za-z])\w+(-\w+)+\b/g, cut("case number", "case number"))
      .replace(/#?\b\d{5,}\b/g, cut("case number", "number"))
      .replace(/\b(Mr|Mrs|Ms|Miss|Mx|Dr)\.?\s+[A-Z][\w'-]*(\s+[A-Z][\w'-]*)?/g, cut("name", "name"));
    // Protect Indiana county names paired with court/county nouns so "lives in Johnson County" stays intact
    // while "called John Johnson" or "spoke with White" is still redacted.
    var savedPlaces = [];
    t = t.replace(countyPlacePattern(), function (match) {
      var tok = "\u0001CP" + savedPlaces.length + "\u0001";
      savedPlaces.push(match);
      return tok;
    });
    t = t
      .replace(/\b([A-Z][a-z'-]+)\s+([A-Z][a-z'-]+)\b/g, function (both, a, b) {
        if (KEEP_WORDS.indexOf(a) >= 0 || KEEP_WORDS.indexOf(b) >= 0) return both;
        gone.name++; return "[name]";
      })
      .replace(/\b[A-Z][a-z'-]+\b/g, function (word, at, all) {
        // A capital at the start of a sentence is not a name; one in the middle of a sentence may be.
        if (/(^|[.!?;:]|\s-)\s*$/.test(all.slice(0, at)) || KEEP_WORDS.indexOf(word) >= 0) return word;
        gone.name++; return "[name]";
      })
      .replace(/\u0001CP(\d+)\u0001/g, function (_, idx) { return savedPlaces[+idx] || ""; });
    var said = Object.keys(gone).filter(function (k) { return gone[k]; }).map(function (k) { return gone[k] + " " + k + (gone[k] > 1 ? "s" : ""); });
    return { text: t, removed: said.join(", ") };
  }
