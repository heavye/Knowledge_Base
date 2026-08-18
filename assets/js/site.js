(function () {
  "use strict";

  /* ── theme toggle ───────────────────────────────────────────────── */
  var root = document.documentElement;
  var btn = document.querySelector("[data-theme-toggle]");

  function current() {
    var set = root.getAttribute("data-theme");
    if (set) return set;
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  if (btn) {
    btn.addEventListener("click", function () {
      var next = current() === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("kb-theme", next); } catch (e) {}
      window.dispatchEvent(new CustomEvent("kb:themechange", { detail: next }));
    });
  }

  /* ── search ─────────────────────────────────────────────────────── */
  var input = document.getElementById("q");
  if (!input) return;

  var cards = Array.prototype.slice.call(document.querySelectorAll("[data-card]"));
  var countEl = document.querySelector("[data-result-count]");
  var emptyEl = document.querySelector("[data-empty]");
  var index = null;
  var pending = null;

  // "/" focuses search from anywhere on the page
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && document.activeElement !== input) {
      e.preventDefault();
      input.focus();
      input.select();
    }
    if (e.key === "Escape" && document.activeElement === input) {
      input.value = "";
      apply("");
      input.blur();
    }
  });

  // Enter opens the top visible result
  input.addEventListener("keydown", function (e) {
    if (e.key !== "Enter") return;
    var first = cards.find(function (c) { return !c.hidden; });
    var link = first && first.querySelector("a[href]");
    if (link) window.location.href = link.getAttribute("href");
  });

  var base = (document.querySelector('link[rel="stylesheet"]').getAttribute("href") || "")
    .replace(/\/assets\/css\/main\.css.*$/, "");

  function load() {
    if (index || pending) return pending;
    pending = fetch(base + "/search.json")
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (data) {
        index = {};
        data.forEach(function (d) {
          index[d.url] = (
            d.title + " " + (d.subtitle || "") + " " + (d.tags || "") + " " + (d.body || "")
          ).toLowerCase();
        });
        return index;
      })
      .catch(function () { index = {}; return index; });
    return pending;
  }

  function haystackFor(card) {
    var link = card.querySelector("a[href]");
    var url = link ? link.getAttribute("href") : "";
    if (index && index[url]) return index[url];
    // fallback before the index lands: match on what's already rendered
    return (card.textContent || "").toLowerCase();
  }

  function apply(raw) {
    var terms = raw.toLowerCase().split(/\s+/).filter(Boolean);
    var shown = 0;

    cards.forEach(function (card) {
      var hay = haystackFor(card);
      var hit = terms.every(function (t) { return hay.indexOf(t) !== -1; });
      card.hidden = !hit;
      if (hit) shown++;
    });

    if (countEl) countEl.textContent = String(shown);
    if (emptyEl) emptyEl.hidden = shown !== 0;
  }

  var t;
  input.addEventListener("input", function () {
    var v = input.value.trim();
    clearTimeout(t);
    t = setTimeout(function () {
      if (!v) return apply("");
      load().then(function () { apply(v); });
    }, 90);
  });

  // warm the index on first intent, so the first keystroke is already instant
  input.addEventListener("focus", load, { once: true });
})();
