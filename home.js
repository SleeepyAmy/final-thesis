// home.js
// My goal: I want a small soft animation when the user scrolls down.
// So when sections enter the screen, I make them visible.

document.addEventListener("DOMContentLoaded", () => {
  // I wait until the whole HTML page is loaded first (so elements exist).

  // I select the elements that I want to reveal when scrolling.
  // (These are the feature cards, steps, and the hero right-side card.)
  const revealEls = document.querySelectorAll(".feature, .step, .hero-side");

  // I create a function called "reveal" to check what is visible on the screen.
  const reveal = () => {
    // I loop through each element that I selected above.
    revealEls.forEach((el) => {

      // I get the distance from the top of the screen to this element.
      const top = el.getBoundingClientRect().top;

      // If the element is close enough to the screen (visible),
      // I add a class name so CSS can animate it.
      // window.innerHeight = the height of the visible screen.
      if (top < window.innerHeight - 120) {
        el.classList.add("is-visible");
      }
    });
  };

  // I call reveal() once at the beginning (so visible items show immediately).
  reveal();

  // Every time the user scrolls, I call reveal() again.
  // { passive: true } just makes scrolling a bit smoother (performance).
  window.addEventListener("scroll", reveal, { passive: true });
});