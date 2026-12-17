/**
 * 统一错误类型
 */
class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** 业务失败：400 */
const badRequest = (msg) => new ApiError(400, msg);
/** 未登录：401 */
const unauthorized = (msg = '请先登录') => new ApiError(401, msg);
/** 无权限：403 */
const forbidden = (msg = '没有操作权限') => new ApiError(403, msg);
/** 资源不存在：404 */
const notFound = (msg = '数据不存在') => new ApiError(404, msg);
/** 状态冲突：409 */
const conflict = (msg) => new ApiError(409, msg);

/** 包装 async 路由，把异常交给全局错误处理 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = {
  ApiError,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  asyncHandler,
};
