const { request } = require('../../utils/request');
const { ensureLogin } = require('../../utils/auth');
const { formatTime } = require('../../utils/util');

const TYPE_TEXT = {
  freeze: '冻结悬赏',
  refund: '任务退回',
  settle: '完成悬赏',
  income: '系统赠送',
  penalty: '违约处罚',
};

Page({
  data: {
    balance: 0,
    logs: [],
    loading: true,
  },

  onShow() {
    if (!ensureLogin()) return;
    this.load();
  },

  load() {
    this.setData({ loading: true });
    request({ url: '/users/me/wallet', loading: true })
      .then((res) => {
        this.setData({
          balance: res.balance,
          logs: res.logs.map((l) => ({
            ...l,
            typeText: TYPE_TEXT[l.type] || l.type,
            timeText: formatTime(l.createdAt),
            income: l.amount > 0,
            amountText: (l.amount > 0 ? '+' : '') + l.amount,
          })),
          loading: false,
        });
      })
      .catch(() => this.setData({ loading: false }));
  },
});
