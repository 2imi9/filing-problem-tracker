  // ---------- Keyword rules and the note scrub ----------
  var SAMPLE_CSV = [
    "date,county,case_type,form,reason",
    "2026-09-02,Hamilton,Small claims,Small claims notice of claim,no signature on page 2",
    "2026-09-03,Hamilton,Small claims,Small claims notice of claim,Filed in wrong county - defendant lives in Marion",
    "2026-09-05,Monroe,Family,\"Petition for dissolution, with children\",not notarized; fee waiver form missing",
    "2026-09-08,Tippecanoe,Eviction,Tenant answer or request for hearing,cites a case that does not exist (possible AI)",
    "2026-09-10,Vanderburgh,Protective order,Petition for order of protection,needs dates and description of incidents",
    "2026-09-11,St. Joseph,Family,Petition to modify child support,used old version of form",
    "2026-09-12,Monroe,Small claims,Small claims counterclaim,no address for defendant; unsigned",
    "2026-09-15,Hamilton,Name change,Petition for change of name,called filer - will bring in tomorrow",
    "2026-09-16,Vanderburgh,Small claims,Small claims notice of claim,filing fee not paid",
    "2026-09-17,Monroe,Small claims,Small claims notice of claim,did not bring the money to file",
    "2026-09-18,St. Joseph,Eviction,Tenant answer or request for hearing,page 3 missing / scan unreadable",
    "2026-09-21,Lake,Protective order,Petition for order of protection,describes only one incident; stalking needs repeated conduct",
    "2026-09-22,Allen,Protective order,Petition for order of protection,petition tells about being followed home last week and nothing else"
  ].join("\n");
  $("csvText").value = SAMPLE_CSV;

  // Keyword rules: clerk free text to categories. Each rule also says why, in the clerk's own words.
  var ONE_INCIDENT = /\b(only|just)\s+(one|1|a single)\s+(incident|event|time|occasion|instance)\b|\bsingle (incident|event|occasion)\b|\bone[- ]time\b|\bonce\b|\bisolated\b/i;
  var RULES = [
    [/\b(sign|signed|signature|unsigned)\b/i, "Missing signature"],
    [/\b(wrong|old|outdated)\s+(version|form)|\bused .*form|incorrect form/i, "Wrong form"],
    [/wrong (county|court)|lives in|\bvenue\b|jurisdiction/i, "Wrong county or court"],
    [new RegExp(ONE_INCIDENT.source + "|\\brepeated\\b|\\bcourse of conduct\\b|\\bpattern\\b|more than (once|one)", "i"), REPEATED],
    [/\b(needs?|missing|lacks?)\b.*\b(date|dates|detail|details|description|incident|amount|facts)\b/i, "Missing required details"],
    [/\bfee\b|waiver|\bpaid\b|payment/i, "Missing fee or fee waiver"],
    [/\bcit(e|es|ed|ation)\b|case that does not exist|statute|fake/i, "Citation not found or wrong"],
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
  function classify(reason) { return classifyWhy(reason).map(function (o) { return o.tag; }); }

  // Takes out what looks like a name, case number, phone or email before a note is saved or sent anywhere.
  var KEEP_WORDS = ("I Indiana County Court Clerk Judge Petitioner Respondent Filer Plaintiff Defendant Odyssey AI OpenJev The This It Missing Wrong Citation Not Pages Protective Order Petition Small Claims Notice Form Eviction Family Name Change Tenant Answer " + COUNTIES.join(" ") + " St Joseph " +
    MONTHS.join(" ") + " January February March April June July August September October November December Monday Tuesday Wednesday Thursday Friday Saturday Sunday").split(/\s+/);
  function scrub(text) {
    var gone = { name: 0, "case number": 0, "contact detail": 0 };
    function cut(kind, label) { return function () { gone[kind]++; return "[" + label + "]"; }; }
    var t = String(text)
      .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, cut("contact detail", "email"))
      .replace(/(\+?1[-. ]?)?\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/g, cut("contact detail", "phone"))
      .replace(/\b(case|cause)\s*(no\.?|number|#)\s*:?\s*\S*\d\S*/gi, cut("case number", "case number"))
      .replace(/\b(?=[\w-]*\d)(?=[\w-]*[A-Za-z])\w+(-\w+)+\b/g, cut("case number", "case number"))
      .replace(/#?\b\d{5,}\b/g, cut("case number", "number"))
      .replace(/\b(Mr|Mrs|Ms|Miss|Mx|Dr)\.?\s+[A-Z][\w'-]*(\s+[A-Z][\w'-]*)?/g, cut("name", "name"))
      .replace(/\b([A-Z][a-z'-]+)\s+([A-Z][a-z'-]+)\b/g, function (both, a, b) {
        if (KEEP_WORDS.indexOf(a) >= 0 || KEEP_WORDS.indexOf(b) >= 0) return both;
        gone.name++; return "[name]";
      })
      .replace(/\b[A-Z][a-z'-]+\b/g, function (word, at, all) {
        // A capital at the start of a sentence is not a name; one in the middle of a sentence may be.
        if (/(^|[.!?;:]|\s-)\s*$/.test(all.slice(0, at)) || KEEP_WORDS.indexOf(word) >= 0) return word;
        gone.name++; return "[name]";
      });
    var said = Object.keys(gone).filter(function (k) { return gone[k]; }).map(function (k) { return gone[k] + " " + k + (gone[k] > 1 ? "s" : ""); });
    return { text: t, removed: said.join(", ") };
  }

