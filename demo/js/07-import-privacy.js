  // ---------- Import: privacy scrub ----------
  // Columns that hold people or contact details. They are not kept; their values are also taken out of the reasons.
  var PERSONAL_COL = /name|party|petitioner|respondent|plaintiff|defendant|filer|attorney|lawyer|address|street|phone|email|dob|birth|ssn|social/;
  var NOT_PERSONAL_COL = /^(formname|casetypename|countyname|courtname|courtlocationname|documentname|filingname)$|(type|role|status|code|kind|count)$/;
  // Capitalised words that are not taken as a name after a role or title: words the keyword rules and forms use.
  var NOT_A_NAME = {};
  ("Signature Signed Unsigned Sign Address Addresses Service Missing Required Needed Needs Provided Not No Fee Fees Waiver Payment Paid " +
    "Page Pages Scan Form Forms Version Notarized Notary Verified Verification Sworn Incident Incidents Date Dates Detail Details Description " +
    "Repeated Conduct Pattern Stalking Harassment Support Worksheet Custody Child Children Minor Dissolution Marriage Divorce Order Orders " +
    "Protective Protection Petition Petitioner Respondent Extend Extension Modify Claim Counterclaim Hearing Request Duplicate Filing Filed " +
    "Submission Document Documents Exhibit Attachment Lives Is Was Has Did Does Used Wrong Old Outdated Cited Case Unknown Please Call").split(" ")
    .forEach(function (w) { NOT_A_NAME[w.toLowerCase()] = true; });
  function notAName(w) { return !!NOT_A_NAME[String(w).replace(/['’]s$/i, "").replace(/\.$/, "").toLowerCase()]; }
  var SCRUB = [
    /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,                                                        // email
    /\b\d{2}[A-Z]\d{2}-\d{4}-[A-Z]{2}-\d{1,6}\b/gi,                                           // Indiana case number
    /\b\d{3}-\d{2}-\d{4}\b/g,                                                                // social security number
    /(?:\+?1[\s.-]?)?(?:\(\d{3}\)\s?|\b\d{3}[\s.-])\d{3}[\s.-]\d{4}\b/g,                         // phone
    /\b(?:dob|d\.o\.b\.?|born|date of birth)\s*:?\s*(?:\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}-\d{2}-\d{2})/gi,   // date of birth
    /\b\d{1,6}\s+(?:[NSEW]\.?\s+)?(?:[A-Z][a-z]+\s+){1,3}(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ln|Lane|Blvd|Way|Pl|Place)\b\.?/g   // street address
  ];
  // "respondent Dana Whitfield", "Tenant: J. Smith", "Ms. Okafor": the role or title stays and up to three name words
  // after it go. After a role, a word the rules or forms use ends the name ("Respondent Address missing" is left alone).
  var ROLE_WORDS = ["petitioner", "respondent", "plaintiff", "defendant", "filer", "tenant", "landlord", "attorney", "child", "minor"]
    .map(function (w) { return w.replace(/[a-z]/g, function (c) { return "[" + c.toUpperCase() + c + "]"; }); }).join("|");
  var NAME_WORD = "(?:[A-Z]\\.|[A-Z][A-Za-z'’-]+)";
  var NAME_AFTER = new RegExp("\\b(?:((?:" + ROLE_WORDS + ")(?:'s)?(?:\\s*:\\s*|\\s+))|((?:Mr|Mrs|Ms|Miss|Mx|Dr|Atty)\\.?\\s+))(" + NAME_WORD + "(?:\\s+" + NAME_WORD + "){0,2})", "g");
  function hashText(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + "." + t.length; }
  function escRe(t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  // Returns the text with personal details replaced by [removed], and how many were replaced. known holds the
  // row's values from personal columns. Used only on import; notes typed on the Tag tab use scrub() above.
  function scrubImport(text, known) {
    var n = 0;
    if (!text) return { text: text, n: 0 };
    SCRUB.forEach(function (re) { text = text.replace(re, function () { n++; return "[removed]"; }); });
    text = text.replace(NAME_AFTER, function (all, role, title, names) {
      var parts = names.split(/(\s+)/), cut = 0;  // words at even places, spaces at odd
      while (cut < parts.length && ((title && cut === 0) || !notAName(parts[cut]))) cut += 2;
      if (!cut) return all;
      n++;
      return (role || title) + "[removed]" + parts.slice(cut - 1).join("");
    });
    known.forEach(function (v) {
      // The whole value in any case, then each capitalised word of it (a surname alone) unless rules or forms use it.
      text = text.replace(new RegExp("(^|[^A-Za-z])" + escRe(v) + "(?![A-Za-z])", "gi"), function (m, pre) { n++; return pre + "[removed]"; });
      v.split(/[\s,]+/).filter(function (w) { return /^[A-Z][A-Za-z'’-]{2,}$/.test(w); }).forEach(function (w) {
        [w, w.toUpperCase()].forEach(function (form) {
          text = text.replace(new RegExp("(^|[^A-Za-z])" + escRe(form) + "(?![A-Za-z])", "g"), function (m, pre) { n++; return pre + "[removed]"; });
        });
      });
    });
    return { text: text.replace(/\[removed\](?:[\s,]+\[removed\])+/g, "[removed]"), n: n };
  }
  // Odyssey-style case types ("PO - Protective Order", "SC") to the tracker's case types. Others are kept as written.
  function matchCase(v) {
    v = (v || "").trim(); if (!v) return "";
    var lc = v.toLowerCase();
    for (var i = 0; i < caseNames.length; i++) if (caseNames[i].toLowerCase() === lc) return caseNames[i];
    if (/^po\b|protective order|order of protection/.test(lc)) return "Protective order";
    if (/name change|change of name/.test(lc)) return "Name change";
    if (/^sc\b|small claim/.test(lc)) return "Small claims";
    if (/^ev\b|evict/.test(lc)) return "Eviction";
    if (/^(dc|dn|dr)\b|domestic relations|dissolution|family|child support|custody/.test(lc)) return "Family";
    return v;
  }

