// 懒人娱乐工具箱 — 6工具（小程序版）
const $ = require('shared.js')

/* 幸运转盘 */
const wheel = {
  _angle: 0, _spinning: false, _options: ['火锅', '烧烤', '麻辣烫', '日料', '减肥', '随缘'],
  _defaults: ['火锅', '烧烤', '麻辣烫', '日料', '减肥', '随缘'],

  get options() { return $.storage.get('wheel_options') || [...this._defaults] },
  set options(v) { $.storage.set('wheel_options', v) },

  draw(ctx, w, h) {
    var opts = this.options, n = opts.length, r = 120, cx = w / 2, cy = h / 2
    var colors = ['#e94560', '#0f3460', '#533483', '#16213e', '#1a1a2e', '#c84b31', '#2d4059', '#ea5455', '#557571', '#d49b4b', '#662249']
    opts.forEach((label, i) => {
      var sa = this._angle + (i / n) * Math.PI * 2, ea = this._angle + ((i + 1) / n) * Math.PI * 2
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, sa, ea); ctx.closePath()
      ctx.fillStyle = colors[i % colors.length]; ctx.fill()
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke()
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(sa + (ea - sa) / 2)
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'
      ctx.fillText(label.length > 6 ? label.slice(0, 5) + '…' : label, r * 0.6, 4)
      ctx.restore()
    })
    // center circle
    ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill()
    ctx.fillStyle = '#1a1a2e'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🎡', cx, cy + 4)
    // pointer
    ctx.fillStyle = '#e94560'
    ctx.beginPath(); ctx.moveTo(cx, cy - r - 10); ctx.lineTo(cx - 10, cy - r + 4); ctx.lineTo(cx + 10, cy - r + 4); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke()
  },

  spin(page) {
    if (this._spinning) { this._spinning = false; if (this._timer) clearInterval(this._timer) }
    if (this.options.length === 0) { wx.showToast({ title: '请先添加选项', icon: 'none' }); return }
    this._spinning = true
    var self = this
    var totalSpin = (5 + Math.random() * 3) * Math.PI * 2 + Math.random() * Math.PI * 2
    var startAngle = this._angle, startTime = Date.now(), duration = 3000
    $.sounds.play('wheel')

    this._timer = setInterval(() => {
      var elapsed = Date.now() - startTime, t = Math.min(elapsed / duration, 1)
      var ease = 1 - Math.pow(1 - t, 3)
      self._angle = startAngle + totalSpin * ease; page.setData({ wheelTick: Date.now() })
      if (t >= 1) { clearInterval(self._timer); self._spinning = false
        var opts = self.options, slice = (Math.PI * 2) / opts.length
        var norm = ((self._angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
        var relative = (3 * Math.PI / 2 - norm + Math.PI * 2) % (Math.PI * 2)
        var idx = Math.floor(relative / slice) % opts.length
        var result = opts[idx]
        $.timeline.add('幸运转盘', result)
        page.setData({ modalVisible: true, modalTitle: '🎡 幸运转盘', modalResult: result })
      }
    }, 16)
  }
}

/* 今日运势 */
const fortune = {
  _cache: null,
  _texts: [
    { level: '上上签', emoji: '🌟', txt: '今日诸事大吉！灵感如泉涌，大胆去做。', color: '#ffd700' },
    { level: '上吉', emoji: '🎉', txt: '运势上行！约饭成功率极高。', color: '#4caf50' },
    { level: '中吉', emoji: '😊', txt: '平和顺遂，适合专心做事。', color: '#2196f3' },
    { level: '小吉', emoji: '🍀', txt: '有些小幸运！地铁有座、外卖很快。', color: '#00bcd4' },
    { level: '末吉', emoji: '🤔', txt: '平平常常，喝杯热茶吧。', color: '#ff9800' },
    { level: '凶', emoji: '⚠️', txt: '今日宜低调！不宜做重大决定。', color: '#f44336' },
    { level: '大凶', emoji: '💀', txt: '不宜出门！戴上耳机听听歌就好了。', color: '#9c27b0' }
  ],
  generate(page) {
    var today = new Date().toLocaleDateString('zh-CN')
    if (this._cache && this._cache.date === today) {
      page.setData({ fortuneResult: this._cache.result, fortuneFlipped: true }); return
    }
    var seed = today, hash = 0
    for (var i = 0; i < seed.length; i++) { hash = ((hash << 5) - hash) + seed.charCodeAt(i); hash |= 0 }
    var result = this._texts[Math.abs(hash) % this._texts.length]
    this._cache = { date: today, result: result }
    $.sounds.play('page')
    $.timeline.add('今日运势', result.level + ' ' + result.emoji)
    page.setData({ fortuneResult: result, fortuneFlipped: true })
  },
  reset(page) { this._cache = null; page.setData({ fortuneFlipped: false }) }
}

/* 答案之书 */
const answerBook = {
  _answers: ['是的', '当然', '毫无疑问', '大胆向前', '跟随你的心', '不是', '再等等看', '也许明天', '换个问题试试', '时机未到', '你心里已经知道答案', '顺其自然吧', '谨慎为上', '值得一试', '不要太快做决定', '听从直觉', '放手吧', '坚持下去', '先做再说', '今天不看答案'],
  ask(page) {
    var q = page.data.answerQuestion || ''
    if (!q.trim()) { wx.showToast({ title: '请先输入一个问题', icon: 'none' }); return }
    var answer = this._answers[Math.floor(Math.random() * this._answers.length)]
    $.sounds.play('page')
    $.timeline.add('答案之书', answer)
    page.setData({ answerResult: answer, answerOpened: true })
    setTimeout(() => { page.setData({ answerOpened: false }) }, 2000)
  },
  reset(page) { page.setData({ answerResult: '', answerOpened: false, answerQuestion: '' }) }
}

/* 抛硬币 */
const coin = {
  _heads: 0, _tails: 0, _animating: false,
  init() { this._heads = $.storage.get('coin_heads') || 0; this._tails = $.storage.get('coin_tails') || 0 },
  flip(page) {
    if (this._animating) return; this._animating = true; $.sounds.play('coin')
    page.setData({ coinFlipping: true })
    setTimeout(() => {
      var isHeads = Math.random() > 0.5
      if (isHeads) { this._heads++; $.storage.set('coin_heads', this._heads) }
      else { this._tails++; $.storage.set('coin_tails', this._tails) }
      $.timeline.add('抛硬币', isHeads ? '正面' : '反面')
      page.setData({ coinFlipping: false, coinResult: isHeads ? 'heads' : 'tails', coinHeads: this._heads, coinTails: this._tails })
      this._animating = false
    }, 800)
  }
}

/* 掷骰子 */
const dice = {
  _count: 1, _animating: false,
  setCount(n) { this._count = n },
  roll(page) {
    if (this._animating) return; this._animating = true; $.sounds.play('dice')
    var results = []
    for (var i = 0; i < this._count; i++) results.push(Math.floor(Math.random() * 6) + 1)
    page.setData({ diceRolling: true, diceResults: results })
    setTimeout(() => {
      $.timeline.add('掷骰子', results.join(' + ') + ' = ' + results.reduce((a, b) => a + b, 0))
      page.setData({ diceRolling: false })
      this._animating = false
    }, 800)
  }
}

/* 随机数 */
const randomNum = {
  _history: [],
  init() { this._history = $.storage.get('random_history') || [] },
  generate(page) {
    var min = parseInt(page.data.randomMin) || 0, max = parseInt(page.data.randomMax) || 100
    if (min > max) { wx.showToast({ title: '最小值不能大于最大值', icon: 'none' }); return }
    var result = Math.floor(Math.random() * (max - min + 1)) + min
    this._history.unshift(result); if (this._history.length > 10) this._history.length = 10
    $.storage.set('random_history', this._history)
    $.timeline.add('随机数', String(result))
    page.setData({ randomResult: result, randomHistory: [...this._history] })
  }
}

module.exports = { wheel, fortune, answerBook, coin, dice, randomNum }
