// ============================================================
// ui.js — Modal Dialog System
// ============================================================
//
// This file provides a shared modal (popup dialog) that all
// other parts of the app use to show forms and messages.
//
// CONCEPT: Instead of building a separate popup for every feature,
// we build ONE flexible popup and fill it with different content
// depending on what triggered it. This avoids repeated code.
//
// How to use (from other JS files):
//   UI.show({ title: '...', body: '...' });
//   UI.hide();
// ============================================================

const UI = (() => {
  //
  // We wrap everything in an IIFE (Immediately Invoked Function Expression):
  //   const UI = (() => { ... })();
  //
  // Why? This is a common JS pattern to create a "module" — a self-contained
  // unit of code with private internals. The variables inside the function
  // can't be accidentally accessed from other files. Only what we "return"
  // at the bottom becomes publicly accessible.
  //

  // --- DOM references ---
  const overlay  = document.getElementById('modal-overlay');
  const box      = document.getElementById('modal-box');
  const titleEl  = document.getElementById('modal-title');
  const bodyEl   = document.getElementById('modal-body');

  // --- Show the modal ---
  //
  // options = {
  //   title:   string — the heading shown in the dialog
  //   body:    string — raw HTML to render inside the dialog body
  //   onOpen:  function (optional) — called after the modal is shown,
  //            useful for setting up event listeners on the new HTML
  // }
  //
  function show(options) {
    titleEl.textContent = options.title;
    bodyEl.innerHTML    = options.body; // innerHTML lets us inject HTML, not just text
    overlay.classList.remove('hidden');

    // If a callback was provided, run it now so the caller can attach
    // event listeners to the newly created form elements.
    if (typeof options.onOpen === 'function') {
      options.onOpen();
    }
  }

  // --- Hide the modal ---
  function hide() {
    overlay.classList.add('hidden');
    bodyEl.innerHTML = ''; // Clean up so old form data doesn't persist
  }

  // Close the modal when clicking the dark overlay behind the box
  overlay.addEventListener('click', (e) => {
    // e.target is the element that was actually clicked.
    // We only close if the click was ON the overlay, not on the box inside it.
    // During onboarding the map is locked — keep the modal open.
    if (e.target === overlay && !window.obActive) hide();
  });

  // ESC key: exit onboarding if active, otherwise close any open modal
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (window.obActive) {
      if (typeof exitOnboarding === 'function') exitOnboarding();
    } else if (!overlay.classList.contains('hidden')) {
      hide();
    }
  });

  // --- Return the public API ---
  // Only these two functions are accessible from outside this module.
  return { show, hide };

})(); // <-- The () at the end immediately calls the function
