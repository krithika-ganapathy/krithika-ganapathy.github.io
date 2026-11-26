/* Shared across pages: the nav and the index-and-reader panels. */
(function () {
  "use strict";

  /* Mobile nav */
  var navToggle = document.querySelector(".nav-toggle");
  var navLinks = document.getElementById("nav-links");
  if (navToggle && navLinks) {
    navToggle.addEventListener("click", function () {
      var isOpen = navLinks.classList.toggle("is-open");
      navToggle.classList.toggle("is-open", isOpen);
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });
    navLinks.addEventListener("click", function (event) {
      if (event.target.tagName === "A") {
        navLinks.classList.remove("is-open");
        navToggle.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* Index and reader: one panel at a time, each with its own URL. Without JavaScript every panel shows in order. */
  document.querySelectorAll("[data-reader]").forEach(function (reader) {
    var links = reader.querySelectorAll("[data-panel]");
    var panels = reader.querySelectorAll(".panel");
    var host = reader.querySelector(".workspace__reader");

    function show(id) {
      var target = reader.querySelector(".panel[id='" + id + "']");
      if (!target) return false;
      panels.forEach(function (p) { p.hidden = p !== target; });
      links.forEach(function (a) {
        if (a.dataset.panel === id) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
      panels.forEach(function (p) {
        if (p !== target) p.querySelectorAll("video").forEach(function (v) { v.pause(); });
      });
      return true;
    }

    function fromHash() {
      var id = location.hash.slice(1);
      if (!id || !show(id)) show(links[0].dataset.panel);
      window.scrollTo(0, 0);
    }

    links.forEach(function (a) {
      a.addEventListener("click", function (event) {
        event.preventDefault();
        history.pushState(null, "", "#" + a.dataset.panel);
        show(a.dataset.panel);
        /* Stacked on a phone, the reader sits under the list, so bring it up. */
        if (window.matchMedia("(max-width: 60rem)").matches) host.scrollIntoView();
      });
    });
    window.addEventListener("popstate", fromHash);
    window.addEventListener("hashchange", fromHash);
    fromHash();
  });

})();
