const config = require('./config');

App({
  globalData: {
    userInfo: null,
  },

  onLaunch() {
    const token = wx.getStorageSync('token');
    const userInfo = wx.getStorageSync('userInfo');
    if (token && userInfo) {
      this.globalData.userInfo = userInfo;
    }
  },

  /** 保存登录态 */
  setLogin(token, userInfo) {
    wx.setStorageSync('token', token);
    wx.setStorageSync('userInfo', userInfo);
    this.globalData.userInfo = userInfo;
  },

  /** 清除登录态 */
  clearLogin() {
    wx.removeStorageSync('token');
    wx.removeStorageSync('userInfo');
    this.globalData.userInfo = null;
  },
});
