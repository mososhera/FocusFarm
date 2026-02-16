/**
 * app.js — Main entry point for Farmstead
 *
 * Initializes all game areas and shared UI (clock, toolbar, toasts).
 */

const App = {
  toastTimeout: null,

  init() {
    Crops.init();
    Barn.init();
    Grazing.init();
    this.startClock();
    this.bindToolbar();
  },

  /**
   * Display a real-time clock in the header.
   */
  startClock() {
    const clockEl = document.getElementById('clock');
    const update = () => {
      const now = new Date();
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const day = days[now.getDay()];
      const h = now.getHours().toString().padStart(2, '0');
      const m = now.getMinutes().toString().padStart(2, '0');
      clockEl.textContent = `${day} ${h}:${m}`;
    };
    update();
    setInterval(update, 15000);
  },

  /**
   * Bind toolbar button click events.
   */
  bindToolbar() {
    document.getElementById('btn-inventory').addEventListener('click', () => {
      this.showToast('📦 Inventory — Coming soon!');
    });
    document.getElementById('btn-journal').addEventListener('click', () => {
      this.showToast('📖 Journal — Coming soon!');
    });
    document.getElementById('btn-settings').addEventListener('click', () => {
      this.showToast('⚙️ Settings — Coming soon!');
    });
  },

  /**
   * Show a temporary toast notification at the bottom of the screen.
   */
  showToast(message) {
    const toast = document.getElementById('toast');
    document.getElementById('toast-message').textContent = message;
    toast.classList.remove('hidden');

    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      toast.classList.add('hidden');
    }, 2500);
  },
};

// Start the app when the page loads
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
