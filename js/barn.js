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
let barnTasks = JSON.parse(localStorage.getItem('barnTasks') || '[]');

// --- Save tasks back to localStorage ---
function saveBarnTasks() {
  localStorage.setItem('barnTasks', JSON.stringify(barnTasks));
}

// --- Calculate the next occurrence timestamp for a recurring task ---
//   daily   → next midnight (0:00 tomorrow)
//   weekly  → 0:00 seven days from now
//   monthly → 0:00 on the same date next month
function calcNextOccurrence(recurrence) {
  const now = new Date();
  const y   = now.getFullYear();
  const mo  = now.getMonth();
  const d   = now.getDate();
  if (recurrence === 'daily')   return new Date(y, mo, d + 1,  0, 0, 0, 0).getTime();
  if (recurrence === 'weekly')  return new Date(y, mo, d + 7,  0, 0, 0, 0).getTime();
  if (recurrence === 'monthly') return new Date(y, mo + 1, d,  0, 0, 0, 0).getTime();
  return null;
}

// --- Reset any recurring tasks whose nextOccurrence time has passed ---
function checkRecurringTasks() {
  const now = Date.now();
  let changed = false;
  barnTasks.forEach(task => {
    if (task.done && task.recurrence && task.nextOccurrence && now >= task.nextOccurrence) {
      task.done = false;
      task.nextOccurrence = null;
      changed = true;
    }
  });
  if (changed) saveBarnTasks();
}

// --- Build the HTML for the task list inside the modal ---
function buildTaskListHTML() {
  const activeTasks = barnTasks.filter(t => !t.done);

  if (activeTasks.length === 0) {
    return '<p style="color:#7a6050; font-size:12px; font-family:sans-serif; margin-top:10px;">No learning tasks yet.</p>';
  }

  const items = activeTasks.map(task => {
    const badge = task.recurrence
      ? `<span style="font-size:7px; font-family:'Press Start 2P',monospace; color:#c8a87a; margin-left:8px; white-space:nowrap;">↺ ${task.recurrence}</span>`
      : '';
    return `
    <li data-id="${task.id}">
      <input type="checkbox" class="task-check" data-id="${task.id}">
      <span>${task.text}${badge}</span>
    </li>`;
  }).join('');

  return `<ul class="task-list">${items}</ul>`;
}

// --- Open the barn modal ---
function openBarnModal() {
  UI.show({
    title: '📚 Learning Tasks',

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

      <label class="modal-label">Frequency:</label>
      <div class="time-options" style="margin-top:6px;">
        <button class="time-btn selected" id="barn-type-onetime">One-time only</button>
        <button class="time-btn" id="barn-type-recurring">Recurring</button>
      </div>

      <div id="barn-recur-options" style="display:none; margin-top:-30px;">
        <div class="time-options">
          <button class="time-btn" data-recur="daily">Daily</button>
          <button class="time-btn" data-recur="weekly">Weekly</button>
          <button class="time-btn" data-recur="monthly">Monthly</button>
        </div>
      </div>

      <div class="modal-actions">
        <button class="btn-confirm" id="barn-add-btn">Add Task</button>
        <button class="btn-cancel"  id="barn-close-btn">Close</button>
      </div>
    `,

    onOpen() {
      // Inject the ? help button into the modal box corner
      const modalBox = document.getElementById('modal-box');
      const helpBtn  = document.createElement('button');
      helpBtn.className = 'modal-help-btn';
      helpBtn.setAttribute('aria-label', 'What are learning tasks?');
      helpBtn.textContent = '?';
      const tooltip = document.createElement('div');
      tooltip.className = 'modal-tooltip';
      tooltip.innerHTML =
        'Learning tasks are for things you\'re studying or want to keep on your radar — not urgent, but worth tracking.<br><br>' +
        'Check off a task when you\'re done with it for the day. You can revisit completed tasks later in the history log (coming soon).<br><br>' +
        'Set a frequency so the task reappears automatically:<br>' +
        '↺ Daily — shows up again every morning<br>' +
        '↺ Weekly — comes back 7 days after you check it off<br>' +
        '↺ Monthly — returns on the same date next month';
      helpBtn.appendChild(tooltip);
      modalBox.appendChild(helpBtn);

      let selectedRecurrence = null; // null = one-time only

      const oneTimeBtn   = document.getElementById('barn-type-onetime');
      const recurringBtn = document.getElementById('barn-type-recurring');
      const recurOptions = document.getElementById('barn-recur-options');

      // Toggle between One-time and Recurring
      oneTimeBtn.addEventListener('click', () => {
        oneTimeBtn.classList.add('selected');
        recurringBtn.classList.remove('selected');
        recurOptions.style.display = 'none';
        selectedRecurrence = null;
      });

      recurringBtn.addEventListener('click', () => {
        recurringBtn.classList.add('selected');
        oneTimeBtn.classList.remove('selected');
        recurOptions.style.display = '';
      });

      // Select daily / weekly / monthly
      document.querySelectorAll('[data-recur]').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('[data-recur]').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          selectedRecurrence = btn.dataset.recur;
        });
      });

      // Add task on button click
      document.getElementById('barn-add-btn').addEventListener('click', () => addBarnTask(selectedRecurrence));

      // Also allow pressing Enter in the input field to add
      document.getElementById('barn-task-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') addBarnTask(selectedRecurrence);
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
            task.nextOccurrence = null;
            saveBarnTasks();
            updateBarnLight();
            openBarnModal();
            return;
          }

          // Checking — play animation first
          const li   = e.target.closest('li');
          const span = li.querySelector('span');
          animateBarnTaskDone(li, span, () => {
            task.done = true;
            // For recurring tasks, schedule when they'll reappear
            if (task.recurrence) {
              task.nextOccurrence = calcNextOccurrence(task.recurrence);
            }
            saveBarnTasks();
            updateBarnLight();
            onBarnTaskCompleted(task);
            addHistoryEntry('barn', task.text);
            openBarnModal();
          });
        });
      });
    }
  });
}

// --- Add a new task ---
function addBarnTask(recurrence = null) {
  const input = document.getElementById('barn-task-input');
  const text  = input.value.trim();

  if (!text) return;

  barnTasks.push({ id: Date.now(), text, done: false, recurrence, nextOccurrence: null });
  saveBarnTasks();
  updateBarnLight();
  onBarnTaskCreated(text, recurrence);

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

// --- Barn window light: 4 glass panes matched to pixel analysis of barn-3D.png ---
// Native pane regions (704×778px image → 158×175px CSS):
//   vertical frame x=323-338, horizontal frame y=317-337
const _BARN_PANES = [
  { id: 'barn-pane-tl', left: 67, top: 63, width: 5, height: 8 },
  { id: 'barn-pane-tr', left: 76, top: 63, width: 5, height: 8 },
  { id: 'barn-pane-bl', left: 67, top: 76, width: 5, height: 6 },
  { id: 'barn-pane-br', left: 76, top: 76, width: 5, height: 6 },
];

function updateBarnLight() {
  const hasActive = barnTasks.some(t => !t.done);
  _BARN_PANES.forEach(p => {
    const el = document.getElementById(p.id);
    if (el) el.style.display = hasActive ? '' : 'none';
  });
}

// Create the 4 pane overlay divs inside the barn div
const _barnDiv = document.getElementById('barn');
_BARN_PANES.forEach(p => {
  const el = document.createElement('div');
  el.id = p.id;
  el.className = 'barn-pane';
  el.style.cssText = `left:${p.left}px;top:${p.top}px;width:${p.width}px;height:${p.height}px;display:none;`;
  _barnDiv.appendChild(el);
});

// --- Wire up the barn click ---
const barnEl = document.getElementById('barn');

barnEl.addEventListener('click', () => {
  if (window.hasDragged) return;
  if (window.obActive) return;
  openBarnModal();
});

// --- Check recurring tasks on load, then every minute ---
checkRecurringTasks();
updateBarnLight();
setInterval(() => { checkRecurringTasks(); updateBarnLight(); }, 60000);
