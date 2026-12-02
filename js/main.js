// This file is intentionally minimal for now.
// As you learn JS, this is where site-wide interactivity will live —
// e.g. wiring up the aero map embed or the cross-section slideshow
// on the FSAE project page.

const slides = document.querySelectorAll(".slideshow .slide");

if (slides.length > 1) {
  let current = 0;

  setInterval(() => {
    slides[current].classList.remove("active");
    current = (current + 1) % slides.length;
    slides[current].classList.add("active");
  }, 5000);
}
