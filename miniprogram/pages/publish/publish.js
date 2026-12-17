const { request } = require('../../utils/request');
const { ensureLogin } = require('../../utils/auth');

Page({
  data: {
    categories: [],
    categoryIndex: 0,
    categoryNames: [],
    balance: 0,
    form: {
      title: '',
      content: '',
      reward: '',
      address: '',
      contact: '',
      deadlineDate: '',
      deadlineTime: '',
    },
    submitting: false,
  },

  onLoad() {
    this.loadCategories();
  },

  onShow() {
    if (!ensureLogin()) return;
    this.loadBalance();
  },

  loadCategories() {
    request({ url: '/tasks/categories' })
      .then((categories) => {
        this.setData({
          categories,
          categoryNames: categories.map((c) => c.name),
        });
      })
      .catch(() => {});
  },

  loadBalance() {
    request({ url: '/users/me' })
      .then((res) => this.setData({ balance: res.user.coinBalance }))
      .catch(() => {});
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`form.${field}`]: e.detail.value });
  },

  onCategoryChange(e) {
    this.setData({ categoryIndex: Number(e.detail.value) });
  },

  onDateChange(e) {
    this.setData({ 'form.deadlineDate': e.detail.value });
  },

  onTimeChange(e) {
    this.setData({ 'form.deadlineTime': e.detail.value });
  },

  validate() {
    const f = this.data.form;
    if (!f.title || f.title.trim().length < 4) {
      wx.showToast({ title: '标题至少 4 个字', icon: 'none' });
      return false;
    }
    if (!f.content || f.content.trim().length < 5) {
      wx.showToast({ title: '请填写任务描述（至少 5 个字）', icon: 'none' });
      return false;
    }
    const reward = Number(f.reward);
    if (!reward || reward <= 0) {
      wx.showToast({ title: '请填写悬赏金额', icon: 'none' });
      return false;
    }
    if (reward > this.data.balance) {
      wx.showToast({ title: '悬赏币不足，请减少悬赏金额', icon: 'none' });
      return false;
    }
    return true;
  },

  onSubmit() {
    if (this.data.submitting) return;
    if (!this.validate()) return;

    const f = this.data.form;
    const category = this.data.categories[this.data.categoryIndex];
    let deadline = '';
    if (f.deadlineDate) {
      deadline = f.deadlineTime ? `${f.deadlineDate} ${f.deadlineTime}` : `${f.deadlineDate} 23:59`;
    }

    this.setData({ submitting: true });
    request({
      url: '/tasks',
      method: 'POST',
      loading: true,
      data: {
        title: f.title.trim(),
        content: f.content.trim(),
        reward: Number(f.reward),
        categoryId: category ? category.id : 1,
        address: f.address.trim(),
        contact: f.contact.trim(),
        deadline,
      },
    })
      .then(() => {
        wx.showToast({ title: '发布成功', icon: 'success' });
        this.setData({
          form: {
            title: '',
            content: '',
            reward: '',
            address: '',
            contact: '',
            deadlineDate: '',
            deadlineTime: '',
          },
          categoryIndex: 0,
        });
        setTimeout(() => wx.switchTab({ url: '/pages/orders/orders' }), 700);
      })
      .catch(() => {})
      .finally(() => this.setData({ submitting: false }));
  },
});
