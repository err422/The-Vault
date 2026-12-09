/**
 * ============================================================================
 *  QuickTasksApp.js — Vault Original Kanban & Homework Board
 * ============================================================================
 *  A focused 3-column Kanban board (To Do, In Progress, Done) built for
 *  homework sprints, side projects, and daily checklists. Supports drag-and-
 *  drop, quick column shifting, priority/subject filters, localStorage
 *  persistence, and 1-click Markdown export to VirtualFS.
 * ============================================================================
 */

import { getUiIconSvg } from '../ui/IconRegistry.js';
import soundEngine from '../core/SoundEngine.js';
import virtualFS from '../core/VirtualFS.js';
import notificationManager from '../core/NotificationManager.js';

const STORAGE_KEY = 'vault_quick_tasks_v1';

const COLUMNS = [
  { id: 'todo',  label: 'To Do',       accent: '#94a3b8' },
  { id: 'doing', label: 'In Progress', accent: '#60a5fa' },
  { id: 'done',  label: 'Done',        accent: '#34d399' }
];

const SUBJECTS = ['General', 'Math', 'Science', 'History', 'English', 'Code', 'Personal'];

const PRIORITIES = [
  { id: 'low',    label: 'Low',    color: '#94a3b8' },
  { id: 'medium', label: 'Medium', color: '#fbbf24' },
  { id: 'high',   label: 'High',   color: '#f87171' }
];

const STARTER_TASKS = [
  {
    id: 'starter-1',
    title: 'Outline thesis & gather three primary sources',
    subject: 'History',
    priority: 'high',
    due: '',
    status: 'todo',
    createdAt: Date.now() - 3600000
  },
  {
    id: 'starter-2',
    title: 'Finish graphing quadratic homework set',
    subject: 'Math',
    priority: 'medium',
    due: '',
    status: 'doing',
    createdAt: Date.now() - 1800000
  },
  {
    id: 'starter-3',
    title: 'Organize Vault desktop & install study apps',
    subject: 'Personal',
    priority: 'low',
    due: '',
    status: 'done',
    createdAt: Date.now() - 900000
  }
];

function _injectStyles() {
  if (document.getElementById('vault-quicktasks-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-quicktasks-styles';
  s.textContent = `
    .qt-root {
      height: 100%;
      display: flex;
      flex-direction: column;
      background: #09090d;
      color: #f4f4f7;
      font-family: var(--vault-font-sans, -apple-system, BlinkMacSystemFont, 'Inter', sans-serif);
      overflow: hidden;
    }
    .qt-header {
      padding: 14px 18px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      background: rgba(16, 16, 22, 0.9);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      flex-shrink: 0;
    }
    .qt-title-block {
      display: flex;
      align-items: baseline;
      gap: 12px;
    }
    .qt-title {
      margin: 0;
      font-size: 15px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #f8fafc;
    }
    .qt-stats {
      font-size: 12px;
      color: #8f8fa3;
      font-variant-numeric: tabular-nums;
    }
    .qt-toolbar {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .qt-search {
      height: 30px;
      width: 170px;
      padding: 0 10px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.04);
      color: #f4f4f7;
      font-size: 12px;
      outline: none;
    }
    .qt-search:focus {
      border-color: rgba(96, 165, 250, 0.5);
    }
    .qt-select {
      height: 30px;
      padding: 0 8px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: #14141d;
      color: #e4e4ec;
      font-size: 12px;
      outline: none;
      cursor: pointer;
    }
    .qt-btn {
      height: 30px;
      padding: 0 11px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.05);
      color: #e4e4ec;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: background 140ms ease, border-color 140ms ease;
    }
    .qt-btn:hover {
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.18);
    }
    .qt-btn--primary {
      background: #2563eb;
      border-color: rgba(96, 165, 250, 0.5);
      color: #ffffff;
    }
    .qt-btn--primary:hover {
      background: #3b82f6;
    }

    .qt-composer {
      padding: 12px 18px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      background: rgba(12, 12, 18, 0.85);
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      flex-shrink: 0;
    }
    .qt-composer-input {
      flex: 1 1 210px;
      height: 34px;
      padding: 0 12px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.04);
      color: #f8fafc;
      font-size: 13px;
      outline: none;
    }
    .qt-composer-input:focus {
      border-color: rgba(96, 165, 250, 0.55);
      background: rgba(255, 255, 255, 0.06);
    }
    .qt-composer-date {
      height: 34px;
      padding: 0 8px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: #14141d;
      color: #d4d4e0;
      font-size: 12px;
      outline: none;
    }
    .qt-composer .qt-select,
    .qt-composer .qt-btn {
      height: 34px;
    }

    .qt-board {
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: repeat(3, minmax(220px, 1fr));
      gap: 14px;
      padding: 16px 18px;
      overflow-x: auto;
      overflow-y: hidden;
    }
    @media (max-width: 720px) {
      .qt-board {
        grid-template-columns: 1fr;
        overflow-y: auto;
      }
    }
    .qt-col {
      display: flex;
      flex-direction: column;
      min-height: 0;
      background: rgba(255, 255, 255, 0.025);
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 12px;
      overflow: hidden;
      transition: border-color 140ms ease, background 140ms ease;
    }
    .qt-col.is-dragover {
      border-color: rgba(96, 165, 250, 0.55);
      background: rgba(37, 99, 235, 0.07);
    }
    .qt-col-head {
      padding: 11px 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-shrink: 0;
    }
    .qt-col-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12.5px;
      font-weight: 700;
      color: #e4e4ec;
      letter-spacing: -0.01em;
    }
    .qt-col-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
    }
    .qt-col-count {
      font-size: 11.5px;
      font-weight: 600;
      color: #7c7c92;
      font-variant-numeric: tabular-nums;
    }
    .qt-col-body {
      flex: 1;
      overflow-y: auto;
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    .qt-empty {
      padding: 24px 12px;
      text-align: center;
      font-size: 12px;
      color: #646478;
    }

    .qt-card {
      padding: 11px 12px;
      border-radius: 10px;
      background: #13131b;
      border: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      flex-direction: column;
      gap: 8px;
      cursor: grab;
      transition: border-color 140ms ease, transform 140ms ease, opacity 140ms ease;
    }
    .qt-card:hover {
      border-color: rgba(255, 255, 255, 0.16);
    }
    .qt-card.is-dragging {
      opacity: 0.45;
      cursor: grabbing;
    }
    .qt-card.is-done .qt-card-title {
      text-decoration: line-through;
      color: #7e7e94;
    }
    .qt-card-title {
      font-size: 13px;
      font-weight: 500;
      line-height: 1.4;
      color: #f4f4f7;
      word-break: break-word;
    }
    .qt-card-meta {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      color: #8f8fa3;
      flex-wrap: wrap;
    }
    .qt-prio-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .qt-card-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 6px;
      border-top: 1px solid rgba(255, 255, 255, 0.05);
    }
    .qt-card-move {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .qt-icon-btn {
      width: 24px;
      height: 24px;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      color: #8c8ca0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 120ms ease, color 120ms ease;
    }
    .qt-icon-btn:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #f4f4f7;
    }
    .qt-icon-btn--danger:hover {
      background: rgba(248, 113, 113, 0.15);
      color: #fca5a5;
    }
    .qt-icon-btn:disabled {
      opacity: 0.25;
      pointer-events: none;
    }
  `;
  document.head.appendChild(s);
}

function _loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return STARTER_TASKS.map((t) => ({ ...t }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((t) => t && typeof t.id === 'string' && typeof t.title === 'string');
  } catch {
    return STARTER_TASKS.map((t) => ({ ...t }));
  }
}

function _saveTasks(tasks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch { /* ignore quota errors */ }
}

const QuickTasksApp = {
  id: 'quick-tasks',
  name: 'Quick Tasks',
  icon: 'quick-tasks',
  category: 'Productivity',
  defaultSize: { width: 880, height: 580 },
  minSize: { width: 540, height: 420 },
  singleton: true,

  mount(containerEl) {
    _injectStyles();

    let tasks = _loadTasks();
    let searchQuery = '';
    let priorityFilter = 'all';
    let draggingId = null;

    containerEl.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'qt-root';
    containerEl.appendChild(root);

    // Header
    const header = document.createElement('header');
    header.className = 'qt-header';
    const titleBlock = document.createElement('div');
    titleBlock.className = 'qt-title-block';
    const titleEl = document.createElement('h1');
    titleEl.className = 'qt-title';
    titleEl.textContent = 'Quick Tasks';
    const statsEl = document.createElement('span');
    statsEl.className = 'qt-stats';
    titleBlock.append(titleEl, statsEl);

    const toolbar = document.createElement('div');
    toolbar.className = 'qt-toolbar';

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'qt-search';
    searchInput.placeholder = 'Filter tasks...';
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value.trim().toLowerCase();
      renderBoard();
    });

    const prioSelect = document.createElement('select');
    prioSelect.className = 'qt-select';
    prioSelect.innerHTML = `
      <option value="all">All Priorities</option>
      <option value="high">High Priority</option>
      <option value="medium">Medium Priority</option>
      <option value="low">Low Priority</option>
    `;
    prioSelect.addEventListener('change', () => {
      priorityFilter = prioSelect.value;
      renderBoard();
    });

    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'qt-btn';
    exportBtn.innerHTML = `${getUiIconSvg('file-text', { size: 13 })}<span>Save to Files</span>`;
    exportBtn.addEventListener('click', () => {
      soundEngine.playClick();
      const lines = ['# VaultOS Quick Tasks', ''];
      for (const col of COLUMNS) {
        lines.push(`## ${col.label}`);
        const colTasks = tasks.filter((t) => t.status === col.id);
        if (!colTasks.length) {
          lines.push('- (none)');
        } else {
          for (const t of colTasks) {
            const box = col.id === 'done' ? '[x]' : '[ ]';
            const meta = [t.subject, t.priority.toUpperCase(), t.due ? `due ${t.due}` : ''].filter(Boolean).join(' · ');
            lines.push(`- ${box} ${t.title} (${meta})`);
          }
        }
        lines.push('');
      }
      try {
        virtualFS.writeFile('/home/guest/Documents/tasks.md', lines.join('\n'));
        notificationManager.notify({
          title: 'Quick Tasks Exported',
          message: 'Saved board checklist to Documents/tasks.md.',
          type: 'success',
          duration: 2800
        });
      } catch (err) {
        notificationManager.notify({
          title: 'Export Failed',
          message: err?.message || 'Could not write to VirtualFS.',
          type: 'error',
          duration: 3000
        });
      }
    });

    const clearDoneBtn = document.createElement('button');
    clearDoneBtn.type = 'button';
    clearDoneBtn.className = 'qt-btn';
    clearDoneBtn.textContent = 'Clear Done';
    clearDoneBtn.addEventListener('click', () => {
      const doneCount = tasks.filter((t) => t.status === 'done').length;
      if (!doneCount) return;
      soundEngine.playClick();
      tasks = tasks.filter((t) => t.status !== 'done');
      _saveTasks(tasks);
      renderBoard();
    });

    toolbar.append(searchInput, prioSelect, exportBtn, clearDoneBtn);
    header.append(titleBlock, toolbar);

    // Composer Form
    const composer = document.createElement('form');
    composer.className = 'qt-composer';

    const taskInput = document.createElement('input');
    taskInput.type = 'text';
    taskInput.className = 'qt-composer-input';
    taskInput.placeholder = 'Add a homework assignment, study block, or task...';
    taskInput.maxLength = 140;

    const subjectInput = document.createElement('select');
    subjectInput.className = 'qt-select';
    for (const subj of SUBJECTS) {
      const opt = document.createElement('option');
      opt.value = subj;
      opt.textContent = subj;
      subjectInput.appendChild(opt);
    }

    const priorityInput = document.createElement('select');
    priorityInput.className = 'qt-select';
    for (const p of PRIORITIES) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.label;
      if (p.id === 'medium') opt.selected = true;
      priorityInput.appendChild(opt);
    }

    const dueInput = document.createElement('input');
    dueInput.type = 'date';
    dueInput.className = 'qt-composer-date';
    dueInput.title = 'Optional due date';

    const addBtn = document.createElement('button');
    addBtn.type = 'submit';
    addBtn.className = 'qt-btn qt-btn--primary';
    addBtn.innerHTML = `${getUiIconSvg('plus', { size: 13 })}<span>Add Task</span>`;

    composer.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = taskInput.value.trim();
      if (!title) return;
      soundEngine.playClick();
      tasks.unshift({
        id: 'task-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        title,
        subject: subjectInput.value || 'General',
        priority: priorityInput.value || 'medium',
        due: dueInput.value || '',
        status: 'todo',
        createdAt: Date.now()
      });
      _saveTasks(tasks);
      taskInput.value = '';
      dueInput.value = '';
      renderBoard();
      taskInput.focus();
    });

    composer.append(taskInput, subjectInput, priorityInput, dueInput, addBtn);

    // Kanban Board
    const board = document.createElement('div');
    board.className = 'qt-board';
    root.append(header, composer, board);

    const moveTask = (taskId, newStatus) => {
      const task = tasks.find((t) => t.id === taskId);
      if (!task || task.status === newStatus) return;
      task.status = newStatus;
      _saveTasks(tasks);
      soundEngine.playClick();
      renderBoard();
    };

    const deleteTask = (taskId) => {
      tasks = tasks.filter((t) => t.id !== taskId);
      _saveTasks(tasks);
      soundEngine.playClick();
      renderBoard();
    };

    const renderBoard = () => {
      const openCount = tasks.filter((t) => t.status !== 'done').length;
      const doneCount = tasks.filter((t) => t.status === 'done').length;
      statsEl.textContent = `${openCount} active · ${doneCount} completed`;
      clearDoneBtn.style.opacity = doneCount > 0 ? '1' : '0.45';

      board.innerHTML = '';

      for (let colIdx = 0; colIdx < COLUMNS.length; colIdx++) {
        const col = COLUMNS[colIdx];
        const colEl = document.createElement('section');
        colEl.className = 'qt-col';
        colEl.dataset.status = col.id;

        colEl.addEventListener('dragover', (e) => {
          e.preventDefault();
          colEl.classList.add('is-dragover');
        });
        colEl.addEventListener('dragleave', (e) => {
          if (!colEl.contains(e.relatedTarget)) {
            colEl.classList.remove('is-dragover');
          }
        });
        colEl.addEventListener('drop', (e) => {
          e.preventDefault();
          colEl.classList.remove('is-dragover');
          const id = e.dataTransfer?.getData('text/plain') || draggingId;
          if (id) moveTask(id, col.id);
        });

        const colTasks = tasks.filter((t) => {
          if (t.status !== col.id) return false;
          if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
          if (searchQuery) {
            const hay = `${t.title} ${t.subject} ${t.priority}`.toLowerCase();
            if (!hay.includes(searchQuery)) return false;
          }
          return true;
        });

        const head = document.createElement('div');
        head.className = 'qt-col-head';
        head.innerHTML = `
          <div class="qt-col-title">
            <span class="qt-col-dot" style="background:${col.accent}"></span>
            <span>${col.label}</span>
          </div>
          <span class="qt-col-count">${colTasks.length}</span>
        `;

        const body = document.createElement('div');
        body.className = 'qt-col-body';

        if (colTasks.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'qt-empty';
          empty.textContent = col.id === 'done' ? 'Completed tasks land here.' : 'No tasks in this column.';
          body.appendChild(empty);
        } else {
          for (const task of colTasks) {
            const prioMeta = PRIORITIES.find((p) => p.id === task.priority) || PRIORITIES[1];
            const card = document.createElement('article');
            card.className = 'qt-card' + (col.id === 'done' ? ' is-done' : '');
            card.draggable = true;

            card.addEventListener('dragstart', (e) => {
              draggingId = task.id;
              card.classList.add('is-dragging');
              try { e.dataTransfer?.setData('text/plain', task.id); } catch {}
            });
            card.addEventListener('dragend', () => {
              draggingId = null;
              card.classList.remove('is-dragging');
              board.querySelectorAll('.qt-col.is-dragover').forEach((c) => c.classList.remove('is-dragover'));
            });

            const cardTitle = document.createElement('div');
            cardTitle.className = 'qt-card-title';
            cardTitle.textContent = task.title;

            const cardMeta = document.createElement('div');
            cardMeta.className = 'qt-card-meta';
            const dot = document.createElement('span');
            dot.className = 'qt-prio-dot';
            dot.style.background = prioMeta.color;
            const metaText = document.createElement('span');
            const parts = [task.subject || 'General', prioMeta.label];
            if (task.due) parts.push(`Due ${task.due}`);
            metaText.textContent = parts.join(' · ');
            cardMeta.append(dot, metaText);

            const actions = document.createElement('div');
            actions.className = 'qt-card-actions';

            const moveGroup = document.createElement('div');
            moveGroup.className = 'qt-card-move';

            const prevBtn = document.createElement('button');
            prevBtn.type = 'button';
            prevBtn.className = 'qt-icon-btn';
            prevBtn.title = 'Move left';
            prevBtn.disabled = colIdx === 0;
            prevBtn.innerHTML = getUiIconSvg('arrow-left', { size: 13 });
            prevBtn.addEventListener('click', () => {
              if (colIdx > 0) moveTask(task.id, COLUMNS[colIdx - 1].id);
            });

            const nextBtn = document.createElement('button');
            nextBtn.type = 'button';
            nextBtn.className = 'qt-icon-btn';
            nextBtn.title = 'Move right';
            nextBtn.disabled = colIdx === COLUMNS.length - 1;
            nextBtn.innerHTML = getUiIconSvg('chevron-right', { size: 13 });
            nextBtn.addEventListener('click', () => {
              if (colIdx < COLUMNS.length - 1) moveTask(task.id, COLUMNS[colIdx + 1].id);
            });

            moveGroup.append(prevBtn, nextBtn);

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'qt-icon-btn qt-icon-btn--danger';
            delBtn.title = 'Delete task';
            delBtn.innerHTML = getUiIconSvg('trash', { size: 13 });
            delBtn.addEventListener('click', () => deleteTask(task.id));

            actions.append(moveGroup, delBtn);
            card.append(cardTitle, cardMeta, actions);
            body.appendChild(card);
          }
        }

        colEl.append(head, body);
        board.appendChild(colEl);
      }
    };

    renderBoard();

    return {
      unmount() {
        containerEl.innerHTML = '';
      }
    };
  }
};

export default QuickTasksApp;
