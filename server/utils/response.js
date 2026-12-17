/** 统一成功响应格式 */
const ok = (res, data = null, message = 'ok') => res.json({ code: 0, message, data });

module.exports = { ok };
