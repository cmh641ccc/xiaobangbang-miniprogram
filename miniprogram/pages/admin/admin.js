const { request } = require('../../utils/request');
const { ensureLogin } = require('../../utils/auth');
const { formatTime, STATUS_TEXT } = require('../../utils/util');

Page({
  data: {
    stats: {
      userTotal: 0,
      taskTotal: 0,
      pendingTotal: 0,
      acceptedTotal: 0,
      completedTotal: 0,
      settledAmount: 0,
      appealPending: 0,
      reportPending: 0,
    },
    tab: 'tasks',
    tasks: [],
    appeals: [],
    reports: [],
    statusText: STATUS_TEXT,
    loading: false,
  },

  onShow() {
    if (!ensureLogin()) return;
    this.loadStats();
    this.loadTab();
  },

  loadStats() {
    request({ url: '/admin/stats' })
      .then((stats) => this.setData({ stats }))
      .catch(() => {});
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === this.data.tab) return;
    this.setData({ tab });
    this.loadTab();
  },

  loadTab() {
    const { tab } = this.data;
    this.setData({ loading: true });

    let url = '/admin/tasks';
    if (tab === 'appeals') url = '/admin/appeals';
    if (tab === 'reports') url = '/admin/reports';

    request({ url })
      .then((data) => {
        if (tab === 'tasks') {
          this.setData({
            tasks: (data.list || []).map((t) => ({
              ...t,
              statusText: STATUS_TEXT[t.status] || t.status,
              timeText: formatTime(t.createdAt),
            })),
          });
        } else if (tab === 'appeals') {
          this.setData({
            appeals: data.map((a) => ({ ...a, timeText: formatTime(a.createdAt) })),
          });
        } else {
          this.setData({
            reports: data.map((r) => ({ ...r, timeText: formatTime(r.createdAt) })),
          });
        }
      })
      .catch(() => {})
      .finally(() => this.setData({ loading: false }));
  },

  /** 下架任务 */
  onTakedown(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '下架任务',
      content: '确定下架这条任务吗？若任务未被接单，冻结的悬赏币会退回发布者。',
      success: (res) => {
        if (!res.confirm) return;
        request({ url: `/admin/tasks/${id}/takedown`, method: 'POST', loading: true })
          .then(() => {
            wx.showToast({ title: '已下架', icon: 'success' });
            this.loadStats();
            this.loadTab();
          })
          .catch(() => {});
      },
    });
  },

  /** 处理申诉 */
  onHandleAppeal(e) {
    const { id, action } = e.currentTarget.dataset;
    wx.showModal({
      title: action === 'resolve' ? '支持申诉' : '驳回申诉',
      editable: true,
      placeholderText: '请填写处理说明，会展示给申诉同学',
      success: (res) => {
        if (!res.confirm) return;
        const result = (res.content || '').trim();
        if (!result) {
          wx.showToast({ title: '请填写处理说明', icon: 'none' });
          return;
        }
        request({
          url: `/admin/appeals/${id}/handle`,
          method: 'POST',
          loading: true,
          data: { action, result },
        })
          .then(() => {
            wx.showToast({ title: '已处理', icon: 'success' });
            this.loadStats();
            this.loadTab();
          })
          .catch(() => {});
      },
    });
  },

  /** 处理举报 */
  onHandleReport(e) {
    const id = e.currentTarget.dataset.id;
    request({ url: `/admin/reports/${id}/handle`, method: 'POST', loading: true })
      .then(() => {
        wx.showToast({ title: '已标记处理', icon: 'success' });
        this.loadStats();
        this.loadTab();
      })
      .catch(() => {});
  },

  goDetail(e) {
    wx.navigateTo({ url: `/pages/detail/detail?id=${e.currentTarget.dataset.id}` });
  },
});
