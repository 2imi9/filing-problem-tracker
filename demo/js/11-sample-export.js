  // ---------- Made-up Odyssey-style export ----------
  // A made-up export shaped like a filing review report a clerk could pull from Odyssey: case type, county,
  // file-stamp date and time, entered date, status, a free-text return reason, plus a party name and case number
  // that the privacy scrub keeps out. Mostly protection order petitions. Every name, number and row is made up
  // (case numbers use court code 00X00, phone numbers 555-01xx); the column names are a guess at Odyssey's.
  function demoExport() {
    var rg = mulberry32(2027);
    function pick(a) { return a[Math.floor(rg() * a.length)]; }
    var PLACES = [["Marion", 9, 0.17], ["Lake", 6.5, 0.28], ["Allen", 4, 0.14], ["Hamilton", 3.5, 0.09], ["St. Joseph", 3.5, 0.2], ["Elkhart", 2.2, 0.19], ["Porter", 1.8, 0.16],
      ["Vanderburgh", 2.2, 0.22], ["Tippecanoe", 1.8, 0.15], ["Monroe", 1.6, 0.12], ["Delaware", 1.4, 0.18], ["Madison", 1.3, 0.2], ["LaPorte", 1.1, 0.17]];
    var KINDS = [["PO - Protective Order", "PO", ["Petition for Order of Protection", "Petition to Extend Order of Protection"], 6, 1.5], ["SC - Small Claims", "SC", ["Notice of Claim", "Counterclaim"], 3, 0.9],
      ["DC - Domestic Relations with Children", "DC", ["Petition for Dissolution of Marriage", "Petition to Modify Child Support"], 2, 1.1], ["EV - Eviction", "EV", ["Answer and Request for Hearing"], 1.5, 1],
      ["MI - Miscellaneous (Name Change)", "MI", ["Petition for Change of Name"], 0.7, 0.75]];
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
    var startD = new Date(2025, 10, 1).getTime(), span = new Date(2026, 9, 31).getTime() - startD;
    function us(d) { return (d.getMonth() + 1) + "/" + d.getDate() + "/" + d.getFullYear(); }
    for (var i = 0; i < 1400; i++) {
      var place = pickW(PLACES, PLACES.map(function (x) { return x[1]; }), rg), kind = pickW(KINDS, KINDS.map(function (x) { return x[3]; }), rg);
      var d = new Date(startD + rg() * span), back = rg() < Math.min(0.6, place[2] * kind[4]);
      var h = pickW(HOURS, back ? HOUR_W_FLAGGED : HOUR_W_ACCEPTED, rg), mi = Math.floor(rg() * 60);
      var stamp = us(d) + " " + (h % 12 || 12) + ":" + pad(mi) + (h < 12 ? " AM" : " PM");
      var entered = us(new Date(d.getTime() + Math.floor(rg() * 3) * 86400000));
      var who = person(), reason = "";
      if (back) reason = rg() < 0.22 ? pick(kind[1] === "PO" ? WHY_PERSONAL_PO : WHY_PERSONAL)(who, kind[1]) : (kind[1] === "PO" && rg() < 0.6 ? pick(WHY_PO) : pick(WHY));
      var caseNo = "00X00-" + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + "-" + kind[1] + "-" + String(100000 + i).slice(1);
      lines.push([caseNo, kind[0], place[0], pick(kind[2]), stamp, entered, back ? pick(STATUS_BACK) : "Accepted", reason, who].map(csvCell).join(","));
    }
    return lines.join("\n");
  }
  $("connectLink").addEventListener("click", function () { var c = $("connect"); c.scrollIntoView({ behavior: "smooth", block: "start" }); c.querySelector("h2").focus({ preventScroll: true }); });
  $("csvDownload").addEventListener("click", function () {
    var url = URL.createObjectURL(new Blob(["\ufeff" + demoExport().replace(/\n/g, "\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" }));
    var a = el("a", { href: url, download: "made-up-odyssey-style-export.csv" });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
  });

