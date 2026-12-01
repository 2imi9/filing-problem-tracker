  // ---------- Import: read the CSV, match columns, counties, case types, dates and status ----------
  // The made-up rows the Import tab starts with.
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

  function parseCSV(text) {
    var rows = [], row = [], cur = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"' && cur === "") q = true;
      else if (c === ",") { row.push(cur); cur = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
      else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return x.trim(); }); });
  }
  var pending = [], pendingAccepted = [], pendingSkipped = 0, pendingUndecided = 0, pendingName = "";
  // What was last added: the text plus the column matching, so a corrected matching can be added again.
  var addedText = null, addedHow = "", sorting = false;
  // The labels are part of the key, so the rows count as added only while their problems match what was added.
  function importKey() { return $("csvText").value + "\u0000" + colHead + "\u0000" + JSON.stringify(colMap || {}) + "\u0000" + JSON.stringify(pending.map(function (p) { return p.tags; })); }
  var sortRun = 0, PREVIEW_MAX = 200;
  // Problems a clerk picked by hand, by the row's date and reason (the nth row with the same pair is told apart by n),
  // so sorting again, matching a column again or removing another line keeps them. lastFixed survives a failed sort.
  var handFix = {}, lastFixed = {}, editing = null;
  function fixKey(p) { return p.src; }

  // ----- Column matching -----
  // The fields the tracker reads, with header names it recognises. Matching ignores case, spaces and punctuation.
  var FIELDS = [
    // Names are in order of preference: a "Rejection Reason" column wins over a "Comments" column wherever they sit.
    { k: "date", label: "Date sent", need: true, names: ["submitteddate", "datesubmitted", "submissiondate", "submitteddatetime", "datetimesubmitted", "submissiondatetime", "filestampdate", "filestamp", "filestamped", "fileddate", "datefiled", "filingdate", "filingdatetime", "submittedat", "receiveddate", "envelopedate", "date", "submitted", "timestamp", "datetime"], part: /date|submitted|submission|filed|timestamp|received/ },
    { k: "time", label: "Time sent", names: ["submittedtime", "timesubmitted", "submissiontime", "filedtime", "timefiled", "time"], part: /time(?!stamp)/ },
    { k: "county", label: "County or court", names: ["county", "countyname", "courtlocation", "courtlocationname", "location", "courtname", "court", "venue"], part: /county|location|court/ },
    { k: "caseType", label: "Case type", names: ["casetype", "casecategory", "casetypename", "category"], part: /casetype|category/ },
    { k: "form", label: "Form", names: ["form", "formname", "filingcode", "filingtype", "documenttype", "document"], part: /form|filingcode|filingtype|documenttype/ },
    { k: "reason", label: "Reason sent back", need: true, names: ["rejectionreason", "rejectreason", "returnreason", "statusreason", "reason", "reviewercomment", "reviewercomments", "clerknote", "clerkcomment", "comment", "comments", "note", "notes"], part: /reason|comment|note/ },
    { k: "status", label: "Status", names: ["filingstatus", "envelopestatus", "reviewstatus", "status", "outcome", "result", "disposition"], part: /status|outcome|result/ }
  ];
  // Never guessed: columns that hold numbers, titles or people. They can still be picked by hand.
  var NOT_GUESSED = /number|num$|no$|id$|caption|title|description|party|filer|attorney|lawyer|judge|email|phone|address/;
  var colMap = null, colHead = "";
  function normHead(h) { return String(h).toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function guessColumns(head) {
    var n = head.map(normHead), used = {}, map = {};
    function find(test) { for (var j = 0; j < n.length; j++) if (!used[j] && n[j] && test(n[j])) return j; return -1; }
    FIELDS.forEach(function (f) {
      for (var a = 0; a < f.names.length && map[f.k] == null; a++) {
        var i = find(function (h) { return h === f.names[a]; });
        if (i >= 0) { map[f.k] = i; used[i] = true; }
      }
    });
    // A column holding both date and time, such as "Date/Time Submitted", is the date: the time is read from it too.
    if (map.date == null) { var dt = find(function (h) { return /date/.test(h) && /time/.test(h) && !NOT_GUESSED.test(h); }); if (dt >= 0) { map.date = dt; used[dt] = true; } }
    // Then looser matches, most specific first, so "Submitted Time" goes to time and not to date.
    ["reason", "status", "time", "caseType", "form", "county", "date"].forEach(function (k) {
      if (map[k] != null) return;
      var f = FIELDS.filter(function (x) { return x.k === k; })[0];
      var i = find(function (h) { return f.part.test(h) && !NOT_GUESSED.test(h) && !(k === "time" && /date/.test(h)); });
      if (i >= 0) { map[k] = i; used[i] = true; }
    });
    return map;
  }
  var colMapSig = "";
  function renderColMap(head, sig) {
    var box = $("colMap");
    if (sig === colMapSig && !$("colMapBox").hidden) {  // same header: only sync the values, so focus stays put
      box.querySelectorAll("select").forEach(function (sel) { var k = sel.getAttribute("data-k"); sel.value = colMap[k] != null ? String(colMap[k]) : ""; });
      colMapSummary();
      return;
    }
    colMapSig = sig; box.innerHTML = ""; $("colMapBox").open = false;
    FIELDS.forEach(function (f) {
      var lab = el("label", { "class": "f" }, f.label + (f.need ? "" : " (optional)"));
      var sel = el("select", { "data-k": f.k });
      sel.appendChild(el("option", { value: "" }, f.need ? "Select..." : "Not in this file"));
      head.forEach(function (h, i) { sel.appendChild(el("option", { value: String(i) }, String(h).trim() || "Column " + (i + 1))); });
      sel.value = colMap[f.k] != null ? String(colMap[f.k]) : "";
      sel.addEventListener("change", function () { if (sel.value === "") delete colMap[f.k]; else colMap[f.k] = +sel.value; sortCSV(true); });
      lab.appendChild(sel); box.appendChild(lab);
    });
    $("colMapBox").hidden = false;
    colMapSummary();
  }
  // Folded to one line: which columns are read. It opens by itself when a needed column is missing.
  function colMapSummary() {
    var got = FIELDS.filter(function (f) { return colMap[f.k] != null; }).map(function (f) { return f.label.toLowerCase(); });
    var sum = $("colMapSum"); sum.textContent = got.length ? "Columns read: " + got.join(", ") + "." : "No columns matched yet.";
    sum.appendChild(document.createTextNode(" "));
    sum.appendChild(el("b", null, "Change"));
    if (FIELDS.some(function (f) { return f.need && colMap[f.k] == null; })) $("colMapBox").open = true;
  }
  // "Lake Superior Court 2", "St Joseph", "La Porte County", "Superior Court of Allen County" and
  // "Saint Joseph Probate Court" all find their county. Whole words only, so "Lakeville Town Court" is not Lake,
  // and a name followed by township, city or town is a place inside some county, not the county itself.
  function countyWords(v) {
    return " " + String(v).toLowerCase().replace(/\bsaint\b/g, "st").replace(/[^a-z]+/g, " ").replace(/\bla (porte|grange)\b/g, "la$1").replace(/\bde kalb\b/g, "dekalb").trim() + " ";
  }
  var COUNTY_WORDS = null;
  var MARION_TOWNSHIP_COURT = / (center|decatur|franklin|lawrence|perry|pike|warren|washington|wayne) (township|twp) .*small claims /;
  function matchCounty(v) {
    v = (v || "").trim(); if (!v) return "";
    if (!COUNTY_WORDS) COUNTY_WORDS = IN_COUNTIES.map(function (c) { return [c[0], countyWords(c[0])]; }).sort(function (a, b) { return b[1].length - a[1].length; });
    var w = countyWords(v), i;
    for (i = 0; i < COUNTY_WORDS.length; i++) if (w.indexOf(COUNTY_WORDS[i][1] + "county ") >= 0) return COUNTY_WORDS[i][0];
    if (MARION_TOWNSHIP_COURT.test(w)) return "Marion";  // Marion County's township small claims courts
    for (i = 0; i < COUNTY_WORDS.length; i++) {
      var cw = COUNTY_WORDS[i][1];
      if (w.indexOf(cw) === 0 && !/^(township|twp|city|town) /.test(w.slice(cw.length))) return COUNTY_WORDS[i][0];
    }
    // Not a county: keep the text so it still shows in the tables, unless it holds digits (it may be a case number).
    return /\d/.test(v) ? "Not a county name" : v.replace(/\s+county$/i, "");
  }
  function isCounty(name) { return IN_COUNTIES.some(function (c) { return c[0] === name; }); }
  // Dates like 2026-09-14, 2026-09-14T16:45:00, 9/14/2026 or 09/14/26 4:45 PM.
  function parseTime(v) {
    v = (v || "").trim();
    if (/^\d{1,4}[-\/]\d{1,2}[-\/]\d{1,4}/.test(v)) { var w = parseWhen(v); return w ? w.time : null; }  // a date and time in one cell
    var m = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(?:([ap])\.?\s*m?\.?)?/i.exec(v); if (!m) return null;
    var h = +m[1], mi = +m[2];
    if (m[3]) { if (h < 1 || h > 12) return null; var pm = m[3].toLowerCase() === "p"; h = h === 12 ? (pm ? 12 : 0) : (pm ? h + 12 : h); }
    return h > 23 || mi > 59 ? null : pad(h) + ":" + pad(mi);
  }
  // Times with a zone ("Z" or "-05:00") are turned into Indiana time (Indianapolis; a few western counties use Central time).
  var IN_TIME = null;
  try { IN_TIME = new Intl.DateTimeFormat("en-US", { timeZone: "America/Indiana/Indianapolis", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }); } catch (x) { IN_TIME = null; }
  function parseWhen(v) {
    v = (v || "").trim();
    var m, y, mo, d, rest = "";
    if (IN_TIME && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/i.test(v)) {
      var at = new Date(v);
      if (!isNaN(at.getTime())) {
        var part = {}; IN_TIME.formatToParts(at).forEach(function (x) { part[x.type] = x.value; });
        var hh = +part.hour % 24;
        return { date: part.year + "-" + pad(+part.month) + "-" + pad(+part.day), time: pad(hh) + ":" + pad(+part.minute) };
      }
    }
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(.*))?$/.exec(v))) { y = +m[1]; mo = +m[2]; d = +m[3]; rest = m[4] || ""; }
    else if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?:,?\s+(.*))?$/.exec(v))) { mo = +m[1]; d = +m[2]; y = +m[3]; if (y < 100) y += 2000; rest = m[4] || ""; }
    else return null;
    var dt = new Date(y, mo - 1, d);
    if (y < 2000 || y > 2100 || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    // "2026-09-14 00:00:00" or "9/14/2026 12:00 AM" is how many exports write a date with no time: treat it as no time.
    var noTime = /^(0?0:00(:00(\.0+)?)?|12:00(:00)?\s*a\.?m\.?)$/i.test(rest.trim());
    return { date: y + "-" + pad(mo) + "-" + pad(d), time: noTime ? null : parseTime(rest) };
  }
  // Status to outcome. Null means not decided yet (pending, cancelled, unknown): such rows are left out.
  function toOutcome(v, reason) {
    var s = (v || "").toLowerCase().trim();
    if (/\b(not|un|dis|non)[\s-]*(accept|approv)/.test(s) || /reject|denied|declin|refus/.test(s)) return "Rejected";
    if (/counter/.test(s)) return "Fixed at counter";
    if (/return|correct|deficien|resubmi|amend|fix/.test(s)) return "Returned to fix";
    if (/accept|approv|docketed|^filed$|^complete/.test(s)) return ACCEPTED;
    if (/pending|review|submitted|queue|process|cancel|withdr|draft|fail|error/.test(s)) return null;
    return reason ? "Rejected" : null;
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

