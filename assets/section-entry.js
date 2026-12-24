"use strict";

// Keep shareable paths independent of homepage fragments for link previews.
// The fallback anchor is also usable if JavaScript is unavailable.
const sectionLink = document.getElementById("section-link");
if (sectionLink) window.location.replace(sectionLink.href);
