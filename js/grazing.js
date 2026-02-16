/**
 * grazing.js — Grazing area stub for Farmstead (Phase 2)
 */

const Grazing = {
  init() {
    const grazingArea = document.getElementById('grazing-area');
    grazingArea.addEventListener('click', () => {
      App.showToast('🐄 Grazing Fields — Coming soon in Phase 2!');
    });
  },
};
