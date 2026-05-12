// 懒人娱乐工具箱 — 调度中心
window.App = (function () {
  'use strict'
  const $ = window.LazyTools
  const T = window.Tools

  let _currentTool = 'wheel'
  let _soundOn = true

  /* ========== 工具切换 ========== */
  function switchTool(name) {
    if (_currentTool === name) return
    // 停止当前工具动画
    T[_currentTool] && T[_currentTool].stop && T[_currentTool].stop()
    $.particles.stop()

    _currentTool = name
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tool === name))
    document.querySelectorAll('.tool-panel').forEach(p => p.classList.toggle('active', p.id === 'tool-' + name))
    document.documentElement.setAttribute('data-tool', name)

    // 懒加载工具初始化
    if (name === 'wheel') T.wheel.init()
    if (name === 'coin') T.coin.init()
    if (name === 'random') T.randomNum.init()

    // 音效
    if (_soundOn) $.sounds.play('page')
  }

  /* ========== 弹窗管理 ========== */
  function showModal(title, result) {
    const modal = document.getElementById('result-modal')
    document.getElementById('modal-body').innerHTML =
      `<div style="text-align:center;font-size:48px;margin-bottom:16px">${title.split(' ')[0]}</div>
       <div style="text-align:center;font-size:28px;font-weight:bold;color:var(--accent)">${result}</div>`
    modal.classList.remove('hidden')
    modal._resultText = result
    modal._toolName = title
  }

  function showSharePreview() {
    const modal = document.getElementById('result-modal')
    if (!modal._resultText) return
    document.getElementById('result-modal').classList.add('hidden')
    const emojiMap = {
      '🎡 幸运转盘': '🎡', '🎴 今日运势': '🎴', '📖 答案之书': '📖',
      '🪙 抛硬币': '🪙', '🎲 掷骰子': '🎲', '🔢 随机数': '🔢'
    }
    const emoji = emojiMap[modal._toolName] || '🎲'
    $.shareCard.generate(modal._toolName, modal._resultText, emoji)
    document.getElementById('share-preview').classList.remove('hidden')
  }

  function showTimeline() {
    const list = $.timeline.getAll()
    const body = document.getElementById('timeline-body')
    body.innerHTML = list.length === 0
      ? '<p style="text-align:center;color:var(--text-dim)">暂无记录</p>'
      : list.map(e => {
        const d = new Date(e.ts)
        const time = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
        return `<div class="timeline-entry">
          <span class="timeline-tool">${e.tool}</span>
          <span class="timeline-result">${e.result}</span>
          <span class="timeline-time">${time}</span>
        </div>`
      }).join('')
    document.getElementById('timeline-modal').classList.remove('hidden')
  }

  /* ========== PWA ========== */
  function registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => { /* 离线降级 */ })
    }
  }

  function setupNotification() {
    if (!('Notification' in window)) return
    if (Notification.permission === 'default') {
      setTimeout(() => {
        Notification.requestPermission().then(p => {
          if (p === 'granted') scheduleNotification()
        })
      }, 30000) // 30 秒后再问，等用户先用
    }
  }

  function scheduleNotification() {
    const now = new Date()
    const night = new Date(now)
    night.setHours(20, 0, 0, 0)
    if (night <= now) night.setDate(night.getDate() + 1)
    const delay = night - now
    setTimeout(() => {
      if (Notification.permission === 'granted') {
        new Notification('🌙 今日运势已更新', {
          body: '打开懒人娱乐工具箱，看看今晚的运势如何！',
          icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🎴</text></svg>',
          tag: 'lazytools-daily'
        })
      }
      scheduleNotification() // 递归下一次
    }, delay)
  }

  /* ========== 键盘快捷键 ========== */
  function setupKeyboard() {
    const toolMap = { '1': 'wheel', '2': 'fortune', '3': 'answer', '4': 'coin', '5': 'dice', '6': 'random' }
    document.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (toolMap[e.key]) { switchTool(toolMap[e.key]); return }
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault()
        triggerAction()
      }
    })
  }

  /* ========== 触发当前工具动作 ========== */
  function triggerAction() {
    switch (_currentTool) {
      case 'wheel': T.wheel.spin(); break
      case 'fortune': T.fortune.generate(); break
      case 'answer': T.answerBook.ask(); break
      case 'coin': T.coin.flip(); break
      case 'dice': T.dice.roll(); break
      case 'random': T.randomNum.generate(); break
    }
  }

  /* ========== 初始化 ========== */
  function init() {
    // 声音开关初始化
    _soundOn = $.storage.get('sound_enabled') !== false // 默认开启
    document.getElementById('sound-toggle').textContent = _soundOn ? '🔊' : '🔇'

    // 午夜彩蛋
    $.easterEgg.check()
    setInterval(() => $.easterEgg.check(), 60000)

    // 默认工具
    switchTool('wheel')
    T.wheel.init()
    T.coin.init()
    T.randomNum.init()

    // 皮肤初始化
    $.theme.init()

    // 键盘快捷键
    setupKeyboard()

    // PWA
    registerSW()
    setupNotification()
  }

  /* ========== 事件绑定 ========== */
  function bindEvents() {
    // Tab 切换
    document.querySelectorAll('.tab').forEach(b => {
      b.addEventListener('click', () => switchTool(b.dataset.tool))
    })

    // 转盘
    document.getElementById('wheel-spin-btn').onclick = () => T.wheel.spin()
    document.getElementById('wheel-edit-btn').onclick = () => T.wheel._renderOptions()

    // 运势
    document.getElementById('fortune-card').onclick = () => T.fortune.generate()
    document.getElementById('fortune-zodiac').onchange = () => T.fortune.reset()
    document.getElementById('fortune-mbti').onchange = () => T.fortune.reset()

    // 答案书
    document.getElementById('answer-ask-btn').onclick = () => T.answerBook.ask()
    document.getElementById('answer-question').onkeydown = e => { if (e.key === 'Enter') T.answerBook.ask() }

    // 硬币
    document.getElementById('coin-flip-btn').onclick = () => T.coin.flip()
    document.getElementById('coin-el').onclick = () => T.coin.flip()

    // 骰子
    document.querySelectorAll('.dice-count-btn').forEach(b => {
      b.addEventListener('click', () => {
        document.querySelectorAll('.dice-count-btn').forEach(c => c.classList.remove('active'))
        b.classList.add('active')
        T.dice.setCount(+b.dataset.count)
      })
    })
    document.getElementById('dice-roll-btn').onclick = () => T.dice.roll()

    // 随机数
    document.getElementById('random-gen-btn').onclick = () => T.randomNum.generate()

    // 弹窗
    document.getElementById('modal-close').onclick = () => document.getElementById('result-modal').classList.add('hidden')
    document.getElementById('modal-share').onclick = () => showSharePreview()
    document.getElementById('timeline-btn').onclick = () => showTimeline()
    document.getElementById('timeline-close').onclick = () => document.getElementById('timeline-modal').classList.add('hidden')
    document.getElementById('share-close').onclick = () => document.getElementById('share-preview').classList.add('hidden')
    document.getElementById('share-download').onclick = () => {
      const canvas = document.getElementById('share-canvas')
      const link = document.createElement('a')
      link.download = `lazytools_${Date.now()}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    }

    // 主题
    document.querySelectorAll('.theme-dot').forEach(d => {
      d.addEventListener('click', () => {
        document.querySelectorAll('.theme-dot').forEach(c => c.classList.remove('active'))
        d.classList.add('active')
        $.theme.apply(d.dataset.theme)
      })
    })

    // 音效
    document.getElementById('sound-toggle').onclick = function () {
      _soundOn = !_soundOn
      $.sounds.enabled = _soundOn
      this.textContent = _soundOn ? '🔊' : '🔇'
    }

    // 点击弹窗遮罩关闭
    document.querySelectorAll('.modal').forEach(m => {
      m.addEventListener('click', e => { if (e.target === m) m.classList.add('hidden') })
    })
  }

  document.addEventListener('DOMContentLoaded', () => { bindEvents(); init() })

  return { switchTool, showModal, triggerAction }
})()
