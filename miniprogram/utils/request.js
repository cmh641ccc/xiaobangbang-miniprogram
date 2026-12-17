const config = require('../config');

function getToken() {
  return wx.getStorageSync('token') || '';
}

/**
 * 统一网络请求
 * @param {Object} options
 * @param {string} options.url    接口路径，如 /tasks
 * @param {string} [options.method]
 * @param {Object} [options.data]
 * @param {boolean} [options.auth]  是否携带 token，默认 true
 * @param {boolean} [options.loading] 是否显示 loading，默认 false
 */
function request(options) {
  const { url, method = 'GET', data = {}, auth = true, loading = false } = options;

  return new Promise((resolve, reject) => {
    if (loading) wx.showLoading({ title: '加载中', mask: true });

    wx.request({
      url: config.baseUrl + url,
      method,
      data,
      timeout: 10000,
      header: Object.assign(
        { 'Content-Type': 'application/json' },
        auth ? { Authorization: 'Bearer ' + getToken() } : {}
      ),
      success(res) {
        const body = res.data || {};
        const okHttp = res.statusCode >= 200 && res.statusCode < 300;

        if (okHttp && body.code === 0) {
          resolve(body.data);
          return;
        }

        if (res.statusCode === 401) {
          wx.removeStorageSync('token');
          wx.removeStorageSync('userInfo');
          wx.showToast({ title: body.message || '登录已失效', icon: 'none' });
          setTimeout(() => wx.reLaunch({ url: '/pages/login/login' }), 600);
          reject(body);
          return;
        }

        wx.showToast({ title: body.message || '请求失败', icon: 'none' });
        reject(body);
      },
      fail(err) {
        wx.showToast({ title: '网络异常，请确认后端已启动', icon: 'none' });
        reject(err);
      },
      complete() {
        if (loading) wx.hideLoading();
      },
    });
  });
}

module.exports = { request, getToken };
