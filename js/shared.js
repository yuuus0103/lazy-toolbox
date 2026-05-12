// 懒人娱乐工具箱 — 共享模块
window.LazyTools = (function () {
  'use strict'

  /* ========== canvasUtil — DPI 缩放 ========== */
  const canvasUtil = {
    dpiScale(canvas, ctx, w, h) {
      const dpr = window.devicePixelRatio || 1
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = w + 'px'
      canvas.style.height = h + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    },
    clearRect(ctx, x, y, w, h) {
      ctx.clearRect(x, y, w, h)
    }
  }

  /* ========== storage — localStorage 封装 + LRU ========== */
  const STORAGE_PREFIX = 'lazytools_'
  const storage = {
    _available: null,
    _check() {
      if (this._available !== null) return this._available
      try {
        const k = STORAGE_PREFIX + '__test'
        localStorage.setItem(k, '1')
        localStorage.removeItem(k)
        this._available = true
      } catch (e) {
        this._available = false
      }
      return this._available
    },
    get(key) {
      if (!this._check()) return null
      try {
        const raw = localStorage.getItem(STORAGE_PREFIX + key)
        return raw ? JSON.parse(raw) : null
      } catch { return null }
    },
    set(key, val) {
      if (!this._check()) return false
      try {
        localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(val))
        return true
      } catch (e) {
        if (e.name === 'QuotaExceededError') this._lruEvict()
        try { localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(val)); return true } catch { return false }
      }
    },
    _lruEvict() {
      // 删除最旧的 20% 时间线条目
      const keys = []
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (k && k.startsWith(STORAGE_PREFIX + 'timeline_')) keys.push(k)
      }
      keys.sort()
      const toRemove = Math.ceil(keys.length * 0.2)
      for (let i = 0; i < toRemove && i < keys.length; i++) {
        localStorage.removeItem(keys[i])
      }
    },
    setRaw(key, val) {
      if (!this._check()) return false
      try { localStorage.setItem(STORAGE_PREFIX + key, val); return true } catch { return false }
    },
    getRaw(key) {
      if (!this._check()) return null
      return localStorage.getItem(STORAGE_PREFIX + key) || null
    }
  }

  /* ========== sounds — 音效管理 ========== */
  const sounds = {
    _ctx: null,
    _unlocked: false,
    _pending: [],
    // 合成音效，无需外部音频文件
    _synth: {
      coin() {
        const ctx = this._getCtx()
        if (!ctx) return
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.frequency.setValueAtTime(800, ctx.currentTime)
        osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.3)
        gain.gain.setValueAtTime(0.3, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3)
        osc.start(); osc.stop(ctx.currentTime + 0.3)
      },
      dice() {
        const ctx = this._getCtx()
        if (!ctx) return
        for (let i = 0; i < 4; i++) {
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.type = 'triangle'
          osc.frequency.setValueAtTime(300 + Math.random() * 600, ctx.currentTime + i * 0.06)
          gain.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.06)
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.06 + 0.1)
          osc.start(ctx.currentTime + i * 0.06)
          osc.stop(ctx.currentTime + i * 0.06 + 0.1)
        }
      },
      wheel() {
        const ctx = this._getCtx()
        if (!ctx) return
        // 短促哒哒声模拟指针
        for (let i = 0; i < 8; i++) {
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.frequency.setValueAtTime(200 + i * 50, ctx.currentTime + i * 0.15)
          gain.gain.setValueAtTime(0.1, ctx.currentTime + i * 0.15)
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.15 + 0.1)
          osc.start(ctx.currentTime + i * 0.15)
          osc.stop(ctx.currentTime + i * 0.15 + 0.1)
        }
      },
      page() {
        const ctx = this._getCtx()
        if (!ctx) return
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.type = 'sine'
        osc.frequency.setValueAtTime(400, ctx.currentTime)
        osc.frequency.linearRampToValueAtTime(600, ctx.currentTime + 0.15)
        gain.gain.setValueAtTime(0.2, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2)
        osc.start(); osc.stop(ctx.currentTime + 0.2)
      }
    },
    _getCtx() {
      if (this._ctx && this._ctx.state !== 'closed') return this._ctx
      try { this._ctx = new (window.AudioContext || window.webkitAudioContext)() } catch { return null }
      return this._ctx
    },
    _unlock() {
      if (this._unlocked) return
      const ctx = this._getCtx()
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().then(() => {
          this._unlocked = true
          this._pending.forEach(s => s())
          this._pending = []
        })
      } else {
        this._unlocked = true
        this._pending.forEach(s => s())
        this._pending = []
      }
    },
    play(name) {
      if (!this._unlocked) {
        this._pending.push(() => this._synth[name] && this._synth[name]())
        this._unlock()
        return
      }
      if (this._synth[name]) this._synth[name]()
    },
    get enabled() {
      return storage.get('sound_enabled')
    },
    set enabled(v) {
      storage.set('sound_enabled', v)
    }
  }

  /* ========== theme — 皮肤管理 ========== */
  const theme = {
    _themes: ['dark', 'light', 'cyber', 'paper'],
    init() {
      const saved = storage.getRaw('theme') || 'dark'
      this.apply(saved)
    },
    apply(name) {
      document.documentElement.setAttribute('data-theme', name)
      storage.setRaw('theme', name)
    },
    current() {
      return document.documentElement.getAttribute('data-theme') || 'dark'
    }
  }

  /* ========== easterEgg — 午夜彩蛋 ========== */
  const easterEgg = {
    check() {
      const h = new Date().getHours()
      const m = new Date().getMinutes()
      if (h === 0 && m < 5) {
        document.documentElement.classList.add('midnight-mode')
        return true
      }
      document.documentElement.classList.remove('midnight-mode')
      return false
    }
  }

  /* ========== particles — 粒子特效 ========== */
  const particles = {
    _animId: null,
    _particles: [],
    _canvas: null,
    _ctx: null,
    emit(container, count) {
      if (!this._canvas) {
        this._canvas = document.createElement('canvas')
        this._canvas.style.cssText = 'position:fixed;top:0;left:0;pointer-events:none;z-index:9999'
        this._canvas.width = window.innerWidth
        this._canvas.height = window.innerHeight
        document.body.appendChild(this._canvas)
        this._ctx = this._canvas.getContext('2d')
        window.addEventListener('resize', () => {
          this._canvas.width = window.innerWidth
          this._canvas.height = window.innerHeight
        })
      }
      const rect = container.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      for (let i = 0; i < count; i++) {
        this._particles.push({
          x: cx, y: cy,
          vx: (Math.random() - 0.5) * 6,
          vy: (Math.random() - 0.5) * 6 - 2,
          life: 1, decay: 0.01 + Math.random() * 0.03,
          size: 2 + Math.random() * 4,
          color: `hsl(${Math.random() * 360}, 70%, 60%)`
        })
      }
      if (!this._animId) this._animate()
    },
    _animate() {
      this._animId = requestAnimationFrame(() => this._animate())
      const ctx = this._ctx
      ctx.clearRect(0, 0, this._canvas.width, this._canvas.height)
      for (let i = this._particles.length - 1; i >= 0; i--) {
        const p = this._particles[i]
        p.x += p.vx; p.y += p.vy; p.vy += 0.1; p.life -= p.decay
        if (p.life <= 0) { this._particles.splice(i, 1); continue }
        ctx.globalAlpha = p.life
        ctx.fillStyle = p.color
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill()
      }
      if (this._particles.length === 0) {
        cancelAnimationFrame(this._animId)
        this._animId = null
      }
    },
    stop() {
      if (this._animId) { cancelAnimationFrame(this._animId); this._animId = null }
      this._particles = []
      if (this._ctx) this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height)
    }
  }

  /* ========== shareCard — 分享卡片生成 ========== */
  const shareCard = {
    generate(toolName, resultText, emoji) {
      const canvas = document.getElementById('share-canvas')
      if (!canvas) return null
      const dpr = window.devicePixelRatio || 1
      canvas.width = 600 * dpr
      canvas.height = 400 * dpr
      canvas.style.width = '600px'
      canvas.style.height = '400px'
      const ctx = canvas.getContext('2d')
      ctx.scale(dpr, dpr)

      // 背景
      const grad = ctx.createLinearGradient(0, 0, 600, 400)
      grad.addColorStop(0, '#1a1a2e')
      grad.addColorStop(0.5, '#16213e')
      grad.addColorStop(1, '#0f3460')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, 600, 400)

      // tool emoji
      ctx.font = '60px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(emoji, 300, 120)

      // tool name
      ctx.font = 'bold 28px sans-serif'
      ctx.fillStyle = '#e94560'
      ctx.fillText(toolName, 300, 170)

      // result
      ctx.font = 'bold 36px sans-serif'
      ctx.fillStyle = '#ffffff'
      const lines = resultText.length > 20 ? [resultText.slice(0, 20), resultText.slice(20)] : [resultText]
      lines.forEach((l, i) => ctx.fillText(l, 300, 240 + i * 45))

      // watermark
      ctx.font = '14px sans-serif'
      ctx.fillStyle = 'rgba(255,255,255,0.3)'
      ctx.fillText('懒人娱乐工具箱 · 生成于 ' + new Date().toLocaleDateString('zh-CN'), 300, 370)

      return canvas
    }
  }

  /* ========== timeline — 结果时间线 ========== */
  const timeline = {
    add(tool, result) {
      const entry = { tool, result, ts: Date.now() }
      const list = storage.get('timeline') || []
      list.unshift(entry)
      if (list.length > 100) list.length = 100
      storage.set('timeline', list)
    },
    getAll() { return storage.get('timeline') || [] }
  }

  // 首次点击解锁音频
  document.addEventListener('click', () => sounds._unlock(), { once: true })
  document.addEventListener('touchstart', () => sounds._unlock(), { once: true })

  return { canvasUtil, storage, sounds, theme, easterEgg, particles, shareCard, timeline }
})()
