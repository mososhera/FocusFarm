/**
 * crops.js — Crops area logic for Farmstead
 *
 * Handles: rendering soil patches, planting tasks, growth timers,
 * harvesting, uprooting, and the crop detail tooltip.
 */

const Crops = {
  PATCH_COUNT: 8,

  // Growth stage sprites and thresholds (% of timeframe elapsed)
  STAGES: [
    { emoji: '🌱', name: 'seed',     threshold: 0 },
    { emoji: '🌿', name: 'sprout',   threshold: 0.25 },
    { emoji: '🌻', name: 'growing',  threshold: 0.60 },
    { emoji: '🍓', name: 'ready',    threshold: 1.0 },
  ],

  // Overdue threshold: 50% past the timeframe
  OVERDUE_MULTIPLIER: 1.5,

  growthInterval: null,
  activePatchId: null, // which patch the tooltip is showing for

  /**
   * Initialize the crops area: render patches, load saved tasks, start timer.
   */
  init() {
    this.renderPatches();
    this.loadSavedTasks();
    this.startGrowthTimer();
    this.bindModalEvents();
    this.bindTooltipEvents();
  },

  /**
   * Render 8 empty soil patches into #crop-grid.
   */
  renderPatches() {
    const grid = document.getElementById('crop-grid');
    grid.innerHTML = '';
    for (let i = 0; i < this.PATCH_COUNT; i++) {
      const patch = document.createElement('div');
      patch.className = 'soil-patch empty';
      patch.dataset.patchId = i.toString();
      patch.addEventListener('click', () => this.onPatchClick(i));
      grid.appendChild(patch);
    }
  },

  /**
   * Load tasks from storage and render them into their patches.
   */
  loadSavedTasks() {
    const tasks = Storage.load();
    tasks.forEach(task => {
      if (task.patchId !== undefined && !task.harvested) {
        this.renderCropInPatch(task.patchId, task);
      }
    });
  },

  /**
   * Handle clicking on a soil patch.
   */
  onPatchClick(patchId) {
    const patch = document.querySelector(`[data-patch-id="${patchId}"]`);
    if (patch.classList.contains('empty')) {
      this.openModal(patchId);
    } else {
      this.showTooltip(patchId);
    }
  },

  // ===== Modal =====

  openModal(patchId) {
    document.getElementById('task-patch-id').value = patchId;
    document.getElementById('task-form').reset();
    document.getElementById('task-patch-id').value = patchId;
    document.getElementById('modal-overlay').classList.remove('hidden');
    document.getElementById('task-title').focus();
  },

  closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
  },

  bindModalEvents() {
    document.getElementById('btn-cancel').addEventListener('click', () => {
      this.closeModal();
    });

    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target === document.getElementById('modal-overlay')) {
        this.closeModal();
      }
    });

    document.getElementById('task-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.plantTask();
    });
  },

  /**
   * Create a new task from the modal form and plant it.
   */
  plantTask() {
    const title = document.getElementById('task-title').value.trim();
    const desc = document.getElementById('task-desc').value.trim();
    const timeframe = parseInt(document.getElementById('task-timeframe').value, 10);
    const note = document.getElementById('task-note').value.trim();
    const patchId = parseInt(document.getElementById('task-patch-id').value, 10);

    if (!title) return;

    const task = {
      id: 'task_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      title,
      description: desc,
      timeframe,       // duration in ms
      note,
      patchId,
      plantedAt: Date.now(),
      harvested: false,
    };

    Storage.addTask(task);
    this.renderCropInPatch(patchId, task);
    this.closeModal();
  },

  /**
   * Render a crop emoji in the given patch based on its growth stage.
   */
  renderCropInPatch(patchId, task) {
    const patch = document.querySelector(`[data-patch-id="${patchId}"]`);
    if (!patch) return;

    patch.classList.remove('empty');
    patch.classList.add('planted');
    patch.dataset.taskId = task.id;

    const stage = this.getGrowthStage(task);
    this.updatePatchVisual(patch, task, stage);
  },

  /**
   * Determine the current growth stage of a task.
   */
  getGrowthStage(task) {
    const elapsed = Date.now() - task.plantedAt;
    const progress = elapsed / task.timeframe;

    if (progress >= this.OVERDUE_MULTIPLIER) {
      return { ...this.STAGES[3], status: 'overdue' };
    }

    // Find the highest stage we've reached
    let current = this.STAGES[0];
    for (const stage of this.STAGES) {
      if (progress >= stage.threshold) {
        current = stage;
      }
    }

    if (progress >= 1.0) {
      return { ...current, status: 'ready' };
    }
    return { ...current, status: 'growing' };
  },

  /**
   * Update the visual appearance of a patch.
   */
  updatePatchVisual(patch, task, stage) {
    // Clear previous state classes
    patch.classList.remove('growing', 'ready', 'overdue');

    // Set sprite
    let sprite = patch.querySelector('.crop-sprite');
    if (!sprite) {
      sprite = document.createElement('span');
      sprite.className = 'crop-sprite';
      patch.appendChild(sprite);
    }
    sprite.textContent = stage.emoji;

    // Set state class
    patch.classList.add(stage.status);
  },

  /**
   * Start interval to update all crop visuals every 10 seconds.
   */
  startGrowthTimer() {
    this.growthInterval = setInterval(() => {
      this.updateAllCrops();
    }, 10000); // check every 10s

    // Also run once immediately
    this.updateAllCrops();
  },

  /**
   * Update visuals for all planted patches.
   */
  updateAllCrops() {
    const tasks = Storage.load();
    tasks.forEach(task => {
      if (task.patchId !== undefined && !task.harvested) {
        const patch = document.querySelector(`[data-patch-id="${task.patchId}"]`);
        if (patch && patch.classList.contains('planted')) {
          const stage = this.getGrowthStage(task);
          this.updatePatchVisual(patch, task, stage);
        }
      }
    });
  },

  // ===== Tooltip =====

  showTooltip(patchId) {
    const tasks = Storage.load();
    const task = tasks.find(t => t.patchId === patchId && !t.harvested);
    if (!task) return;

    this.activePatchId = patchId;

    document.getElementById('tooltip-title').textContent = task.title;
    document.getElementById('tooltip-desc').textContent = task.description || 'No description.';
    document.getElementById('tooltip-note').textContent = task.note ? `Note: ${task.note}` : '';

    // Time remaining
    const elapsed = Date.now() - task.plantedAt;
    const remaining = task.timeframe - elapsed;
    const timeEl = document.getElementById('tooltip-time');

    if (remaining <= 0) {
      timeEl.textContent = '✅ Ready to harvest!';
      document.getElementById('btn-harvest').classList.remove('hidden');
    } else {
      timeEl.textContent = `⏳ ${this.formatTime(remaining)} remaining`;
      document.getElementById('btn-harvest').classList.add('hidden');
    }

    document.getElementById('crop-tooltip').classList.remove('hidden');
  },

  hideTooltip() {
    document.getElementById('crop-tooltip').classList.add('hidden');
    this.activePatchId = null;
  },

  bindTooltipEvents() {
    document.getElementById('btn-close-tooltip').addEventListener('click', () => {
      this.hideTooltip();
    });

    document.getElementById('btn-harvest').addEventListener('click', () => {
      this.harvestCrop();
    });

    document.getElementById('btn-uproot').addEventListener('click', () => {
      this.uprootCrop();
    });
  },

  /**
   * Harvest a completed crop — visual feedback then clear the patch.
   */
  harvestCrop() {
    if (this.activePatchId === null) return;

    const patchId = this.activePatchId;
    const patch = document.querySelector(`[data-patch-id="${patchId}"]`);
    const tasks = Storage.load();
    const task = tasks.find(t => t.patchId === patchId && !t.harvested);

    if (!task || !patch) return;

    // Mark as harvested in storage
    Storage.updateTask(task.id, { harvested: true });

    this.hideTooltip();

    // Harvest animation
    patch.classList.add('harvesting');
    setTimeout(() => {
      patch.innerHTML = '';
      const check = document.createElement('span');
      check.className = 'harvest-check';
      check.textContent = '✅';
      patch.appendChild(check);

      setTimeout(() => {
        patch.innerHTML = '';
        patch.className = 'soil-patch empty';
        delete patch.dataset.taskId;
      }, 800);
    }, 500);
  },

  /**
   * Uproot (remove) a crop from a patch.
   */
  uprootCrop() {
    if (this.activePatchId === null) return;

    const patchId = this.activePatchId;
    const patch = document.querySelector(`[data-patch-id="${patchId}"]`);
    const tasks = Storage.load();
    const task = tasks.find(t => t.patchId === patchId && !t.harvested);

    if (!task || !patch) return;

    Storage.removeTask(task.id);
    this.hideTooltip();

    patch.innerHTML = '';
    patch.className = 'soil-patch empty';
    delete patch.dataset.taskId;
  },

  /**
   * Format milliseconds into a human-readable string.
   */
  formatTime(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m`;
    return `${seconds}s`;
  },
};
