const habitInput = document.getElementById("habitInput");
const addBtn = document.getElementById("addBtn");
const habitList = document.getElementById("habitList");
const exportBtn = document.getElementById("exportBtn");
const importBtn = document.getElementById("importBtn");
const importFile = document.getElementById("importFile");

const editModal = document.getElementById("editModal");
const editInput = document.getElementById("editInput");
const saveEdit = document.getElementById("saveEdit");
const cancelEdit = document.getElementById("cancelEdit");

let habits = JSON.parse(localStorage.getItem("habits")) || [];
let editingId = null;
let consistencyChart = null;

function saveHabits() {
  localStorage.setItem("habits", JSON.stringify(habits));
}

function todayString(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function isYesterday(dateStr) {
  return dateStr === todayString(-1);
}

function renderHabits() {
  habitList.innerHTML = "";

  if (habits.length === 0) {
    habitList.innerHTML = '<div class="empty">No habits yet — add one to begin.</div>';
    return;
  }

  habits.forEach((habit) => {
    const habitDiv = document.createElement("div");
    habitDiv.className = "habit";

    if (habit.completed) habitDiv.classList.add("completed");

    const name = document.createElement("div");
    name.className = "habit-left";
    name.innerHTML = `<span class="habit-name">${escapeHtml(habit.name)}</span>`;

    const meta = document.createElement("div");
    meta.className = "habit-meta";
    meta.innerHTML = `<small>Streak: <strong>${habit.streak || 0}</strong></small>`;
    name.appendChild(meta);

    const controls = document.createElement("div");
    controls.className = "habit-controls";

    const completeBtn = document.createElement("button");
    completeBtn.className = "complete-btn";
    completeBtn.textContent = habit.completed ? "Done" : "Complete";
    completeBtn.setAttribute("aria-label", `${habit.completed ? 'Mark as not done' : 'Mark as done'}: ${habit.name}`);

    const editBtn = document.createElement("button");
    editBtn.className = "edit-btn";
    editBtn.textContent = "Edit";
    editBtn.setAttribute("aria-label", `Edit ${habit.name}`);

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.setAttribute("aria-label", `Delete ${habit.name}`);

    controls.appendChild(completeBtn);
    controls.appendChild(editBtn);
    controls.appendChild(deleteBtn);

    habitDiv.appendChild(name);
    habitDiv.appendChild(controls);

    // events
    completeBtn.addEventListener("click", () => toggleComplete(habit.id));
    editBtn.addEventListener("click", () => openEditModal(habit.id));
    deleteBtn.addEventListener("click", () => deleteHabit(habit.id));

    habitList.appendChild(habitDiv);
  });
}

function escapeHtml(unsafe) {
  return unsafe.replace(/[&<>"']/g, function (m) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#039;"})[m]; });
}

function addHabit(name) {
  const trimmed = name.trim();
  if (!trimmed) return;

  const newHabit = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2,8),
    name: trimmed,
    createdAt: todayString(),
    completed: false,
    streak: 0,
    lastCompleted: null,
    history: []
  };

  habits.unshift(newHabit);
  saveHabits();
  renderHabits();
}

function toggleComplete(id) {
  const h = habits.find(x => x.id === id);
  if (!h) return;

  const wasCompleted = h.completed;
  const today = todayString();

  if (!wasCompleted) {
    // marking done
    if (h.lastCompleted && isYesterday(h.lastCompleted)) {
      h.streak = (h.streak || 0) + 1;
    } else if (h.lastCompleted === today) {
      // already completed today, nothing
    } else {
      h.streak = 1;
    }
    h.lastCompleted = today;
    h.completed = true;
    if (!h.history) h.history = [];
    if (!h.history.includes(today)) h.history.push(today);
  } else {
    // marking undone for today
    h.completed = false;
    // keep lastCompleted as-is; streak remains
    if (h.history) {
      const idx = h.history.indexOf(today);
      if (idx !== -1) h.history.splice(idx, 1);
    }
  }

  saveHabits();
  renderHabits();
}

function openEditModal(id) {
  const h = habits.find(x => x.id === id);
  if (!h) return;
  editingId = id;
  editInput.value = h.name;
  editModal.style.display = "block";
  editModal.setAttribute('aria-hidden', 'false');
  editInput.focus();
}

function closeEditModal() {
  editingId = null;
  editModal.style.display = "none";
  editModal.setAttribute('aria-hidden', 'true');
}

saveEdit.addEventListener('click', () => {
  const val = editInput.value.trim();
  if (!val) return;
  const h = habits.find(x => x.id === editingId);
  if (!h) return closeEditModal();
  h.name = val;
  saveHabits();
  closeEditModal();
  renderHabits();
});

cancelEdit.addEventListener('click', () => closeEditModal());

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeEditModal();
});

function deleteHabit(id) {
  const h = habits.find(x => x.id === id);
  if (!h) return;
  if (!confirm(`Delete habit "${h.name}"? This cannot be undone.`)) return;
  habits = habits.filter(x => x.id !== id);
  saveHabits();
  renderHabits();
}

addBtn.addEventListener("click", () => {
  addHabit(habitInput.value);
  habitInput.value = "";
  habitInput.focus();
});

habitInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    addHabit(habitInput.value);
    habitInput.value = '';
  }
});

exportBtn.addEventListener('click', () => {
  const data = JSON.stringify({ exportedAt: new Date().toISOString(), habits }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `habits-export-${todayString()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

importBtn.addEventListener('click', () => importFile.click());

importFile.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const imported = Array.isArray(parsed.habits) ? parsed.habits : (Array.isArray(parsed) ? parsed : null);
      if (!imported) throw new Error('No habit array found');
      if (!confirm('Import will replace your current habits. Continue?')) return;
      habits = imported.map(h => ({
        id: h.id || (Date.now().toString(36) + Math.random().toString(36).slice(2,8)),
        name: h.name || 'Untitled',
        createdAt: h.createdAt || todayString(),
        completed: !!h.completed,
        streak: h.streak || 0,
        lastCompleted: h.lastCompleted || null,
        history: Array.isArray(h.history) ? h.history : (h.lastCompleted ? [h.lastCompleted] : [])
      }));
      saveHabits();
      renderHabits();
      importFile.value = null;
    } catch (err) {
      alert('Failed to import habits: ' + err.message);
    }
  };
  reader.readAsText(file);
});

renderHabits();

// Chart utilities
function getDailyCompletionRates(days = 14) {
  const labels = [];
  const data = [];
  const total = habits.length || 0;

  for (let i = days - 1; i >= 0; i--) {
    const day = todayString(-i);
    labels.push(day);
    if (total === 0) {
      data.push(0);
      continue;
    }
    let count = 0;
    habits.forEach(h => { if (h.history && h.history.includes(day)) count++; });
    data.push(Math.round((count / total) * 100));
  }

  return { labels, data };
}

function initOrUpdateChart() {
  const { labels, data } = getDailyCompletionRates(14);
  const ctx = document.getElementById('graphCanvas');
  if (!ctx) return;

  if (consistencyChart) {
    consistencyChart.data.labels = labels;
    consistencyChart.data.datasets[0].data = data;
    consistencyChart.update();
    return;
  }

  consistencyChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Completion %',
        data,
        fill: true,
        backgroundColor: 'rgba(34,197,94,0.12)',
        borderColor: '#22c55e',
        tension: 0.3,
        pointRadius: 3
      }]
    },
    options: {
      responsive: true,
      scales: { y: { beginAtZero: true, max: 100 } }
    }
  });
}

// Wire up graph modal
const viewGraph = document.getElementById('viewGraph');
const graphModal = document.getElementById('graphModal');
const closeGraph = document.getElementById('closeGraph');

viewGraph.addEventListener('click', () => {
  graphModal.style.display = 'flex';
  graphModal.setAttribute('aria-hidden', 'false');
  setTimeout(initOrUpdateChart, 50);
});

closeGraph.addEventListener('click', () => {
  graphModal.style.display = 'none';
  graphModal.setAttribute('aria-hidden', 'true');
});

// update preview chart in page (small canvas)
function updatePreviewChart() {
  const preview = document.getElementById('consistencyChart');
  if (!preview) return;
  const { labels, data } = getDailyCompletionRates(14);
  // draw minimal sparkline manually on canvas
  const ctx = preview.getContext('2d');
  const w = preview.width = preview.clientWidth || 300;
  const h = preview.height = 80;
  ctx.clearRect(0,0,w,h);
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  data.forEach((v,i)=>{
    const x = (i/(data.length-1))*(w-10)+5;
    const y = h - (v/100)*(h-10) -5;
    if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  });
  ctx.stroke();
}

// ensure charts update when data changes
const originalSave = saveHabits;
saveHabits = function() { originalSave(); updatePreviewChart(); initOrUpdateChart(); };

// initial preview
updatePreviewChart();