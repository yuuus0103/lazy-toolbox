const T = require('../../utils/tools.js')
const $ = require('../../utils/shared.js')

Page({
  data: {
    theme: 'dark',
    currentTool: 'wheel',
    midnight: false,
    wheelOptions: [],
    wheelTick: 0,
    fortuneFlipped: false,
    fortuneResult: null,
    answerQuestion: '',
    answerResult: '',
    answerOpened: false,
    coinHeads: 0,
    coinTails: 0,
    coinFlipping: false,
    coinResult: '',
    diceCount: 1,
    diceRolling: false,
    diceResults: [],
    randomMin: '1', randomMax: '100', randomResult: '', randomHistory: [],
    modalVisible: false, modalTitle: '', modalResult: '',
    timelineVisible: false, timelineList: []
  },

  onLoad() {
    $.easterEgg.check(this)
    setInterval(() => $.easterEgg.check(this), 60000)
    var theme = $.storage.getRaw('theme') || 'dark'
    this.setData({ theme: theme, wheelOptions: T.wheel.options })
    T.coin.init()
    T.randomNum.init()
    this.setData({ coinHeads: T.coin._heads, coinTails: T.coin._tails, randomHistory: T.randomNum._history })
    this.drawWheel()
  },

  drawWheel() {
    var ctx = wx.createCanvasContext('wheelCanvas')
    var self = this
    setTimeout(() => {
      T.wheel.draw(ctx, 280, 280)
      ctx.draw()
      // 重绘标记
      self._wheelCtx = ctx
    }, 100)
  },

  onWheelTouch() {
    if (!T.wheel._spinning) T.wheel.spin(this)
    // 重绘
    var ctx = wx.createCanvasContext('wheelCanvas')
    T.wheel.draw(ctx, 280, 280)
    ctx.draw()
    this.setData({ wheelTick: Date.now() })
  },

  /* Tab 切换 */
  switchTool(e) {
    var tool = e.currentTarget.dataset.tool
    if (this.data.currentTool === tool) return
    $.particles.stop()
    this.setData({ currentTool: tool })
    if (tool === 'wheel') this.drawWheel()
  },

  /* 转盘 */
  onWheelSpin() { T.wheel.spin(this); this.drawWheel(); this.setData({ wheelTick: Date.now() }) },
  onWheelEdit() {
    var self = this
    wx.showActionSheet({
      itemList: T.wheel.options.map(o => '删除: ' + o).concat(['+ 添加选项']),
      success(res) {
        var idx = res.tapIndex
        var opts = T.wheel.options
        if (idx === opts.length) {
          // 添加新选项的逻辑 — 小程序不提供 prompt，用输入
          self.setData({ currentTool: 'wheel' })
        } else {
          opts.splice(idx, 1); T.wheel.options = opts
          self.setData({ wheelOptions: opts })
          self.drawWheel()
        }
      }
    })
  },
  onWheelDel(e) {
    var idx = e.currentTarget.dataset.idx
    var opts = T.wheel.options
    opts.splice(idx, 1); T.wheel.options = opts
    this.setData({ wheelOptions: opts })
    this.drawWheel()
  },

  /* 运势 */
  onFortuneTap() { T.fortune.generate(this) },

  /* 答案 */
  onAnswerInput(e) { this.setData({ answerQuestion: e.detail.value }) },
  onAnswerAsk() { T.answerBook.ask(this) },

  /* 硬币 */
  onCoinFlip() { T.coin.flip(this) },

  /* 骰子 */
  onDiceCount(e) { var n = +e.currentTarget.dataset.n; T.dice.setCount(n); this.setData({ diceCount: n }) },
  onDiceRoll() { T.dice.roll(this) },

  /* 随机数 */
  onRandomMin(e) { this.setData({ randomMin: e.detail.value }) },
  onRandomMax(e) { this.setData({ randomMax: e.detail.value }) },
  onRandomGen() { T.randomNum.generate(this) },

  /* 主题 */
  onTheme(e) { var t = e.currentTarget.dataset.t; $.theme.apply(t, this) },

  /* 弹窗 */
  onModalClose() { this.setData({ modalVisible: false }) },
  onShare() {
    if (this.data.modalResult) {
      $.shareCard.generate(this.data.modalTitle, this.data.modalResult)
      wx.canvasToTempFilePath({
        canvasId: 'shareCanvas',
        success(res) { wx.shareFileMessage({ filePath: res.tempFilePath }) }
      })
    }
  },

  /* 时间线 */
  onTimeline() {
    this.setData({ timelineVisible: true, timelineList: $.timeline.getAll() })
  },
  onTimelineClose() { this.setData({ timelineVisible: false }) }
})
