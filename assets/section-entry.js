"use strict";

// Keep shareable paths independent of homepage fragments for link previews.
// The fallback anchor is also usable if JavaScript is unavailable.
const sectionLink = document.getElementById("section-link");
if (sectionLink) {
  window.location.replace(sectionLink.href);
} else {
  // Fonts and imagery may change the preceding sections' height after the
  // browser's initial fragment jump. Align the requested section once layout
  // settles, without overriding anyone who has already started navigating.
  const sectionIds = ["fyxed", "futureclinic", "firm-map", "creators-profile", "doctor-invitation"];
  const initialHash = window.location.hash;
  const sectionId = initialHash.slice(1);
  const target = sectionIds.includes(sectionId) && document.getElementById(sectionId);
  if (target) {
    let interacted = false;
    const markInteraction = () => { interacted = true; };
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach(type => {
      window.addEventListener(type, markInteraction, { passive: true, once: true });
    });
    const pageLoaded = new Promise(resolve => {
      if (document.readyState === "complete") resolve();
      else window.addEventListener("load", resolve, { once: true });
    });
    Promise.all([pageLoaded, document.fonts.ready]).then(() => {
      requestAnimationFrame(() => {
        if (!interacted && window.location.hash === initialHash) {
          target.scrollIntoView({ behavior: "instant", block: "start" });
        }
      });
    });
  }
}
