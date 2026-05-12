App({
  onLaunch() {
    const theme = wx.getStorageSync('theme') || 'dark'
    this.globalData.theme = theme
  },
  globalData: {
    theme: 'dark'
  }
})
