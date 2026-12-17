const { request } = require('../../utils/request');
const { ensureLogin } = require('../../utils/auth');
const { decorateTasks } = require('../../utils/util');

Page({
  data: {
    tab: 'published',
    list: [],
    page: 1,
    pageSize: 10,
    hasMore: true,
    loading: false,
    counts: { published: 0, accepted: 0 },
  },

  onShow() {
    if (!ensureLogin()) return;
    this.refresh();
  },

  onPullDownRefresh() {
    this.refresh().finally(() => wx.stopPullDownRefresh());
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) this.loadList(this.data.page + 1);
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === this.data.tab) return;
    this.setData({ tab, list: [] });
    this.refresh();
  },

  refresh() {
    this.loadCounts();
    return this.loadList(1);
  },

  loadCounts() {
    Promise.all([
      request({ url: '/tasks/mine?type=published&pageSize=1' }),
      request({ url: '/tasks/mine?type=accepted&pageSize=1' }),
    ])
      .then(([pub, acc]) => {
        this.setData({ counts: { published: pub.total, accepted: acc.total } });
      })
      .catch(() => {});
  },

  loadList(page) {
    if (this.data.loading) return Promise.resolve();
    this.setData({ loading: true });

    return request({
      url: `/tasks/mine?type=${this.data.tab}&page=${page}&pageSize=${this.data.pageSize}`,
    })
      .then((res) => {
        const decorated = decorateTasks(res.list);
        this.setData({
          list: page === 1 ? decorated : this.data.list.concat(decorated),
          page: res.page,
          hasMore: res.hasMore,
        });
      })
      .catch(() => {})
      .finally(() => this.setData({ loading: false }));
  },

  goDetail(e) {
    wx.navigateTo({ url: `/pages/detail/detail?id=${e.currentTarget.dataset.id}` });
  },

  goPublish() {
    wx.switchTab({ url: '/pages/publish/publish' });
  },
});
