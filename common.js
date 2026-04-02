// common.js — nav, header scroll, mobile menu

function getCurrentPageName() {
  const name = window.location.pathname.split("/").pop();
  return name && name.length ? name : "home.html";
}

document.addEventListener("DOMContentLoaded", () => {
  const current = getCurrentPageName();
  document.querySelectorAll(".nav-links a").forEach((a) => {
    a.classList.toggle("active", a.getAttribute("href") === current);
  });

  const header = document.querySelector(".site-header");
  const onScroll = () => {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) {
    toggle.setAttribute("aria-expanded", "false");
    const closeMenu = () => {
      links.classList.remove("active");
      toggle.setAttribute("aria-expanded", "false");
    };
    toggle.addEventListener("click", (e) => {
      e.stopPropagation();
      links.classList.toggle("active");
      toggle.setAttribute("aria-expanded", links.classList.contains("active") ? "true" : "false");
    });
    links.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", closeMenu);
    });
    document.addEventListener("click", (e) => {
      if (!links.classList.contains("active")) return;
      const nav = toggle.closest(".nav");
      if (nav && !nav.contains(e.target)) closeMenu();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMenu();
    });
  }
});
