const { request } = require('./request');

/** 设备唯一标识：开发模式下作为 openid 的替代，保证同一台设备登录稳定 */
function getDeviceId() {
  let id = wx.getStorageSync('deviceId');
  if (!id) {
    id = 'd' + Date.now() + Math.floor(Math.random() * 100000);
    wx.setStorageSync('deviceId', id);
  }
  return id;
}

/** 微信登录：wx.login 拿 code -> 后端换取 openid -> 保存 token */
function wxLogin(extra = {}) {
  return new Promise((resolve, reject) => {
    wx.login({
      success(res) {
        if (!res.code) {
          reject(new Error('获取登录凭证失败'));
          return;
        }
        request({
          url: '/auth/login',
          method: 'POST',
          auth: false,
          data: {
            // 后端未配置 AppID 时，用设备号作为 code 的替代值
            code: res.code,
            deviceId: getDeviceId(),
            ...extra,
          },
        }).then(resolve).catch(reject);
      },
      fail: reject,
    });
  });
}

/** 体验账号登录：student / admin */
function devLogin(account) {
  return request({
    url: '/auth/dev-login',
    method: 'POST',
    auth: false,
    data: { account },
  });
}

/** 校验登录态，未登录跳转到登录页 */
function ensureLogin() {
  if (wx.getStorageSync('token')) return true;
  wx.reLaunch({ url: '/pages/login/login' });
  return false;
}

module.exports = { getDeviceId, wxLogin, devLogin, ensureLogin };
