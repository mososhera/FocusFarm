/**
 * storage.js — LocalStorage helper for Farmstead
 *
 * Saves and loads task data as JSON in the browser's localStorage.
 * Data persists across page refreshes.
 */

const Storage = {
  KEY: 'farmstead_tasks',

  /**
   * Load all tasks from localStorage.
   * Returns an array of task objects, or an empty array if nothing saved.
   */
  load() {
    try {
      const data = localStorage.getItem(this.KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Failed to load tasks from localStorage:', e);
      return [];
    }
  },

  /**
   * Save the full tasks array to localStorage.
   * @param {Array} tasks — array of task objects
   */
  save(tasks) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(tasks));
    } catch (e) {
      console.error('Failed to save tasks to localStorage:', e);
    }
  },

  /**
   * Add a single task and save.
   * @param {Object} task
   */
  addTask(task) {
    const tasks = this.load();
    tasks.push(task);
    this.save(tasks);
  },

  /**
   * Update a task by its id and save.
   * @param {string} id — task id
   * @param {Object} updates — fields to merge
   */
  updateTask(id, updates) {
    const tasks = this.load();
    const index = tasks.findIndex(t => t.id === id);
    if (index !== -1) {
      tasks[index] = { ...tasks[index], ...updates };
      this.save(tasks);
    }
  },

  /**
   * Remove a task by its id and save.
   * @param {string} id — task id
   */
  removeTask(id) {
    const tasks = this.load().filter(t => t.id !== id);
    this.save(tasks);
  }
};
