/* 職ブレ共通モバイルメニュー制御：開閉ボタン・外側タップ・Esc対応 */
(function () {
  "use strict";
  function init() {
    var side = document.querySelector("#sidebar,#candidateSidebar,#admin-sidebar,#messagingSidebar");
    if (!side || side.dataset.mobileCloseReady === "1") return;
    side.dataset.mobileCloseReady = "1";

    var toggle = document.querySelector(
      "#sidebar-toggle,#candidateMenuToggle,#admin-sidebar-toggle,#admin-menu-toggle,#messagingSidebarToggle,[data-mobile-menu-toggle]"
    );
    var scrim = document.querySelector(".mobile-nav-scrim");
    if (!scrim) {
      scrim = document.createElement("div");
      scrim.className = "mobile-nav-scrim";
      scrim.setAttribute("aria-hidden", "true");
      document.body.appendChild(scrim);
    }

    var close = document.createElement("button");
    close.type = "button";
    close.className = "mobile-sidebar-close";
    close.setAttribute("aria-label", "メニューを閉じる");
    close.setAttribute("title", "メニューを閉じる");
    close.innerHTML = '<span aria-hidden="true">×</span>';
    side.insertBefore(close, side.firstChild);

    function isMobile() { return window.matchMedia("(max-width:760px)").matches; }
    function setOpen(open) {
      side.classList.toggle("open", !!open);
      scrim.classList.toggle("show", !!open);
      scrim.setAttribute("aria-hidden", String(!open));
      document.body.style.overflow = open ? "hidden" : "";
      if (toggle) {
        toggle.setAttribute("aria-expanded", String(!!open));
        toggle.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
      }
      close.setAttribute("aria-hidden", String(!open));
    }
    close.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    });
    scrim.addEventListener("click", function () { setOpen(false); });
    document.addEventListener("pointerdown", function (event) {
      if (!isMobile() || !side.classList.contains("open")) return;
      if (side.contains(event.target)) return;
      if (toggle && toggle.contains(event.target)) return;
      setOpen(false);
    }, true);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && side.classList.contains("open")) setOpen(false);
    });
    side.addEventListener("click", function (event) {
      var link = event.target.closest("a");
      if (isMobile() && link && !link.classList.contains("brand")) setOpen(false);
    });
    window.addEventListener("resize", function () {
      if (!isMobile()) setOpen(false);
    });
    var observer = new MutationObserver(function () {
      var open = side.classList.contains("open");
      close.classList.toggle("visible", open && isMobile());
      if (!open) {
        scrim.classList.remove("show");
        document.body.style.overflow = "";
      } else if (isMobile()) {
        scrim.classList.add("show");
        document.body.style.overflow = "hidden";
      }
      if (toggle) {
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
      }
    });
    observer.observe(side, { attributes: true, attributeFilter: ["class"] });
    setOpen(false);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
