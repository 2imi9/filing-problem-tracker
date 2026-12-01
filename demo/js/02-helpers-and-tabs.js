  // ---------- Helpers ----------
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, text) { var e = document.createElement(tag); if (attrs) for (var a in attrs) e.setAttribute(a, attrs[a]); if (text != null) e.textContent = text; return e; }
  // Text with what the privacy scrub took out ([removed], [name], [phone] ...) drawn as a fluid mosaic.
  var MASK = /\[(?:removed|name|phone|email|case number|number)\]/g;
  function masked(text) {
    var f = document.createDocumentFragment(), t = String(text == null ? "" : text), last = 0, m, i = 0;
    MASK.lastIndex = 0;
    while ((m = MASK.exec(t))) {
      if (m.index > last) f.appendChild(document.createTextNode(t.slice(last, m.index)));
      var w = 3.4 + ((t.length + 3 * i++) % 5) * 0.45;  // a few widths, so a row of masks does not look stamped
      f.appendChild(el("span", { "class": "mosaic", role: "img", "aria-label": "removed for privacy", title: "Removed for privacy", style: "width:" + w.toFixed(2) + "em" }));
      last = m.index + m[0].length;
    }
    if (last < t.length) f.appendChild(document.createTextNode(t.slice(last)));
    return f;
  }
  function elMasked(tag, attrs, text) { var e = el(tag, attrs); e.appendChild(masked(text)); return e; }
  function fillSelect(sel, values, allLabel) {
    sel.innerHTML = "";
    if (allLabel) sel.appendChild(el("option", { value: "" }, allLabel));
    values.forEach(function (v) { var o = el("option", { value: typeof v === "object" ? v.value : v }, typeof v === "object" ? v.label : v); sel.appendChild(o); });
  }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function monthLabel(ym) { return MONTHS[+ym.slice(5, 7) - 1] + " " + ym.slice(0, 4); }
  function outcomeClass(o) { return o === "Rejected" ? "r" : (o === "Returned to fix" ? "f" : "a"); }
  function outcomeShort(o) { return o === "Rejected" ? "Reject" : (o === "Returned to fix" ? "Fix" : "Pass"); }

  // ---------- Tabs: which of the three views is showing. The page opens on the dashboard. ----------
  var VIEWS = ["dashboard", "log", "import"], currentView = "dashboard";
  function show() {
    var v = (location.hash || "#dashboard").slice(1);
    if (VIEWS.indexOf(v) < 0) v = currentView;
    var changed = v !== currentView;
    currentView = v;
    VIEWS.forEach(function (name) { $("view-" + name).hidden = name !== v; });
    document.querySelectorAll("nav.tabs a").forEach(function (a) { if (a.getAttribute("href") === "#" + v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (v === "dashboard") renderDashboard(); else if (PROPOSAL) closeChat(false);
    var barTop = document.querySelector("header.top").offsetHeight;
    if (changed && window.scrollY > barTop) window.scrollTo(0, barTop);
  }
  window.addEventListener("hashchange", show);

