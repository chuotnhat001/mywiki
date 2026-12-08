// MyWiki design reference - mobile menu toggle and TOC scroll-spy.
// Plain script (no modules, no fetch) so it works when opened via file://.
(function () {
  "use strict";

  var sidebar = document.querySelector(".sidebar");
  var toggle = document.querySelector(".sidebar__toggle");

  if (sidebar && toggle) {
    toggle.addEventListener("click", function () {
      var isOpen = sidebar.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(isOpen));
    });
  }

  // Checklists: count checked items and drive the progress bar.
  Array.prototype.forEach.call(document.querySelectorAll(".checklist"), function (list) {
    var boxes = list.querySelectorAll("input[type=checkbox]");
    var count = list.querySelector(".ck-count");
    var bar = list.querySelector(".ck-bar i");
    var reset = list.querySelector(".ck-reset");

    function update() {
      var done = 0;
      Array.prototype.forEach.call(boxes, function (box) { if (box.checked) done++; });
      if (count) count.textContent = done + "/" + boxes.length + " mục đã kiểm tra";
      if (bar) bar.style.width = (boxes.length ? (done / boxes.length) * 100 : 0) + "%";
    }

    Array.prototype.forEach.call(boxes, function (box) { box.addEventListener("change", update); });
    if (reset) {
      reset.addEventListener("click", function () {
        Array.prototype.forEach.call(boxes, function (box) { box.checked = false; });
        update();
      });
    }
    update();
  });

  // Copy buttons for code blocks.
  Array.prototype.forEach.call(document.querySelectorAll(".copy"), function (button) {
    var label = button.textContent;
    function flash(text) {
      button.textContent = text;
      setTimeout(function () { button.textContent = label; }, 1500);
    }
    button.addEventListener("click", function () {
      var pre = button.parentNode.querySelector("pre");
      if (!pre || !navigator.clipboard || !navigator.clipboard.writeText) return flash("Không hỗ trợ");
      navigator.clipboard.writeText(pre.innerText).then(
        function () { flash("Đã sao chép"); },
        function () { flash("Sao chép thất bại"); }
      );
    });
  });

  // Page-level checklist: one counter (#ckCount, #ckBar, #ckReset) above several per-chapter lists.
  var pageCount = document.getElementById("ckCount");
  var pageBar = document.getElementById("ckBar");
  var pageReset = document.getElementById("ckReset");
  if (pageCount && pageBar) {
    var pageBoxes = document.querySelectorAll(".checklist input[type=checkbox]");

    var updatePage = function () {
      var done = 0;
      Array.prototype.forEach.call(pageBoxes, function (box) { if (box.checked) done++; });
      pageCount.textContent = done + "/" + pageBoxes.length + " mục đã hoàn thành";
      pageBar.style.width = (pageBoxes.length ? (done / pageBoxes.length) * 100 : 0) + "%";
    };

    Array.prototype.forEach.call(pageBoxes, function (box) { box.addEventListener("change", updatePage); });
    if (pageReset) {
      pageReset.addEventListener("click", function () {
        Array.prototype.forEach.call(pageBoxes, function (box) { box.checked = false; });
        updatePage();
      });
    }
    updatePage();
  }

  var tocLinks = Array.prototype.slice.call(document.querySelectorAll(".toc__link"));
  if (!tocLinks.length || !("IntersectionObserver" in window)) return;

  var byId = {};
  var headings = [];
  tocLinks.forEach(function (link) {
    var id = decodeURIComponent(link.getAttribute("href").slice(1));
    var heading = document.getElementById(id);
    if (heading) {
      byId[id] = link;
      headings.push(heading);
    }
  });

  function setActive(id) {
    tocLinks.forEach(function (link) {
      link.classList.remove("is-active");
      link.removeAttribute("aria-current");
    });
    if (byId[id]) {
      byId[id].classList.add("is-active");
      byId[id].setAttribute("aria-current", "true");
    }
  }

  // A heading becomes active once it crosses the upper third of the viewport.
  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setActive(entry.target.id);
      });
    },
    { rootMargin: "0px 0px -66% 0px", threshold: 0 }
  );

  headings.forEach(function (heading) { observer.observe(heading); });
  if (headings.length) setActive(headings[0].id);
})();
