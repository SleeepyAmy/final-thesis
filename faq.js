// js/faq.js - simple FAQ toggle + category filter (small & clean)

document.addEventListener("DOMContentLoaded", () => {
  const items = Array.from(document.querySelectorAll(".faq-item"));
  const chips = Array.from(document.querySelectorAll(".chip"));

  // Toggle open/close
  items.forEach((item) => {
    const btn = item.querySelector(".faq-q");
    const answer = item.querySelector(".faq-a");

    if (!btn || !answer) return;

    btn.addEventListener("click", () => {
      const expanded = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!expanded));
      answer.hidden = expanded;
    });
  });

  // Filter by category
  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const filter = chip.dataset.filter || "all";

      chips.forEach((c) => c.classList.remove("is-active"));
      chip.classList.add("is-active");

      items.forEach((item) => {
        const cat = item.dataset.cat || "";
        const show = filter === "all" || cat === filter;
        item.style.display = show ? "" : "none";
      });
    });
  });
});