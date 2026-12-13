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
const QT_SELECT_BASE =
  'qt-select px-[8px] rounded-[7px] border border-solid border-[rgba(255,255,255,0.1)] bg-[#14141d] text-[#e4e4ec] text-[12px] outline-none cursor-pointer';
const QT_BTN_BASE =
  'qt-btn px-[11px] rounded-[7px] border border-solid border-[rgba(255,255,255,0.1)] bg-[rgba(255,255,255,0.05)] text-[#e4e4ec] text-[12px] font-semibold cursor-pointer inline-flex items-center gap-[6px] [transition:background_140ms_ease,border-color_140ms_ease] hover:bg-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.18)]';
const QT_BTN_PRIMARY_CLASS =
  'qt-btn qt-btn--primary h-[34px] px-[11px] rounded-[7px] border border-solid border-[rgba(96,165,250,0.5)] bg-[#2563eb] text-white text-[12px] font-semibold cursor-pointer inline-flex items-center gap-[6px] [transition:background_140ms_ease,border-color_140ms_ease] hover:bg-[#3b82f6]';
const QT_ICON_BTN_CLASS =
  'qt-icon-btn w-[24px] h-[24px] rounded-[6px] border border-solid border-transparent bg-transparent text-[#8c8ca0] inline-flex items-center justify-center cursor-pointer [transition:background_120ms_ease,color_120ms_ease] hover:bg-[rgba(255,255,255,0.08)] hover:text-[#f4f4f7] disabled:opacity-25 disabled:pointer-events-none';
const QT_ICON_BTN_DANGER_CLASS =
  'qt-icon-btn qt-icon-btn--danger w-[24px] h-[24px] rounded-[6px] border border-solid border-transparent bg-transparent text-[#8c8ca0] inline-flex items-center justify-center cursor-pointer [transition:background_120ms_ease,color_120ms_ease] hover:bg-[rgba(248,113,113,0.15)] hover:text-[#fca5a5] disabled:opacity-25 disabled:pointer-events-none';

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
  /* Styles imported statically via CSS module */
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
    root.className = 'qt-root h-full flex flex-col bg-[#09090d] text-[#f4f4f7] font-sans overflow-hidden';
    containerEl.appendChild(root);

    // Header
    const header = document.createElement('header');
    header.className = 'qt-header py-[14px] px-[18px] border-b border-solid border-[rgba(255,255,255,0.08)] bg-[rgba(16,16,22,0.9)] flex items-center justify-between gap-[12px] flex-wrap shrink-0';
    const titleBlock = document.createElement('div');
    titleBlock.className = 'qt-title-block flex items-baseline gap-[12px]';
    const titleEl = document.createElement('h1');
    titleEl.className = 'qt-title m-0 text-[15px] font-bold tracking-[-0.02em] text-[#f8fafc]';
    titleEl.textContent = 'Quick Tasks';
    const statsEl = document.createElement('span');
    statsEl.className = 'qt-stats text-[12px] text-[#8f8fa3] tabular-nums';
    titleBlock.append(titleEl, statsEl);

    const toolbar = document.createElement('div');
    toolbar.className = 'qt-toolbar flex items-center gap-[8px] flex-wrap';

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'qt-search h-[30px] w-[170px] px-[10px] rounded-[7px] border border-solid border-[rgba(255,255,255,0.1)] bg-[rgba(255,255,255,0.04)] text-[#f4f4f7] text-[12px] outline-none focus:border-[rgba(96,165,250,0.5)]';
    searchInput.placeholder = 'Filter tasks...';
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value.trim().toLowerCase();
      renderBoard();
    });

    const prioSelect = document.createElement('select');
    prioSelect.className = `${QT_SELECT_BASE} h-[30px]`;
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
    exportBtn.className = `${QT_BTN_BASE} h-[30px]`;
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
    clearDoneBtn.className = `${QT_BTN_BASE} h-[30px]`;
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
    composer.className = 'qt-composer py-[12px] px-[18px] border-b border-solid border-[rgba(255,255,255,0.06)] bg-[rgba(12,12,18,0.85)] flex items-center gap-[8px] flex-wrap shrink-0';

    const taskInput = document.createElement('input');
    taskInput.type = 'text';
    taskInput.className = 'qt-composer-input flex-[1_1_210px] h-[34px] px-[12px] rounded-[8px] border border-solid border-[rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.04)] text-[#f8fafc] text-[13px] outline-none focus:border-[rgba(96,165,250,0.55)] focus:bg-[rgba(255,255,255,0.06)]';
    taskInput.placeholder = 'Add a homework assignment, study block, or task...';
    taskInput.maxLength = 140;

    const subjectInput = document.createElement('select');
    subjectInput.className = `${QT_SELECT_BASE} h-[34px]`;
    for (const subj of SUBJECTS) {
      const opt = document.createElement('option');
      opt.value = subj;
      opt.textContent = subj;
      subjectInput.appendChild(opt);
    }

    const priorityInput = document.createElement('select');
    priorityInput.className = `${QT_SELECT_BASE} h-[34px]`;
    for (const p of PRIORITIES) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.label;
      if (p.id === 'medium') opt.selected = true;
      priorityInput.appendChild(opt);
    }

    const dueInput = document.createElement('input');
    dueInput.type = 'date';
    dueInput.className = 'qt-composer-date h-[34px] px-[8px] rounded-[8px] border border-solid border-[rgba(255,255,255,0.1)] bg-[#14141d] text-[#d4d4e0] text-[12px] outline-none';
    dueInput.title = 'Optional due date';

    const addBtn = document.createElement('button');
    addBtn.type = 'submit';
    addBtn.className = QT_BTN_PRIMARY_CLASS;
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
    board.className = 'qt-board flex-1 min-h-0 grid grid-cols-[repeat(3,minmax(220px,1fr))] max-[720px]:grid-cols-1 gap-[14px] py-[16px] px-[18px] overflow-x-auto overflow-y-hidden max-[720px]:overflow-y-auto';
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
        colEl.className = 'qt-col flex flex-col min-h-0 bg-[rgba(255,255,255,0.025)] border border-solid border-[rgba(255,255,255,0.07)] rounded-[12px] overflow-hidden [transition:border-color_140ms_ease,background_140ms_ease] [&.is-dragover]:border-[rgba(96,165,250,0.55)] [&.is-dragover]:bg-[rgba(37,99,235,0.07)]';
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
        head.className = 'qt-col-head py-[11px] px-[14px] border-b border-solid border-[rgba(255,255,255,0.06)] flex items-center justify-between shrink-0';
        head.innerHTML = `
          <div class="qt-col-title flex items-center gap-[8px] text-[12.5px] font-bold text-[#e4e4ec] tracking-[-0.01em]">
            <span class="qt-col-dot w-[7px] h-[7px] rounded-full" style="background:${col.accent}"></span>
            <span>${col.label}</span>
          </div>
          <span class="qt-col-count text-[11.5px] font-semibold text-[#7c7c92] tabular-nums">${colTasks.length}</span>
        `;

        const body = document.createElement('div');
        body.className = 'qt-col-body flex-1 overflow-y-auto p-[10px] flex flex-col gap-[9px]';

        if (colTasks.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'qt-empty py-[24px] px-[12px] text-center text-[12px] text-[#646478]';
          empty.textContent = col.id === 'done' ? 'Completed tasks land here.' : 'No tasks in this column.';
          body.appendChild(empty);
        } else {
          for (const task of colTasks) {
            const prioMeta = PRIORITIES.find((p) => p.id === task.priority) || PRIORITIES[1];
            const card = document.createElement('article');
            card.className = 'qt-card group/card py-[11px] px-[12px] rounded-[10px] bg-[#13131b] border border-solid border-[rgba(255,255,255,0.08)] flex flex-col gap-[8px] cursor-grab [transition:border-color_140ms_ease,transform_140ms_ease,opacity_140ms_ease] hover:border-[rgba(255,255,255,0.16)] [&.is-dragging]:opacity-[0.45] [&.is-dragging]:cursor-grabbing' + (col.id === 'done' ? ' is-done' : '');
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
            cardTitle.className = 'qt-card-title text-[13px] font-medium leading-[1.4] text-[#f4f4f7] break-words group-[.is-done]/card:line-through group-[.is-done]/card:text-[#7e7e94]';
            cardTitle.textContent = task.title;

            const cardMeta = document.createElement('div');
            cardMeta.className = 'qt-card-meta flex items-center gap-[6px] text-[11px] text-[#8f8fa3] flex-wrap';
            const dot = document.createElement('span');
            dot.className = 'qt-prio-dot w-[6px] h-[6px] rounded-full shrink-0';
            dot.style.background = prioMeta.color;
            const metaText = document.createElement('span');
            const parts = [task.subject || 'General', prioMeta.label];
            if (task.due) parts.push(`Due ${task.due}`);
            metaText.textContent = parts.join(' · ');
            cardMeta.append(dot, metaText);

            const actions = document.createElement('div');
            actions.className = 'qt-card-actions flex items-center justify-between pt-[6px] border-t border-solid border-[rgba(255,255,255,0.05)]';

            const moveGroup = document.createElement('div');
            moveGroup.className = 'qt-card-move flex items-center gap-[4px]';

            const prevBtn = document.createElement('button');
            prevBtn.type = 'button';
            prevBtn.className = QT_ICON_BTN_CLASS;
            prevBtn.title = 'Move left';
            prevBtn.disabled = colIdx === 0;
            prevBtn.innerHTML = getUiIconSvg('arrow-left', { size: 13 });
            prevBtn.addEventListener('click', () => {
              if (colIdx > 0) moveTask(task.id, COLUMNS[colIdx - 1].id);
            });

            const nextBtn = document.createElement('button');
            nextBtn.type = 'button';
            nextBtn.className = QT_ICON_BTN_CLASS;
            nextBtn.title = 'Move right';
            nextBtn.disabled = colIdx === COLUMNS.length - 1;
            nextBtn.innerHTML = getUiIconSvg('chevron-right', { size: 13 });
            nextBtn.addEventListener('click', () => {
              if (colIdx < COLUMNS.length - 1) moveTask(task.id, COLUMNS[colIdx + 1].id);
            });

            moveGroup.append(prevBtn, nextBtn);

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = QT_ICON_BTN_DANGER_CLASS;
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
