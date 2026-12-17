const { request } = require('../../utils/request');
const { ensureLogin } = require('../../utils/auth');
const { decorateTasks } = require('../../utils/util');

Page({
  data: {
    categories: [],
    activeCategory: 0,
    keyword: '',
    list: [],
    page: 1,
    pageSize: 10,
    hasMore: true,
    loading: false,
    balance: 0,
  },

  onLoad() {
    if (!wx.getStorageSync('token')) return;
    this.loadCategories();
    this.loadBalance();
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

  loadCategories() {
    request({ url: '/tasks/categories' })
      .then((categories) => this.setData({ categories }))
      .catch(() => {});
  },

  loadBalance() {
    request({ url: '/users/me' })
      .then((res) => this.setData({ balance: res.user.coinBalance }))
      .catch(() => {});
  },

  /** 重新拉第一页 */
  refresh() {
    return this.loadList(1);
  },

  loadList(page) {
    if (this.data.loading) return Promise.resolve();
    this.setData({ loading: true });

    const params = [`status=pending`, `page=${page}`, `pageSize=${this.data.pageSize}`];
    if (this.data.activeCategory) params.push(`categoryId=${this.data.activeCategory}`);
    if (this.data.keyword) params.push(`keyword=${encodeURIComponent(this.data.keyword)}`);

    return request({ url: `/tasks?${params.join('&')}` })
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

  onSelectCategory(e) {
    const id = Number(e.currentTarget.dataset.id);
    if (id === this.data.activeCategory) return;
    this.setData({ activeCategory: id, list: [] });
    this.refresh();
  },

  onKeywordInput(e) {
    this.setData({ keyword: e.detail.value });
  },

  onSearch() {
    this.setData({ list: [] });
    this.refresh();
  },

  onClearKeyword() {
    this.setData({ keyword: '', list: [] });
    this.refresh();
  },

  goDetail(e) {
    wx.navigateTo({ url: `/pages/detail/detail?id=${e.currentTarget.dataset.id}` });
  },

  goPublish() {
    wx.switchTab({ url: '/pages/publish/publish' });
  },

  goWallet() {
    wx.navigateTo({ url: '/pages/wallet/wallet' });
  },
});
