const STORAGE_KEY = "taskflow-tasks-v1";

const elements = {
  taskList: document.querySelector("#task-list"),
  taskTemplate: document.querySelector("#task-template"),
  emptyState: document.querySelector("#empty-state"),
  taskModal: document.querySelector("#task-modal"),
  taskForm: document.querySelector("#task-form"),
  modalTitle: document.querySelector("#modal-title"),
  titleInput: document.querySelector("#task-title"),
  descriptionInput: document.querySelector("#task-description"),
  priorityInput: document.querySelector("#task-priority"),
  dueDateInput: document.querySelector("#task-due-date"),
  searchInput: document.querySelector("#search-input"),
  priorityFilter: document.querySelector("#priority-filter"),
  listTitle: document.querySelector("#list-title"),
  taskSummary: document.querySelector("#task-summary"),
  toast: document.querySelector("#toast"),
  progressRing: document.querySelector("#progress-ring"),
  progressValue: document.querySelector("#progress-value"),
  progressLabel: document.querySelector("#progress-label"),
};

let tasks = loadTasks();
let activeFilter = "all";
let editingId = null;
let toastTimer;

function createInitialTasks() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);

  return [
    {
      id: crypto.randomUUID(),
      title: "Planejar reuniões da semana",
      description: "Revisar a agenda e preparar os tópicos.",
      priority: "high",
      dueDate: tomorrow.toISOString().slice(0, 10),
      completed: false,
      createdAt: Date.now(),
    },
    {
      id: crypto.randomUUID(),
      title: "Revisar documentação do projeto",
      description: "Atualizar os principais fluxos e decisões.",
      priority: "medium",
      dueDate: nextWeek.toISOString().slice(0, 10),
      completed: false,
      createdAt: Date.now() - 1000,
    },
  ];
}

function loadTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) return JSON.parse(saved);
  } catch (error) {
    console.warn("Não foi possível carregar as tarefas.", error);
  }
  const initialTasks = createInitialTasks();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initialTasks));
  return initialTasks;
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function formatDate(dateString) {
  if (!dateString) return "";
  const date = new Date(`${dateString}T00:00:00`);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
  }).format(date);
}

function isOverdue(task) {
  if (!task.dueDate || task.completed) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(`${task.dueDate}T00:00:00`) < today;
}

function priorityLabel(priority) {
  return { high: "Alta", medium: "Média", low: "Baixa" }[priority];
}

function getFilteredTasks() {
  const search = elements.searchInput.value.trim().toLowerCase();
  const priority = elements.priorityFilter.value;

  return tasks.filter((task) => {
    const matchesStatus =
      activeFilter === "all" ||
      (activeFilter === "completed" && task.completed) ||
      (activeFilter === "pending" && !task.completed);
    const matchesSearch =
      !search ||
      task.title.toLowerCase().includes(search) ||
      (task.description || "").toLowerCase().includes(search);
    const matchesPriority = priority === "all" || task.priority === priority;
    return matchesStatus && matchesSearch && matchesPriority;
  });
}

function render() {
  const filteredTasks = getFilteredTasks();
  elements.taskList.replaceChildren();

  filteredTasks.forEach((task) => {
    const fragment = elements.taskTemplate.content.cloneNode(true);
    const card = fragment.querySelector(".task-card");
    card.dataset.id = task.id;
    card.classList.toggle("completed", task.completed);

    const check = fragment.querySelector(".task-check");
    check.checked = task.completed;
    check.setAttribute(
      "aria-label",
      task.completed ? `Reabrir ${task.title}` : `Concluir ${task.title}`,
    );

    fragment.querySelector(".task-title").textContent = task.title;
    fragment.querySelector(".task-description").textContent = task.description || "";

    const badge = fragment.querySelector(".priority-badge");
    badge.textContent = priorityLabel(task.priority);
    badge.classList.add(task.priority);

    const dueDate = fragment.querySelector(".due-date");
    if (task.dueDate) {
      dueDate.textContent = isOverdue(task)
        ? `Atrasada · ${formatDate(task.dueDate)}`
        : `Prazo · ${formatDate(task.dueDate)}`;
      dueDate.classList.toggle("overdue", isOverdue(task));
    } else {
      dueDate.textContent = "Sem prazo";
    }

    elements.taskList.appendChild(fragment);
  });

  const titleMap = {
    all: "Todas as tarefas",
    pending: "Tarefas pendentes",
    completed: "Tarefas concluídas",
  };
  elements.listTitle.textContent = titleMap[activeFilter];
  elements.taskSummary.textContent =
    `${filteredTasks.length} ${filteredTasks.length === 1 ? "tarefa" : "tarefas"}`;
  elements.emptyState.hidden = filteredTasks.length !== 0;
  updateCounts();
}

function updateCounts() {
  const completed = tasks.filter((task) => task.completed).length;
  const pending = tasks.length - completed;
  document.querySelector("#count-all").textContent = tasks.length;
  document.querySelector("#count-pending").textContent = pending;
  document.querySelector("#count-completed").textContent = completed;

  const percentage = tasks.length
    ? Math.round((completed / tasks.length) * 100)
    : 0;
  elements.progressValue.textContent = `${percentage}%`;
  elements.progressRing.style.setProperty("--progress", `${percentage}%`);
  elements.progressLabel.textContent = tasks.length
    ? `${completed} de ${tasks.length} concluídas`
    : "Nenhuma tarefa";
}

function openModal(task = null) {
  editingId = task?.id || null;
  elements.modalTitle.textContent = task ? "Editar tarefa" : "Nova tarefa";
  elements.titleInput.value = task?.title || "";
  elements.descriptionInput.value = task?.description || "";
  elements.priorityInput.value = task?.priority || "medium";
  elements.dueDateInput.value = task?.dueDate || "";
  elements.taskModal.showModal();
  requestAnimationFrame(() => elements.titleInput.focus());
}

function closeModal() {
  elements.taskModal.close();
  elements.taskForm.reset();
  editingId = null;
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.toast.classList.remove("visible"), 2200);
}

document.querySelector("#open-task-modal").addEventListener("click", () => openModal());
document.querySelector("#close-task-modal").addEventListener("click", closeModal);
document.querySelector("#cancel-task-modal").addEventListener("click", closeModal);

elements.taskModal.addEventListener("click", (event) => {
  if (event.target === elements.taskModal) closeModal();
});

elements.taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = elements.titleInput.value.trim();
  if (!title) {
    elements.titleInput.focus();
    return;
  }

  if (editingId) {
    tasks = tasks.map((task) =>
      task.id === editingId
        ? {
            ...task,
            title,
            description: elements.descriptionInput.value.trim(),
            priority: elements.priorityInput.value,
            dueDate: elements.dueDateInput.value,
          }
        : task,
    );
    showToast("Tarefa atualizada");
  } else {
    tasks.unshift({
      id: crypto.randomUUID(),
      title,
      description: elements.descriptionInput.value.trim(),
      priority: elements.priorityInput.value,
      dueDate: elements.dueDateInput.value,
      completed: false,
      createdAt: Date.now(),
    });
    showToast("Tarefa adicionada");
  }

  saveTasks();
  closeModal();
  render();
});

document.querySelectorAll(".filter-button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelector(".filter-button.active")?.classList.remove("active");
    button.classList.add("active");
    activeFilter = button.dataset.filter;
    render();
  });
});

elements.searchInput.addEventListener("input", render);
elements.priorityFilter.addEventListener("change", render);

elements.taskList.addEventListener("click", (event) => {
  const card = event.target.closest(".task-card");
  if (!card) return;
  const taskId = card.dataset.id;

  if (event.target.closest(".task-check")) {
    tasks = tasks.map((task) =>
      task.id === taskId ? { ...task, completed: !task.completed } : task,
    );
    saveTasks();
    render();
  }

  if (event.target.closest(".edit-task")) {
    openModal(tasks.find((task) => task.id === taskId));
  }

  if (event.target.closest(".delete-task")) {
    const task = tasks.find((item) => item.id === taskId);
    if (!task || !window.confirm(`Excluir "${task.title}"?`)) return;
    tasks = tasks.filter((item) => item.id !== taskId);
    saveTasks();
    render();
    showToast("Tarefa excluída");
  }
});

const today = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "2-digit",
  month: "long",
}).format(new Date());
document.querySelector("#today").textContent =
  today.charAt(0).toUpperCase() + today.slice(1);

render();
