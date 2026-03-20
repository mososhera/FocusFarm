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
  const activeTasks = barnTasks.filter(t => !t.done);

  if (activeTasks.length === 0) {
    return '<p style="color:#7a6050; font-size:12px; font-family:sans-serif; margin-top:10px;">It\'s looking a bit empty here...</p>';
  }

  const items = activeTasks.map(task => `
    <li data-id="${task.id}">
      <input type="checkbox" class="task-check" data-id="${task.id}">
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
          const id   = parseInt(e.target.dataset.id);
          const task = barnTasks.find(t => t.id === id);
          if (!task) return;

          if (!e.target.checked) {
            // Unchecking — instant update
            task.done = false;
            saveBarnTasks();
            openBarnModal();
            return;
          }

          // Checking — play animation first
          const li   = e.target.closest('li');
          const span = li.querySelector('span');
          animateBarnTaskDone(li, span, () => {
            task.done = true;
            saveBarnTasks();
            openBarnModal();
          });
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

// --- Tick animation: strikethrough → sparkle → star flies to info box ---
function animateBarnTaskDone(li, span, onDone) {
  // Step 1: Grow strikethrough line left → right over 400ms
  span.style.position = 'relative';
  const line = document.createElement('div');
  line.style.cssText = `
    position: absolute;
    left: 0; top: 50%;
    height: 2px;
    width: 0;
    background: #f5c842;
    transition: width 0.4s ease-out;
    pointer-events: none;
  `;
  span.appendChild(line);
  requestAnimationFrame(() => requestAnimationFrame(() => { line.style.width = '100%'; }));

  // Step 2: After line completes, fade text, sparkle + star, then fade out li
  setTimeout(() => {
    span.style.transition = 'opacity 0.2s';
    span.style.opacity = '0';

    const rect = span.getBoundingClientRect();
    showBarnSparkleAndStar(rect.left, rect.top + rect.height / 2);

    // Fade and collapse the whole li after sparkle
    setTimeout(() => {
      li.style.transition = 'opacity 0.3s ease, max-height 0.3s ease, padding 0.3s ease';
      li.style.overflow   = 'hidden';
      li.style.opacity    = '0';
      li.style.maxHeight  = '0';
      li.style.padding    = '0';
      setTimeout(onDone, 320);
    }, 400);
  }, 450);
}

function showBarnSparkleAndStar(startX, startY) {
  // Sparkle burst — 6 small dots fly outward
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const spark = document.createElement('div');
    spark.style.cssText = `
      position: fixed;
      left: ${startX}px; top: ${startY}px;
      width: 4px; height: 4px;
      background: #f5c842;
      border-radius: 50%;
      pointer-events: none;
      z-index: 200;
      transition: transform 0.35s ease-out, opacity 0.35s ease-out;
    `;
    document.body.appendChild(spark);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      spark.style.transform = `translate(${Math.cos(angle) * 22}px, ${Math.sin(angle) * 22}px)`;
      spark.style.opacity = '0';
    }));
    setTimeout(() => spark.remove(), 400);
  }

  // 8-bit star pops in then flies to #info-box
  setTimeout(() => {
    const star = document.createElement('div');
    star.textContent = '★';
    star.style.cssText = `
      position: fixed;
      left: ${startX}px; top: ${startY}px;
      font-family: 'Press Start 2P', monospace;
      font-size: 40px;
      color: #f5c842;
      text-shadow: 0 0 8px rgba(255,200,50,0.9);
      pointer-events: none;
      z-index: 200;
      transform: scale(0);
      transition: transform 0.2s ease-out;
    `;
    document.body.appendChild(star);

    // Pop in
    requestAnimationFrame(() => requestAnimationFrame(() => {
      star.style.transform = 'scale(1)';
    }));

    // Fly to info box
    setTimeout(() => {
      const infoBox  = document.getElementById('info-box');
      const infoRect = infoBox.getBoundingClientRect();
      const tx = infoRect.left + infoRect.width  / 2 - 7;
      const ty = infoRect.top  + infoRect.height / 2 - 7;

      star.style.transition = 'left 0.55s ease-in, top 0.55s ease-in, opacity 0.15s ease-in 0.45s, transform 0.15s ease-in 0.45s';
      star.style.left      = tx + 'px';
      star.style.top       = ty + 'px';
      star.style.opacity   = '0';
      star.style.transform = 'scale(0.3)';

      setTimeout(() => star.remove(), 750);
    }, 250);
  }, 150);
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
