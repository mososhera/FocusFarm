/**
 * barn.js — Barn area stub for Farmstead (Phase 2)
 */

const Barn = {
  init() {
    const barnArea = document.getElementById('barn-area');
    barnArea.addEventListener('click', () => {
      App.showToast('🏠 Barn — Coming soon in Phase 2!');
    });
  },
};
