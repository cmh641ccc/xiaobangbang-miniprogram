import {
  CATEGORIES,
  MIN_CREDIT_TO_ACCEPT,
  STATUS_TEXT,
  actions,
  getTask,
  getUser,
  loadState,
  resetDemo,
  saveState,
} from './store.js';

const PAGE_SIZE = 6;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const state = loadState();
const ui = {
  keyword: '',
  category: '全部',
  status: 'all',
  onlyMine: false,
  page: 1,
};

const els = {
  userSelect: $('#userSelect'),
  balance: $('#balance'),
  credit: $('#credit'),
  walletBtn: $('#walletBtn'),
  publishBtn: $('#publishBtn'),
  searchInput: $('#searchInput'),
  clearSearch: $('#clearSearch'),
  categoryChips: $('#categoryChips'),
  statusSelect: $('#statusSelect'),
  mineToggle: $('#mineToggle'),
  resultCount: $('#resultCount'),
  listHint: $('#listHint'),
  taskGrid: $('#taskGrid'),
  pagination: $('#pagination'),
  resetBtn: $('#resetBtn'),
  publishModal: $('#publishModal'),
  publishForm: $('#publishForm'),
  publishError: $('#publishError'),
  detailModal: $('#detailModal'),
  detailBody: $('#detailBody'),
  walletModal: $('#walletModal'),
  walletBody: $('#walletBody'),
  toast: $('#toast'),
};

let toastTimer = null;

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (ch) => {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
  });
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function shortTime(value) {
  if (!value) return '—';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return String(value);
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}`;
}

function localInputValue(date) {
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

function currentUser() {
  return getUser(state, state.currentUserId);
}

function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2400);
}

function statusBadge(status) {
  return `<span class="badge ${status}">${STATUS_TEXT[status] || status}</span>`;
}

function taskCard(task) {
  const publisher = getUser(state, task.publisherId);
  const selfTags = [];
  if (task.publisherId === state.currentUserId) selfTags.push('<span class="self-tag">我发布的</span>');
  if (task.accepterId === state.currentUserId) selfTags.push('<span class="self-tag">我接的</span>');

  return `
    <article class="task-card">
      <div class="card-top">
        <div class="tag-row">
          <span class="tag cat">${escapeHtml(task.category)}</span>
          ${selfTags.join('')}
        </div>
        ${statusBadge(task.status)}
      </div>
      <h3>${escapeHtml(task.title)}</h3>
      <p class="task-desc">${escapeHtml(task.content)}</p>
      <div class="meta">
        <span>悬赏 <strong>${task.reward}</strong> 币</span>
        <span>截止 ${shortTime(task.deadline)}</span>
        <span>${escapeHtml(task.address || '地点待定')}</span>
      </div>
      <div class="card-footer">
        <span class="publisher">
          <span class="avatar">${escapeHtml((publisher?.name || '?').slice(0, 1))}</span>
          <span>${escapeHtml(publisher?.name || '未知')} · 信用 ${publisher?.credit ?? 0}</span>
        </span>
        <button class="btn btn-outline btn-sm" type="button" data-action="detail" data-id="${task.id}">
          查看详情
        </button>
      </div>
    </article>
  `;
}

function filteredTasks() {
  const keyword = ui.keyword.trim().toLowerCase();
  const current = state.currentUserId;

  return state.tasks
    .filter((task) => {
      if (ui.category !== '全部' && task.category !== ui.category) return false;
      if (ui.status !== 'all' && task.status !== ui.status) return false;
      if (ui.onlyMine && task.publisherId !== current && task.accepterId !== current) return false;
      if (!keyword) return true;
      return [task.title, task.content, task.address, task.category]
        .join(' ')
        .toLowerCase()
        .includes(keyword);
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
}

function renderPagination(totalPages) {
  if (totalPages <= 1) {
    els.pagination.innerHTML = '';
    return;
  }

  const pageButtons = Array.from({ length: totalPages }, (_, index) => {
    const page = index + 1;
    return `<button class="page-btn ${page === ui.page ? 'active' : ''}" type="button" data-page="${page}"
      aria-current="${page === ui.page ? 'page' : 'false'}">${page}</button>`;
  }).join('');

  els.pagination.innerHTML = `
    <button class="page-btn" type="button" data-page="${ui.page - 1}" ${ui.page === 1 ? 'disabled' : ''}>上一页</button>
    ${pageButtons}
    <button class="page-btn" type="button" data-page="${ui.page + 1}" ${
      ui.page === totalPages ? 'disabled' : ''
    }>下一页</button>
  `;
}

function renderTasks() {
  const tasks = filteredTasks();
  const total = tasks.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (ui.page > totalPages) ui.page = totalPages;
  if (ui.page < 1) ui.page = 1;

  const pageItems = tasks.slice((ui.page - 1) * PAGE_SIZE, ui.page * PAGE_SIZE);
  els.resultCount.textContent = `共 ${total} 条任务`;
  els.listHint.textContent = total ? `第 ${ui.page} / ${totalPages} 页` : '';

  if (pageItems.length === 0) {
    els.taskGrid.innerHTML = `
      <div class="empty">
        <strong>没有找到符合条件的任务</strong>
        <p>换个关键词，或调整分类/状态筛选试试。</p>
      </div>
    `;
  } else {
    els.taskGrid.innerHTML = pageItems.map(taskCard).join('');
  }

  renderPagination(totalPages);
}

function renderUserArea() {
  const user = currentUser();
  els.balance.textContent = user.balance;
  els.credit.textContent = user.credit;
  els.userSelect.value = user.id;
}

function renderCategoryChips() {
  const categories = ['全部', ...CATEGORIES];
  els.categoryChips.innerHTML = categories
    .map(
      (category) =>
        `<button class="chip ${category === ui.category ? 'active' : ''}" type="button" data-category="${escapeHtml(
          category
        )}">${escapeHtml(category)}</button>`
    )
    .join('');
}

function render() {
  renderUserArea();
  renderCategoryChips();
  renderTasks();
  els.mineToggle.classList.toggle('active', ui.onlyMine);
  els.mineToggle.setAttribute('aria-pressed', String(ui.onlyMine));
}

function openModal(modal) {
  $$('.modal-overlay').forEach((item) => {
    if (item !== modal) item.hidden = true;
  });
  modal.hidden = false;
  document.body.classList.add('modal-open');
  const focusable = modal.querySelector('input, select, textarea, button');
  if (focusable) setTimeout(() => focusable.focus(), 60);
}

function closeModal(modal) {
  modal.hidden = true;
  if ($$('.modal-overlay').every((item) => item.hidden)) {
    document.body.classList.remove('modal-open');
  }
}

function closeAllModals() {
  $$('.modal-overlay').forEach((modal) => {
    modal.hidden = true;
  });
  document.body.classList.remove('modal-open');
}

function targetTaskId(button) {
  return Number(button.dataset.id);
}

function runAction(action, taskId, successMessage, confirmMessage) {
  if (confirmMessage && !window.confirm(confirmMessage)) return;
  const result = action(state, state.currentUserId, taskId);
  if (!result.ok) {
    toast(result.error);
    return;
  }
  saveState(state);
  closeModal(els.detailModal);
  render();
  toast(successMessage);
}

function openPublish() {
  els.publishForm.reset();
  els.publishError.textContent = '';
  els.publishForm.elements.category.value = CATEGORIES[0];

  const tomorrow = new Date(Date.now() + 86400000);
  tomorrow.setHours(18, 0, 0, 0);
  els.publishForm.elements.deadline.value = localInputValue(tomorrow);
  els.publishForm.elements.deadline.min = localInputValue(new Date());

  openModal(els.publishModal);
}

function openDetail(taskId) {
  const task = getTask(state, taskId);
  if (!task) {
    toast('任务不存在');
    return;
  }

  const user = getUser(state, task.publisherId);
  const accepter = task.accepterId ? getUser(state, task.accepterId) : null;
  const me = currentUser();

  let actionHtml = '';
  if (task.status === 'pending') {
    if (task.publisherId === me.id) {
      actionHtml = `<button class="btn btn-danger" type="button" data-action="cancel" data-id="${task.id}">取消任务</button>`;
    } else if (me.credit < MIN_CREDIT_TO_ACCEPT) {
      actionHtml = `<div class="detail-note">信用分低于 ${MIN_CREDIT_TO_ACCEPT}，暂时无法接单</div>`;
    } else {
      actionHtml = `<button class="btn btn-primary" type="button" data-action="accept" data-id="${task.id}">接单</button>`;
    }
  } else if (task.status === 'accepted') {
    if (task.publisherId === me.id) {
      actionHtml = `<button class="btn btn-primary" type="button" data-action="complete" data-id="${task.id}">确认完成</button>`;
    } else if (task.accepterId === me.id) {
      actionHtml = `
        <div class="detail-note">放弃任务会扣 3 点信用分，并回到待接单状态。</div>
        <button class="btn btn-danger" type="button" data-action="abandon" data-id="${task.id}">放弃任务</button>
      `;
    } else {
      actionHtml = '<div class="detail-note">等待发布者确认完成。</div>';
    }
  } else if (task.status === 'completed') {
    actionHtml = '<div class="detail-note">任务已完成，悬赏币已结算。</div>';
  } else {
    actionHtml = '<div class="detail-note">任务已取消，悬赏币已退回发布者。</div>';
  }

  els.detailBody.innerHTML = `
    <div class="detail-top">
      <div class="tag-row">
        <span class="tag cat">${escapeHtml(task.category)}</span>
        ${statusBadge(task.status)}
      </div>
      <h4 class="detail-title">${escapeHtml(task.title)}</h4>
      <p class="detail-desc">${escapeHtml(task.content)}</p>
    </div>
    <div class="detail-grid">
      <div><span>悬赏金额</span><strong>${task.reward} 悬赏币</strong></div>
      <div><span>发布者</span><strong>${escapeHtml(user?.name || '未知')} · 信用 ${user?.credit ?? 0}</strong></div>
      <div><span>接单者</span><strong>${
        accepter ? `${escapeHtml(accepter.name)} · 信用 ${accepter.credit}` : '暂无'
      }</strong></div>
      <div><span>截止时间</span><strong>${shortTime(task.deadline)}</strong></div>
      <div><span>取送地点</span><strong>${escapeHtml(task.address || '未填写')}</strong></div>
      <div><span>联系方式</span><strong>${escapeHtml(task.contact || '未填写')}</strong></div>
      <div><span>发布时间</span><strong>${shortTime(task.createdAt)}</strong></div>
      <div><span>当前身份</span><strong>${escapeHtml(me.name)}</strong></div>
    </div>
    <div class="detail-actions">${actionHtml}</div>
  `;
  openModal(els.detailModal);
}

function openWallet() {
  const me = currentUser();
  const typeText = {
    income: '注册赠送',
    freeze: '发布冻结',
    settle: '完成结算',
    refund: '取消退款',
  };
  const logs = state.walletLogs
    .filter((log) => log.userId === me.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);

  const logHtml = logs.length
    ? logs
        .slice(0, 30)
        .map((log) => {
          const plus = log.amount >= 0;
          return `
            <div class="log-item">
              <div class="log-icon ${plus ? 'plus' : 'minus'}">${plus ? '+' : '−'}</div>
              <div class="log-main">
                <strong>${escapeHtml(typeText[log.type] || log.type)} · ${escapeHtml(log.remark)}</strong>
                <span>${shortTime(log.createdAt)} · 余额 ${log.balanceAfter}</span>
              </div>
              <div class="log-amount ${plus ? 'plus' : 'minus'}">${plus ? '+' : ''}${log.amount}</div>
            </div>
          `;
        })
        .join('')
    : '<div class="empty"><strong>暂无钱包流水</strong></div>';

  els.walletBody.innerHTML = `
    <div class="wallet-summary">
      <div><span>当前余额</span><strong>${me.balance}</strong><small>悬赏币</small></div>
      <div><span>信用分</span><strong>${me.credit}</strong></div>
      <div><span>流水记录</span><strong>${logs.length}</strong><small>条</small></div>
    </div>
    <div class="log-list">${logHtml}</div>
  `;
  openModal(els.walletModal);
}

function bindEvents() {
  els.userSelect.addEventListener('change', (event) => {
    state.currentUserId = event.target.value;
    saveState(state);
    ui.page = 1;
    closeAllModals();
    render();
  });

  els.walletBtn.addEventListener('click', openWallet);
  els.publishBtn.addEventListener('click', openPublish);

  els.searchInput.addEventListener('input', (event) => {
    ui.keyword = event.target.value;
    ui.page = 1;
    renderTasks();
  });

  els.clearSearch.addEventListener('click', () => {
    els.searchInput.value = '';
    ui.keyword = '';
    ui.page = 1;
    renderTasks();
    els.searchInput.focus();
  });

  els.categoryChips.addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    ui.category = button.dataset.category;
    ui.page = 1;
    render();
  });

  els.statusSelect.addEventListener('change', (event) => {
    ui.status = event.target.value;
    ui.page = 1;
    renderTasks();
  });

  els.mineToggle.addEventListener('click', () => {
    ui.onlyMine = !ui.onlyMine;
    ui.page = 1;
    render();
  });

  els.taskGrid.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="detail"]');
    if (button) openDetail(targetTaskId(button));
  });

  els.pagination.addEventListener('click', (event) => {
    const button = event.target.closest('[data-page]');
    if (!button || button.disabled) return;
    ui.page = Number(button.dataset.page);
    renderTasks();
    $('.task-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  els.publishForm.addEventListener('input', () => {
    els.publishError.textContent = '';
  });

  els.publishForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = new FormData(els.publishForm);
    const data = {
      title: form.get('title'),
      content: form.get('content'),
      reward: Number(form.get('reward')),
      category: form.get('category'),
      deadline: String(form.get('deadline') || '').replace('T', ' '),
      address: form.get('address'),
      contact: form.get('contact'),
    };
    const result = actions.publish(state, state.currentUserId, data);
    if (!result.ok) {
      els.publishError.textContent = result.error;
      return;
    }
    saveState(state);
    closeModal(els.publishModal);
    render();
    toast(`发布成功，已冻结 ${result.task.reward} 悬赏币`);
  });

  els.detailBody.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const actionName = button.dataset.action;
    const id = targetTaskId(button);

    if (actionName === 'accept') {
      runAction(actions.accept, id, '接单成功，请及时完成任务');
    } else if (actionName === 'complete') {
      runAction(
        actions.complete,
        id,
        '已确认完成，悬赏币已结算',
        '确认已经收到对方的服务吗？确认后悬赏币会结算给接单者。'
      );
    } else if (actionName === 'cancel') {
      runAction(actions.cancel, id, '任务已取消，悬赏币已退回', '取消后悬赏币会退回你的钱包。');
    } else if (actionName === 'abandon') {
      runAction(
        actions.abandon,
        id,
        '已放弃任务，信用分 -3',
        '放弃任务会扣 3 点信用分，任务将回到待接单状态。'
      );
    }
  });

  els.resetBtn.addEventListener('click', () => {
    if (!window.confirm('确定重置演示数据吗？当前浏览器中的任务、余额和流水会被恢复为初始状态。')) return;
    resetDemo();
    window.location.reload();
  });

  $$('[data-close-modal]').forEach((button) => {
    button.addEventListener('click', () => {
      const modal = button.closest('.modal-overlay');
      if (modal) closeModal(modal);
    });
  });

  $$('.modal-overlay').forEach((modal) => {
    modal.addEventListener('click', (event) => {
      if (event.target === modal) closeModal(modal);
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeAllModals();
  });
}

function init() {
  els.categoryChips.innerHTML = '';
  els.userSelect.innerHTML = state.users
    .map((user) => `<option value="${escapeHtml(user.id)}">${escapeHtml(user.name)}</option>`)
    .join('');
  els.publishForm.elements.category.innerHTML = CATEGORIES.map(
    (category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`
  ).join('');

  bindEvents();
  render();

  const params = new URLSearchParams(window.location.search);
  const demo = params.get('demo');
  if (demo === 'publish') {
    setTimeout(openPublish, 100);
  } else if (demo === 'detail') {
    setTimeout(() => openDetail(params.get('id') || '1'), 100);
  } else if (demo === 'wallet') {
    setTimeout(openWallet, 100);
  }
}

init();
