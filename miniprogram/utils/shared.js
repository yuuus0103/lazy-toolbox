// 懒人娱乐工具箱 — 小程序共享模块
const $ = {}

/* storage */
$.storage = {
  get(key) {
    try { return wx.getStorageSync('lazytools_' + key) || null } catch { return null }
  },
  set(key, val) {
    try { wx.setStorageSync('lazytools_' + key, val); return true } catch { return false }
  },
  getRaw(key) {
    try { return wx.getStorageSync('lazytools_' + key) || '' } catch { return '' }
  },
  setRaw(key, val) {
    try { wx.setStorageSync('lazytools_' + key, val); return true } catch { return false }
  }
}

/* sounds — InnerAudioContext */
function playBeep(freq, dur, type) {
  // 微信小程序不支持合成音效，用振动替代
  wx.vibrateShort({ type: 'light' })
}

$.sounds = {
  play(name) {
    const map = { coin: 'light', dice: 'medium', wheel: 'heavy', page: 'light' }
    wx.vibrateShort({ type: map[name] || 'light' })
  },
  enabled: true
}

/* theme */
$.theme = {
  apply(name, page) {
    page.setData({ theme: name })
    $.storage.setRaw('theme', name)
  },
  current(page) { return page.data.theme || 'dark' }
}

/* easterEgg */
$.easterEgg = {
  check(page) {
    var d = new Date()
    var midnight = d.getHours() === 0 && d.getMinutes() < 5
    if (page) page.setData({ midnight: midnight })
    return midnight
  }
}

/* timeline */
$.timeline = {
  add(tool, result) {
    var list = $.storage.get('timeline') || []
    list.unshift({ tool: tool, result: result, ts: Date.now() })
    if (list.length > 100) list.length = 100
    $.storage.set('timeline', list)
  },
  getAll() { return $.storage.get('timeline') || [] }
}

/* particles — Canvas粒子 */
$.particles = {
  _timer: null,
  _list: [],
  emit(canvasId, cx, cy, count) {
    var self = this
    var ctx = wx.createCanvasContext(canvasId)
    var particles = []
    for (var i = 0; i < count; i++) {
      particles.push({ x: cx, y: cy, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6 - 2, life: 1, decay: 0.01 + Math.random() * 0.03, size: 2 + Math.random() * 4 })
    }
    function frame() {
      ctx.clearRect(0, 0, 400, 400)
      var alive = false
      for (var j = 0; j < particles.length; j++) {
        var p = particles[j]
        if (p.life <= 0) continue
        alive = true
        p.x += p.vx; p.y += p.vy; p.vy += 0.1; p.life -= p.decay
        ctx.globalAlpha = p.life
        ctx.fillStyle = `hsl(${Math.random() * 360}, 70%, 60%)`
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill()
      }
      ctx.draw()
      if (alive) self._timer = setTimeout(frame, 30)
    }
    frame()
  },
  stop() { if (this._timer) { clearTimeout(this._timer); this._timer = null } }
}

/* shareCard */
$.shareCard = {
  generate(toolName, resultText) {
    var ctx = wx.createCanvasContext('shareCanvas')
    ctx.fillStyle = '#1a1a2e'; ctx.fillRect(0, 0, 300, 200)
    ctx.fillStyle = '#e94560'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'
    ctx.fillText(toolName, 150, 60)
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px sans-serif'
    ctx.fillText(resultText, 150, 110)
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.font = '10px sans-serif'
    ctx.fillText('懒人娱乐工具箱', 150, 170)
    ctx.draw()
    return true
  }
}

module.exports = $
