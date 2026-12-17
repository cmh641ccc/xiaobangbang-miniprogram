const { wxLogin, devLogin } = require('../../utils/auth');
const { request } = require('../../utils/request');

Page({
  data: {
    loading: false,
    devMode: false,
  },

  onLoad() {
    // 已登录直接进大厅
    if (wx.getStorageSync('token')) {
      wx.switchTab({ url: '/pages/index/index' });
    }
  },

  /** 微信一键登录 */
  onWxLogin() {
    if (this.data.loading) return;
    this.setData({ loading: true });

    wxLogin()
      .then((res) => {
        getApp().setLogin(res.token, res.user);
        wx.showToast({ title: '登录成功', icon: 'success' });
        setTimeout(() => wx.switchTab({ url: '/pages/index/index' }), 500);
      })
      .catch((err) => {
        const msg = (err && err.message) || '登录失败，请确认后端服务已启动';
        wx.showToast({ title: msg, icon: 'none' });
      })
      .finally(() => this.setData({ loading: false }));
  },

  /** 体验账号登录（学生 / 管理员） */
  onDevLogin(e) {
    const account = e.currentTarget.dataset.account;
    this.setData({ loading: true });

    devLogin(account)
      .then((res) => {
        getApp().setLogin(res.token, res.user);
        wx.showToast({ title: '登录成功', icon: 'success' });
        setTimeout(() => wx.switchTab({ url: '/pages/index/index' }), 500);
      })
      .catch(() => {})
      .finally(() => this.setData({ loading: false }));
  },
});
