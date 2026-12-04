  // ---------- Helpers ----------
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, text) { var e = document.createElement(tag); if (attrs) for (var a in attrs) e.setAttribute(a, attrs[a]); if (text != null) e.textContent = text; return e; }
  function regionOf(c) { return typeof COUNTY_INFO !== "undefined" && COUNTY_INFO[c] ? COUNTY_INFO[c].region : ""; }
  function tierOf(c) { return typeof COUNTY_INFO !== "undefined" && COUNTY_INFO[c] ? COUNTY_INFO[c].tier : ""; }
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
  function shortMonth(ym, showYear) { return MONTHS[+ym.slice(5, 7) - 1] + (showYear ? " " + ym.slice(2, 4) : ""); }
  function outcomeClass(o) { return o === "Rejected" ? "r" : (o === "Returned to fix" ? "f" : "a"); }
  function outcomeShort(o) { return o === "Rejected" ? "Reject" : (o === "Returned to fix" ? "Fix" : "Pass"); }

  // ---------- Light / Dark theme toggle ----------
  var THEME_KEY = "cfa-theme";
  function currentTheme() {
    var set = document.documentElement.getAttribute("data-theme");
    if (set === "dark" || set === "light") return set;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function applyTheme(mode, persist) {
    if (mode === "dark" || mode === "light") {
      document.documentElement.setAttribute("data-theme", mode);
      if (persist) { try { localStorage.setItem(THEME_KEY, mode); } catch (x) { /* ignore */ } }
    }
    var btn = $("themeToggle");
    if (!btn) return;
    var dark = currentTheme() === "dark";
    btn.setAttribute("aria-pressed", dark ? "true" : "false");
    btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    var lbl = btn.querySelector(".theme-lbl");
    if (lbl) lbl.textContent = dark ? "Light" : "Dark";
    var sun = btn.querySelector(".ic-sun"), moon = btn.querySelector(".ic-moon");
    if (sun) sun.style.display = dark ? "block" : "none";
    if (moon) moon.style.display = dark ? "none" : "block";
  }
  (function initTheme() {
    var saved = "";
    try { saved = localStorage.getItem(THEME_KEY) || ""; } catch (x) { saved = ""; }
    applyTheme(saved === "dark" || saved === "light" ? saved : null, false);
    var btn = $("themeToggle");
    if (btn) btn.addEventListener("click", function () { applyTheme(currentTheme() === "dark" ? "light" : "dark", true); });
  })();

  // ---------- Tabs & URL hash sync ----------
  var VIEWS = ["dashboard", "log", "import"], currentView = "dashboard";
  var urlParamsPending = null, syncingUrl = false;
  function parseHash() {
    var raw = (location.hash || "#dashboard").slice(1);
    var qAt = raw.indexOf("?");
    var v = qAt >= 0 ? raw.slice(0, qAt) : raw;
    var q = qAt >= 0 ? raw.slice(qAt + 1) : "";
    return { view: VIEWS.indexOf(v) >= 0 ? v : "", query: q };
  }
  function buildDashboardHash() {
    if (typeof dashboardUrlQuery !== "function") return "#dashboard";
    var q = dashboardUrlQuery();
    return q ? "#dashboard?" + q : "#dashboard";
  }
  function writeUrlParams() {
    if (syncingUrl || currentView !== "dashboard" || !history.replaceState) return;
    var next = buildDashboardHash();
    if (location.hash !== next) {
      try { history.replaceState(null, "", next); } catch (x) { /* ignore */ }
    }
  }
  function show() {
    var parsed = parseHash();
    var v = parsed.view || currentView;
    var changed = v !== currentView;
    currentView = v;
    if (parsed.query) urlParamsPending = parsed.query;
    VIEWS.forEach(function (name) { $("view-" + name).hidden = name !== v; });
    document.querySelectorAll("nav.tabs a").forEach(function (a) { if (a.getAttribute("href") === "#" + v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (v === "dashboard") {
      if (urlParamsPending && typeof applyUrlParams === "function") {
        syncingUrl = true;
        applyUrlParams(urlParamsPending);
        urlParamsPending = null;
        syncingUrl = false;
      }
      renderDashboard();
    } else if (PROPOSAL) closeChat(false);
    var barTop = document.querySelector("header.top").offsetHeight;
    if (changed && window.scrollY > barTop) window.scrollTo(0, barTop);
  }
  window.addEventListener("hashchange", show);
