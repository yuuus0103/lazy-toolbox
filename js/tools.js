// 懒人娱乐工具箱 — 6 个工具模块
window.Tools = (function () {
  'use strict'
  const $ = window.LazyTools

  /* ========== 幸运转盘 ========== */
  const wheel = {
    _canvas: null, _ctx: null, _angle: 0, _spinning: false, _raf: null,
    _defaults: ['火锅', '烧烤', '麻辣烫', '日料', '减肥', '随缘'],

    get options() { return $.storage.get('wheel_options') || [...this._defaults] },
    set options(v) { $.storage.set('wheel_options', v) },

    init() {
      this._canvas = document.getElementById('wheel-canvas')
      this._ctx = this._canvas.getContext('2d')
      $.canvasUtil.dpiScale(this._canvas, this._ctx, 370, 370)
      this._draw()
      this._renderOptions()
    },

    _draw() {
      const ctx = this._ctx
      const opts = this.options
      const n = opts.length
      const r = 160, cx = 185, cy = 188
      $.canvasUtil.clearRect(ctx, 0, 0, 500, 500)
      const colors = ['#e94560', '#0f3460', '#533483', '#16213e', '#1a1a2e', '#c84b31',
        '#2d4059', '#ea5455', '#decdc6', '#557571', '#d49b4b', '#662249']
      opts.forEach((label, i) => {
        const startAngle = this._angle + (i / n) * Math.PI * 2
        const endAngle = this._angle + ((i + 1) / n) * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.arc(cx, cy, r, startAngle, endAngle)
        ctx.closePath()
        ctx.fillStyle = colors[i % colors.length]
        ctx.fill()
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 1
        ctx.stroke()

        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(startAngle + (endAngle - startAngle) / 2)
        ctx.textAlign = 'center'
        ctx.fillStyle = '#fff'
        ctx.font = 'bold 14px sans-serif'
        ctx.fillText(label.length > 6 ? label.slice(0, 5) + '…' : label, r * 0.63, 5)
        ctx.restore()
      })
      // center circle
      ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2)
      ctx.fillStyle = '#fff'; ctx.fill()
      ctx.fillStyle = '#1a1a2e'; ctx.font = 'bold 12px sans-serif'
      ctx.textAlign = 'center'; ctx.fillText('🎡', cx, cy + 5)
      // 指针 — 大号倒三角，轮盘正上方
      var px = cx, py = cy - r - 2
      ctx.save()
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8
      var grad = ctx.createLinearGradient(px, py - 26, px, py + 12)
      grad.addColorStop(0, '#ff6b81'); grad.addColorStop(1, '#e94560')
      ctx.fillStyle = grad
      ctx.beginPath(); ctx.moveTo(px, py + 12); ctx.lineTo(px - 14, py - 22); ctx.lineTo(px + 14, py - 22); ctx.closePath(); ctx.fill()
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke()
      ctx.restore()
    },

    spin() {
      if (this._spinning) { this._spinning = false; if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null } }
      if (this.options.length === 0) { alert('请先添加选项！'); return false }
      this._spinning = true
      $.sounds.play('wheel')
      var self = this
      var totalSpin = (5 + Math.random() * 3) * Math.PI * 2 + Math.random() * Math.PI * 2
      var startAngle = this._angle
      var duration = 3000
      var startTime = performance.now()

      function animate(now) {
        try {
          var elapsed = now - startTime
          var t = Math.min(elapsed / duration, 1)
          var ease = 1 - Math.pow(1 - t, 3)
          self._angle = startAngle + totalSpin * ease
          self._draw()
          if (t < 1) {
            self._raf = requestAnimationFrame(animate)
          } else {
            self._spinning = false
            self._raf = null
            var opts = self.options
            var sliceAngle = (Math.PI * 2) / opts.length
            var normalized = ((self._angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
            // 指针在顶部(Canvas角度=3π/2)，计算指针指向的扇区索引
            var relative = (3 * Math.PI / 2 - normalized + Math.PI * 2) % (Math.PI * 2)
            var idx = Math.floor(relative / sliceAngle) % opts.length
            var result = opts[idx]
            $.particles.emit(self._canvas, 30)
            if (navigator.vibrate) navigator.vibrate([30, 50, 30])
            $.timeline.add('幸运转盘', result)
            window.App.showModal('🎡 幸运转盘', result)
          }
        } catch (e) {
          self._spinning = false
          if (self._raf) { cancelAnimationFrame(self._raf); self._raf = null }
        }
      }
      this._raf = requestAnimationFrame(animate)
      return true
    },

    stop() { if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; this._spinning = false } },

    _renderOptions() {
      const el = document.getElementById('wheel-options')
      el.innerHTML = ''
      this.options.forEach(function (o, i) {
        var chip = document.createElement('span')
        chip.className = 'option-chip'
        chip.appendChild(document.createTextNode(o))
        var del = document.createElement('button')
        del.className = 'option-del'
        del.textContent = '×'
        del.onclick = function () {
          var opts = window.Tools.wheel.options
          opts.splice(i, 1)
          window.Tools.wheel.options = opts
          window.Tools.wheel._draw()
          window.Tools.wheel._renderOptions()
        }
        chip.appendChild(del)
        el.appendChild(chip)
      })
      var addBtn = document.createElement('button')
      addBtn.id = 'wheel-add-btn'
      addBtn.className = 'btn-sm'
      addBtn.textContent = '+ 添加'
      addBtn.onclick = function () {
        var v = prompt('添加选项：')
        if (v && v.trim()) {
          var opts = window.Tools.wheel.options
          opts.push(v.trim())
          window.Tools.wheel.options = opts
          window.Tools.wheel._draw()
          window.Tools.wheel._renderOptions()
        }
      }
      el.appendChild(addBtn)
    }
  }

  /* ========== 今日运势 ========== */
  const fortune = {
    _cache: null, // {date, zodiac, mbti, result}

    _texts: [
      { level: '上上签', emoji: '🌟', txt: '今日诸事大吉！灵感如泉涌，遇见的人都会对你微笑。大胆去做你一直想做的事。', color: '#ffd700' },
      { level: '上吉', emoji: '🎉', txt: '运势上行！今天适合社交，约饭成功率极高。意外的惊喜正在路上。', color: '#4caf50' },
      { level: '中吉', emoji: '😊', txt: '平和顺遂的一天，适合专心工作或学习。稳扎稳打，晚上会感到充实。', color: '#2196f3' },
      { level: '小吉', emoji: '🍀', txt: '有些小幸运！可能是地铁有座、外卖很快、或者错过的事恰好避免了烦恼。', color: '#00bcd4' },
      { level: '末吉', emoji: '🤔', txt: '平平常常但别焦虑，有时候停下来也是前进。喝杯热茶吧。', color: '#ff9800' },
      { level: '凶', emoji: '⚠️', txt: '今日宜低调！不宜做重大决定。不过别怕，运势像天气，明天就是晴天。', color: '#f44336' },
      { level: '大凶', emoji: '💀', txt: '不宜出门！（开个玩笑）只是小小的不顺心，戴上耳机听听歌，很快就过去了。', color: '#9c27b0' }
    ],

    _mbtiTips: {
      INTJ: '你的独立思维能帮你避开麻烦',
      INTP: '知识就是你的护身符',
      ENTJ: '引领他人会给你带来好运',
      ENTP: '辩论中你能发现隐藏的答案',
      INFJ: '直觉是你的指南针',
      INFP: '创造力是你今日的幸运星',
      ENFJ: '帮助他人的善举会回馈给你',
      ENFP: '探索新事物会有惊喜',
      ISTJ: '按计划行事，步步为营',
      ISFJ: '默默守护，温暖自己也能温暖他人',
      ESTJ: '果断决定是开启今日大门的钥匙',
      ESFJ: '你的热情会感染每个人',
      ISTP: '动手做事比思考更有效',
      ISFP: '艺术和美是给你的礼物',
      ESTP: '冒险精神会换来好运气',
      ESFP: '你就是聚会的灵魂，去闪耀吧'
    },

    generate() {
      const zodiac = document.getElementById('fortune-zodiac').value
      const mbti = document.getElementById('fortune-mbti').value
      const today = new Date().toLocaleDateString('zh-CN')

      // 同一天同参数返回缓存
      if (this._cache && this._cache.date === today &&
        this._cache.zodiac === zodiac && this._cache.mbti === mbti) {
        return this._showResult(this._cache.result)
      }

      // 日期 + 参数做种子
      let seed = today + zodiac + mbti
      let hash = 0
      for (let i = 0; i < seed.length; i++) { hash = ((hash << 5) - hash) + seed.charCodeAt(i); hash |= 0 }
      const idx = Math.abs(hash) % this._texts.length
      const result = this._texts[idx]
      const extra = mbti && this._mbtiTips[mbti] ? '\n\n' + this._mbtiTips[mbti] : ''
      const full = { ...result, txt: result.txt + extra }
      this._cache = { date: today, zodiac, mbti, result: full }
      return this._showResult(full)
    },

    _showResult(result) {
      const card = document.getElementById('fortune-card')
      const resultEl = document.getElementById('fortune-result')
      resultEl.innerHTML = `<span style="font-size:48px">${result.emoji}</span><br><strong style="color:${result.color}">${result.level}</strong><br><span style="font-size:14px;line-height:1.6">${result.txt.replace(/\n/g,'<br>')}</span>`
      card.classList.add('flipped')
      $.sounds.play('page')
      if (navigator.vibrate) navigator.vibrate(20)
      $.timeline.add('今日运势', `${result.level} ${result.emoji}`)
      // 午夜重置
      const self = this
      const reset = () => { self._cache = null; card.classList.remove('flipped') }
      setTimeout(reset, 1000 * 60 * (24 - new Date().getHours()) * 60)
      return true
    },

    reset() { this._cache = null; document.getElementById('fortune-card').classList.remove('flipped') },

    stop() { }
  }

  /* ========== 答案之书 ========== */
  const answerBook = {
    _animating: false,
    _answers: [
      '是的', '当然', '毫无疑问', '大胆向前', '跟随你的心',
      '不是', '再等等看', '也许明天', '换个问题试试', '时机未到',
      '你心里已经知道答案', '顺其自然吧', '谨慎为上', '值得一试',
      '不要太快做决定', '听从直觉', '放手吧', '坚持下去',
      '先做再说', '今天不看答案'
    ],

    ask() {
      if (this._animating) return false
      const q = document.getElementById('answer-question').value.trim()
      if (!q) { alert('请先在心里默念一个问题再翻开！'); return false }
      this._animating = true
      $.sounds.play('page')

      const idx = Math.floor(Math.random() * this._answers.length)
      const answer = this._answers[idx]
      document.getElementById('answer-result').textContent = answer

      const book = document.getElementById('answer-book')
      book.classList.add('opened')
      if (navigator.vibrate) navigator.vibrate(15)
      $.timeline.add('答案之书', answer)
      setTimeout(() => { this._animating = false }, 1200)
      if (navigator.vibrate) navigator.vibrate(15)
      return true
    },

    reset() {
      this._animating = false
      document.getElementById('answer-book').classList.remove('opened')
      document.getElementById('answer-result').textContent = ''
      document.getElementById('answer-question').value = ''
    },

    stop() { this._animating = false }
  }

  /* ========== 抛硬币 ========== */
  const coin = {
    _animating: false,
    _heads: 0,
    _tails: 0,

    init() {
      this._heads = parseInt($.storage.get('coin_heads')) || 0
      this._tails = parseInt($.storage.get('coin_tails')) || 0
      document.getElementById('coin-heads').textContent = this._heads
      document.getElementById('coin-tails').textContent = this._tails
    },

    flip() {
      if (this._animating) return false
      this._animating = true
      $.sounds.play('coin')
      const el = document.getElementById('coin-el')
      el.classList.add('flipping')

      setTimeout(() => {
        el.classList.remove('flipping')
        const isHeads = Math.random() > 0.5
        el.setAttribute('data-result', isHeads ? 'heads' : 'tails')
        if (isHeads) {
          this._heads++
          document.getElementById('coin-heads').textContent = this._heads
          $.storage.set('coin_heads', this._heads)
        } else {
          this._tails++
          document.getElementById('coin-tails').textContent = this._tails
          $.storage.set('coin_tails', this._tails)
        }
        $.particles.emit(el, 12)
        if (navigator.vibrate) navigator.vibrate(20)
        $.timeline.add('抛硬币', isHeads ? '正面' : '反面')
        this._animating = false
      }, 800)
      return true
    },

    stop() { this._animating = false }
  }

  /* ========== 掷骰子 — 3D立方体 ========== */
  const dice = {
    _animating: false,
    _count: 1,
    // 每个面的目标旋转值(让该面朝向观察者)
    _rotations: {
      1: 'rotateY(0deg)',
      2: 'rotateY(180deg)',
      3: 'rotateY(-90deg)',
      4: 'rotateY(90deg)',
      5: 'rotateX(-90deg)',
      6: 'rotateX(90deg)'
    },

    setCount(n) { this._count = n },

    roll() {
      if (this._animating) return false
      this._animating = true
      $.sounds.play('dice')
      if (navigator.vibrate) navigator.vibrate([20, 30, 20])

      var container = document.getElementById('dice-container')
      var results = []
      var self = this

      // 生成骰子结果
      for (var i = 0; i < this._count; i++) {
        var face = Math.floor(Math.random() * 6) + 1
        results.push(face)
      }

      // 构建骰子HTML（点阵图案 + 3D立方体）
      var dotHTML = [
        '',  // 占位,索引从1开始
        '<span class="dot c"></span>',
        '<span class="dot tl"></span><span class="dot br"></span>',
        '<span class="dot tl"></span><span class="dot c"></span><span class="dot br"></span>',
        '<span class="dot tl"></span><span class="dot tr"></span><span class="dot bl"></span><span class="dot br"></span>',
        '<span class="dot tl"></span><span class="dot tr"></span><span class="dot c"></span><span class="dot bl"></span><span class="dot br"></span>',
        '<span class="dot tl"></span><span class="dot ml"></span><span class="dot bl"></span><span class="dot tr"></span><span class="dot mr"></span><span class="dot br"></span>'
      ]
      var html = '<div class="dice-row">'
      for (var i = 0; i < this._count; i++) {
        html += '<div class="dice-stage"><div class="dice-cube rolling" style="animation-delay:' + (i * 0.1) + 's" data-face="' + results[i] + '">'
        for (var f = 1; f <= 6; f++) {
          html += '<div class="dice-face dice-' + f + '">' + dotHTML[f] + '</div>'
        }
        html += '</div></div>'
      }
      html += '</div>'
      container.innerHTML = html

      // 动画结束后固定到结果面
      setTimeout(function () {
        var cubes = container.querySelectorAll('.dice-cube')
        cubes.forEach(function (cube) {
          cube.classList.remove('rolling')
          var face = parseInt(cube.dataset.face)
          cube.style.transform = self._rotations[face]
        })
        self._animating = false
        $.particles.emit(container, 15)
        $.timeline.add('掷骰子', results.join(' + ') + ' = ' + results.reduce(function (a, b) { return a + b }, 0))
      }, 850)
      return true
    },

    stop() { this._animating = false }
  }

  /* ========== 随机数 ========== */
  const randomNum = {
    _animating: false,
    _history: [],

    init() {
      this._history = $.storage.get('random_history') || []
      this._renderHistory()
    },

    generate() {
      if (this._animating) return false
      const min = parseInt(document.getElementById('random-min').value) || 0
      const max = parseInt(document.getElementById('random-max').value) || 100
      if (min > max) { alert('最小值不能大于最大值！'); return false }
      this._animating = true

      const result = Math.floor(Math.random() * (max - min + 1)) + min
      const el = document.getElementById('random-result')
      const duration = 800
      const startTime = performance.now()
      const startVal = min

      const animate = (now) => {
        const t = Math.min((now - startTime) / duration, 1)
        const ease = 1 - Math.pow(1 - t, 4)
        const current = Math.round(startVal + (result - startVal) * ease)
        el.textContent = current
        el.style.fontSize = (36 + 80 * Math.sin(t * Math.PI)) + 'px'
        if (t < 1) {
          requestAnimationFrame(animate)
        } else {
          el.textContent = result
          el.style.fontSize = '72px'
          this._animating = false
          $.particles.emit(el, 15)
          this._history.unshift(result)
          if (this._history.length > 10) this._history.length = 10
          $.storage.set('random_history', this._history)
          $.timeline.add('随机数', String(result))
          this._renderHistory()
        }
      }
      requestAnimationFrame(animate)
      return true
    },

    _renderHistory() {
      const el = document.getElementById('random-history')
      el.innerHTML = this._history.length ? '<h4>最近记录</h4>' + this._history.map(r => {
        const span = document.createElement('span')
        span.className = 'option-chip'
        span.textContent = r
        return span.outerHTML
      }).join('') : ''
    },

    stop() { this._animating = false }
  }

  return { wheel, fortune, answerBook, coin, dice, randomNum }
})()
