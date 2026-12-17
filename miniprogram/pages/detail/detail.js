const { request } = require('../../utils/request');
const { ensureLogin } = require('../../utils/auth');
const { decorateTask } = require('../../utils/util');

Page({
  data: {
    task: null,
    loading: true,
    isPublisher: false,
    isAccepter: false,
    actions: [],
    showReview: false,
    reviewRating: 5,
    reviewContent: '',
    stars: [1, 2, 3, 4, 5],
  },

  onLoad(options) {
    this.taskId = Number(options.id);
  },

  onShow() {
    if (!ensureLogin()) return;
    this.load();
  },

  load() {
    this.setData({ loading: true });
    request({ url: `/tasks/${this.taskId}` })
      .then((task) => {
        const me = wx.getStorageSync('userInfo') || {};
        const uid = me.id;
        const isPublisher = task.publisher && task.publisher.id === uid;
        const isAccepter = !!(task.accepter && task.accepter.id === uid);

        this.setData({
          task: decorateTask(task),
          isPublisher,
          isAccepter,
          actions: this.buildActions(task, isPublisher, isAccepter),
          loading: false,
        });
        wx.setNavigationBarTitle({ title: '任务详情' });
      })
      .catch(() => this.setData({ loading: false }));
  },

  /** 根据身份与状态计算可执行的操作 */
  buildActions(task, isPublisher, isAccepter) {
    const actions = [];
    if (task.status === 'pending') {
      if (isPublisher) actions.push({ key: 'cancel', text: '取消任务', type: 'ghost' });
      else actions.push({ key: 'accept', text: '我要接单', type: 'primary' });
    } else if (task.status === 'accepted') {
      if (isPublisher) actions.push({ key: 'complete', text: '确认完成并结算', type: 'primary' });
      if (isAccepter) actions.push({ key: 'abandon', text: '放弃任务', type: 'danger' });
      if (isPublisher || isAccepter) {
        actions.push({ key: 'appeal', text: '发起申诉', type: 'ghost' });
      }
    } else if (task.status === 'completed') {
      if ((isPublisher || isAccepter) && !task.hasReviewed) {
        actions.push({ key: 'review', text: '评价对方', type: 'primary' });
      }
    }
    if (!isPublisher) actions.push({ key: 'report', text: '举报', type: 'danger' });
    return actions;
  },

  onAction(e) {
    const key = e.currentTarget.dataset.key;
    const map = {
      accept: this.doAccept,
      complete: this.doComplete,
      cancel: this.doCancel,
      abandon: this.doAbandon,
      appeal: this.doAppeal,
      report: this.doReport,
      review: this.openReview,
    };
    const fn = map[key];
    if (fn) fn.call(this);
  },

  doAccept() {
    request({
      url: `/tasks/${this.taskId}/accept`,
      method: 'POST',
      loading: true,
    })
      .then(() => {
        wx.showToast({ title: '接单成功', icon: 'success' });
        this.load();
      })
      .catch(() => {});
  },

  doComplete() {
    wx.showModal({
      title: '确认完成',
      content: '确认已完成并同意把冻结的悬赏币结算给接单同学？',
      success: (res) => {
        if (!res.confirm) return;
        request({ url: `/tasks/${this.taskId}/complete`, method: 'POST', loading: true })
          .then(() => {
            wx.showToast({ title: '已结算', icon: 'success' });
            this.load();
          })
          .catch(() => {});
      },
    });
  },

  doCancel() {
    wx.showModal({
      title: '取消任务',
      content: '取消后冻结的悬赏币会退回你的账户，确定取消吗？',
      success: (res) => {
        if (!res.confirm) return;
        request({ url: `/tasks/${this.taskId}/cancel`, method: 'POST', loading: true })
          .then(() => {
            wx.showToast({ title: '已取消', icon: 'success' });
            this.load();
          })
          .catch(() => {});
      },
    });
  },

  doAbandon() {
    wx.showModal({
      title: '放弃任务',
      content: '放弃后信用积分会扣 3 分，确定要放弃吗？',
      success: (res) => {
        if (!res.confirm) return;
        request({ url: `/tasks/${this.taskId}/abandon`, method: 'POST', loading: true })
          .then(() => {
            wx.showToast({ title: '已放弃', icon: 'success' });
            this.load();
          })
          .catch(() => {});
      },
    });
  },

  doAppeal() {
    wx.showModal({
      title: '发起申诉',
      editable: true,
      placeholderText: '请描述纠纷情况（至少 10 个字）',
      success: (res) => {
        if (!res.confirm) return;
        const reason = (res.content || '').trim();
        if (reason.length < 10) {
          wx.showToast({ title: '请至少填写 10 个字', icon: 'none' });
          return;
        }
        request({
          url: '/appeals',
          method: 'POST',
          loading: true,
          data: { taskId: this.taskId, reason },
        })
          .then(() => wx.showToast({ title: '申诉已提交', icon: 'success' }))
          .catch(() => {});
      },
    });
  },

  doReport() {
    wx.showModal({
      title: '举报任务',
      editable: true,
      placeholderText: '请说明举报理由（至少 5 个字）',
      success: (res) => {
        if (!res.confirm) return;
        const reason = (res.content || '').trim();
        if (reason.length < 5) {
          wx.showToast({ title: '请至少填写 5 个字', icon: 'none' });
          return;
        }
        request({
          url: '/reports',
          method: 'POST',
          loading: true,
          data: { taskId: this.taskId, reason },
        })
          .then(() => wx.showToast({ title: '举报已提交', icon: 'success' }))
          .catch(() => {});
      },
    });
  },

  /* ---------- 评价弹窗 ---------- */
  openReview() {
    this.setData({ showReview: true, reviewRating: 5, reviewContent: '' });
  },

  closeReview() {
    this.setData({ showReview: false });
  },

  onPickStar(e) {
    this.setData({ reviewRating: Number(e.currentTarget.dataset.value) });
  },

  onReviewInput(e) {
    this.setData({ reviewContent: e.detail.value });
  },

  submitReview() {
    request({
      url: `/tasks/${this.taskId}/review`,
      method: 'POST',
      loading: true,
      data: {
        rating: this.data.reviewRating,
        content: this.data.reviewContent.trim(),
      },
    })
      .then(() => {
        wx.showToast({ title: '评价成功', icon: 'success' });
        this.setData({ showReview: false });
        this.load();
      })
      .catch(() => {});
  },

  noop() {},
});
