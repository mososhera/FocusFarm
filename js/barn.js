// ============================================================
// barn.js — Barn Interaction & Learning Tasks
// ============================================================
//
// The barn is for "learning tasks" — things you want to study or
// learn, with no time limit. You click the barn to add/view them.
//
// DATA DESIGN:
//   We store tasks in localStorage so they survive a page refresh.
//   localStorage is a key-value store built into every browser.
//   Values must be strings, so we use JSON.stringify/parse to convert
//   our array of objects to/from a string.
// ============================================================

// --- Load tasks from localStorage, or start with empty array ---
//
// JSON.parse converts a JSON string back into a JavaScript object/array.
// The || [] means: "if nothing is saved yet, use an empty array."
//
let barnTasks = JSON.parse(localStorage.getItem('barnTasks') || '[]');

// --- Save tasks back to localStorage ---
function saveBarnTasks() {
  // JSON.stringify converts a JS array into a string like:
  // '[{"id":1,"text":"Learn CSS","done":false}]'
  localStorage.setItem('barnTasks', JSON.stringify(barnTasks));
}

// --- Build the HTML for the task list inside the modal ---
function buildTaskListHTML() {
  if (barnTasks.length === 0) {
    return '<p style="color:#7a6050; font-size:12px; font-family:sans-serif; margin-top:10px;">No learning tasks yet.</p>';
  }

  // .map() transforms each task object into an HTML string.
  // .join('') joins the array of strings into one long string.
  const items = barnTasks.map(task => `
    <li class="${task.done ? 'done' : ''}" data-id="${task.id}">
      <input type="checkbox" class="task-check" ${task.done ? 'checked' : ''} data-id="${task.id}">
      <span>${task.text}</span>
    </li>
  `).join('');

  return `<ul class="task-list">${items}</ul>`;
}

// --- Open the barn modal ---
function openBarnModal() {
  UI.show({
    title: '📚 Learning Tasks',

    // Template literals let us write multi-line HTML strings
    body: `
      ${buildTaskListHTML()}

      <label class="modal-label">Add a learning task:</label>
      <input
        type="text"
        id="barn-task-input"
        class="modal-input"
        placeholder="e.g. Read chapter 3..."
        maxlength="80"
      >

      <div class="modal-actions">
        <button class="btn-confirm" id="barn-add-btn">Add Task</button>
        <button class="btn-cancel"  id="barn-close-btn">Close</button>
      </div>
    `,

    // onOpen runs after the HTML above has been injected into the modal.
    // We use it here to attach event listeners to the new buttons.
    // Why not just set onclick attributes in the HTML string? Because
    // functions defined in one JS file aren't always available in HTML
    // onclick handlers — using addEventListener is safer and cleaner.
    onOpen() {
      // Add task on button click
      document.getElementById('barn-add-btn').addEventListener('click', addBarnTask);

      // Also allow pressing Enter in the input field to add
      document.getElementById('barn-task-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') addBarnTask();
      });

      // Close button
      document.getElementById('barn-close-btn').addEventListener('click', UI.hide);

      // Toggle done/undone when checkbox is clicked
      document.querySelectorAll('.task-check').forEach(checkbox => {
        checkbox.addEventListener('change', (e) => {
          const id = parseInt(e.target.dataset.id);
          // .find() searches the array for the first item matching the condition
          const task = barnTasks.find(t => t.id === id);
          if (task) {
            task.done = e.target.checked;
            saveBarnTasks();
            // Re-open modal to refresh the list display
            openBarnModal();
          }
        });
      });
    }
  });
}

// --- Add a new task ---
function addBarnTask() {
  const input = document.getElementById('barn-task-input');
  const text = input.value.trim(); // .trim() removes leading/trailing whitespace

  if (!text) return; // Do nothing if the field is empty

  // Create a new task object
  // Date.now() gives the current timestamp in milliseconds — a quick way to get a unique ID
  barnTasks.push({ id: Date.now(), text, done: false });
  saveBarnTasks();

  // Re-open to show the updated list
  openBarnModal();
}

// --- Wire up the barn click ---
const barnEl = document.getElementById('barn');

barnEl.addEventListener('click', () => {
  //
  // IMPORTANT: We check hasDragged (set in app.js) before treating this as a click.
  // Without this check, finishing a pan drag ON TOP of the barn would open the modal.
  // hasDragged is set to true if the mouse moved more than 5px during the drag.
  //
  if (window.hasDragged) return;
  openBarnModal();
});
