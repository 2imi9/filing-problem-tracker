  // ---------- Made-up Odyssey-style export & planned Odyssey connector ----------
  // A made-up export shaped like a filing review report a clerk could pull from Odyssey: case type, county,
  // file-stamp date and time, entered date, status, a free-text return reason, plus a party name and case number
  // that the privacy scrub keeps out. Every name, number and row is made up (case numbers use court code 00X00,
  // phone numbers 555-01xx); the column names are a guess at Odyssey's.
  function generateOdysseyCsv(opts) {
    opts = opts || {};
    var rg = mulberry32(opts.seed || 2027);
    function pick(a) { return a[Math.floor(rg() * a.length)]; }
    var scope = opts.scope || "";
    var poolNames = scope && COUNTY_INFO[scope] ? [scope]
      : scope === "metro" ? COUNTIES.filter(function (c) { return COUNTY_INFO[c].tier === "Metro"; })
      : COUNTIES;
    var PLACES = poolNames.map(function (c) { return [c, COUNTY_INFO[c].w, COUNTY_INFO[c].share]; });
    var placeWeights = PLACES.map(function (x) { return x[1]; });
    var KINDS = [
      ["PO - Protective Order", "PO", ["Petition for Order of Protection", "Petition to Extend Order of Protection"], 6, 1.5],
      ["SC - Small Claims", "SC", ["Notice of Claim", "Counterclaim"], 3, 0.9],
      ["DC - Domestic Relations with Children", "DC", ["Petition for Dissolution of Marriage", "Petition to Modify Child Support"], 2, 1.1],
      ["EV - Eviction", "EV", ["Answer and Request for Hearing"], 1.5, 1],
      ["MI - Miscellaneous (Name Change)", "MI", ["Petition for Change of Name"], 0.7, 0.75]
    ];
    var FIRST = ["Jordan", "Avery", "Taylor", "Riley", "Casey", "Morgan", "Jamie", "Quinn", "Reese", "Skyler", "Dana", "Rowan", "Emerson", "Kendall", "Parker", "Hayden"];
    var LAST = ["Whitfield", "Okafor", "Brennan", "Delgado", "Nakamura", "Lindqvist", "Ashby", "Ferreira", "Kowalski", "Pruitt", "Castellanos", "Haugen", "Mbeki", "Voss", "Thornbury", "Ellison"];
    function person() { return pick(FIRST) + " " + pick(LAST); }
    function phone() { return "317-555-01" + pad(Math.floor(rg() * 100)); }
    var WHY = ["Document not signed", "Signature missing on page 2", "Wrong form used, please use the current state form", "Filed in the wrong court location", "Wrong county, respondent lives in another county",
      "Missing required information on page 1", "Filing fee not paid", "Fee waiver form missing", "Cited case number does not exist", "No address for the respondent", "Address for service missing",
      "Not notarized", "Missing verification statement", "Page 3 missing", "Scan unreadable", "Duplicate submission", "Please call the clerk's office"];
    var WHY_PO = ["Only one incident described; stalking requires repeated acts", "Petition describes a single incident only", "Needs dates and a description of each incident", "Unsigned petition", "No address for the respondent"];
    // Clerks sometimes write names, phone numbers or case numbers into the reason. The scrub takes these out.
    var WHY_PERSONAL = [
      function (p) { return "Signature missing. Left voicemail for " + p + " at " + phone(); },
      function () { return "No address for respondent " + person(); },
      function (p, k) { return "Duplicate of 00X00-2609-" + k + "-00" + (1000 + Math.floor(rg() * 9000)) + ", filed earlier by " + p; }
    ];
    var WHY_PERSONAL_PO = WHY_PERSONAL.concat([
      function (p) { return p + " described only one incident; stalking requires repeated acts"; },
      function (p) { return "Needs dates for each incident. Emailed " + p.split(" ")[0].toLowerCase() + "@example.com"; }
    ]);
    var STATUS_BACK = ["Returned", "Returned", "Returned", "Rejected"];
    var lines = ["Case Number,Case Type,County,Document,File Stamp Date,Entered Date,Review Status,Return Reason,Party Name"];
    var endD = Date.UTC(2026, 9, 30, 12), windowDays = opts.windowDays || 365;
    var startD = endD - windowDays * 86400000, span = endD - startD;
    var rowCount = opts.rows || (windowDays <= 30 ? 350 : windowDays <= 90 ? 750 : 1400);
    function us(d) { return (d.getUTCMonth() + 1) + "/" + d.getUTCDate() + "/" + d.getUTCFullYear(); }
    function courtLabel(countyName) {
      if (!opts.courtNames || rg() < 0.5) return countyName;
      var suffix = rg() < 0.5 ? " Superior Court" : " County Circuit Court";
      return countyName + suffix;
    }
    for (var i = 0; i < rowCount; i++) {
      var place = pickW(PLACES, placeWeights, rg), kind = pickW(KINDS, KINDS.map(function (x) { return x[3]; }), rg);
      var d = new Date(startD + rg() * span), back = rg() < Math.min(0.6, place[2] * kind[4]);
      var h = pickW(HOURS, back ? HOUR_W_FLAGGED : HOUR_W_ACCEPTED, rg), mi = Math.floor(rg() * 60);
      var stamp = us(d) + " " + (h % 12 || 12) + ":" + pad(mi) + (h < 12 ? " AM" : " PM");
      var entered = us(new Date(d.getTime() + Math.floor(rg() * 3) * 86400000));
      var who = person(), reason = "";
      if (back) reason = rg() < 0.22 ? pick(kind[1] === "PO" ? WHY_PERSONAL_PO : WHY_PERSONAL)(who, kind[1]) : (kind[1] === "PO" && rg() < 0.6 ? pick(WHY_PO) : pick(WHY));
      var caseNo = "00X00-" + String(d.getUTCFullYear()).slice(2) + pad(d.getUTCMonth() + 1) + "-" + kind[1] + "-" + String(100000 + i).slice(1);
      lines.push([caseNo, kind[0], courtLabel(place[0]), pick(kind[2]), stamp, entered, back ? pick(STATUS_BACK) : "Accepted", reason, who].map(csvCell).join(","));
    }
    return lines.join("\n");
  }
  function demoExport() { return generateOdysseyCsv({ seed: 2027, windowDays: 365, rows: 1400 }); }

  // Planned Odyssey / court data warehouse connector stub. Makes no network calls; syncPreview() simulates
  // the exact schema and privacy boundary the planned nightly sync would read once approved by Indiana courts.
  var ODYSSEY_CONNECTOR = {
    status: "planned",
    provider: "Tyler Technologies Odyssey / Indiana Office of Innovation",
    includedFields: ["County / Court", "Case Type", "Form", "File Stamp Date & Time", "Review Status", "Return Reason (scrubbed)"],
    excludedColumns: ["Party Name", "Case Number", "Phone", "Email", "Address", "Date of Birth"],
    syncPreview: function (opts) {
      opts = opts || {};
      var days = Number(opts.windowDays) || 90;
      return generateOdysseyCsv({
        seed: 2028 + days + (opts.scope ? opts.scope.length : 0),
        scope: opts.scope || "",
        windowDays: days,
        courtNames: true
      });
    }
  };

  fillSelect($("odScope"), [{ value: "", label: "All reporting counties (" + COUNTIES.length + ")" }, { value: "metro", label: "Metro counties (10)" }].concat(COUNTIES.map(function (c) { return { value: c, label: c + " County" }; })));
  $("odysseyPreview").addEventListener("click", function () {
    var scope = $("odScope").value, days = +$("odWindow").value || 90;
    var label = scope === "metro" ? "simulated Odyssey feed (Metro counties, last " + days + " days)"
      : scope ? "simulated Odyssey feed (" + scope + " County, last " + days + " days)"
      : "simulated Odyssey feed (statewide, last " + days + " days)";
    $("csvText").value = ODYSSEY_CONNECTOR.syncPreview({ scope: scope, windowDays: days });
    pendingName = label;
    $("odysseyStatus").textContent = "Loaded " + label + " into the Import preview above.";
    sortCSV();
    var p = $("previewPanel");
    if (!p.hidden) p.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("connectLink").addEventListener("click", function () { var c = $("connect"); c.scrollIntoView({ behavior: "smooth", block: "start" }); c.querySelector("h2").focus({ preventScroll: true }); });
  $("csvDownload").addEventListener("click", function () {
    var url = URL.createObjectURL(new Blob(["\ufeff" + demoExport().replace(/\n/g, "\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" }));
    var a = el("a", { href: url, download: "made-up-odyssey-style-export.csv" });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
  });
