const { request } = require('../../utils/request');
const { ensureLogin } = require('../../utils/auth');
const { initial } = require('../../utils/util');

Page({
  data: {
    user: null,
    userInitial: '同',
    stats: null,
    appeals: [],
    reviews: [],
    isAdmin: false,
  },

  onShow() {
    if (!ensureLogin()) return;
    this.load();
    this.loadAppeals();
  },

  load() {
    request({ url: '/users/me', loading: true })
      .then((res) => {
        getApp().globalData.userInfo = res.user;
        wx.setStorageSync('userInfo', res.user);
        this.setData({
          user: res.user,
          userInitial: initial(res.user.nickname),
          stats: res.stats,
          isAdmin: res.user.role === 'admin',
        });
        this.loadReviews(res.user.id);
      })
      .catch(() => {});
  },

  loadReviews(userId) {
    request({ url: `/users/${userId}/reviews` })
      .then((reviews) => this.setData({ reviews: reviews.slice(0, 5) }))
      .catch(() => {});
  },

  loadAppeals() {
    request({ url: '/appeals/mine' })
      .then((appeals) => this.setData({ appeals: appeals.slice(0, 5) }))
      .catch(() => {});
  },

  goWallet() {
    wx.navigateTo({ url: '/pages/wallet/wallet' });
  },

  goOrders() {
    wx.switchTab({ url: '/pages/orders/orders' });
  },

  goAdmin() {
    wx.navigateTo({ url: '/pages/admin/admin' });
  },

  onEditProfile() {
    wx.showModal({
      title: '修改昵称',
      editable: true,
      placeholderText: '请输入新的昵称',
      content: this.data.user ? this.data.user.nickname : '',
      success: (res) => {
        if (!res.confirm) return;
        const nickname = (res.content || '').trim();
        if (!nickname) {
          wx.showToast({ title: '昵称不能为空', icon: 'none' });
          return;
        }
        request({ url: '/users/me', method: 'PUT', data: { nickname }, loading: true })
          .then(() => {
            wx.showToast({ title: '修改成功', icon: 'success' });
            this.load();
          })
          .catch(() => {});
      },
    });
  },

  onLogout() {
    wx.showModal({
      title: '退出登录',
      content: '确定要退出当前账号吗？',
      success: (res) => {
        if (!res.confirm) return;
        getApp().clearLogin();
        wx.reLaunch({ url: '/pages/login/login' });
      },
    });
  },
});
