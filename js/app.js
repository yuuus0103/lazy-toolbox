// 懒人娱乐工具箱 — 调度中心
window.App = (function () {
  'use strict'
  const $ = window.LazyTools
  const T = window.Tools

  var _currentTool = 'wheel'
  var _soundOn = true

  /* ========== 工具切换 ========== */
  function switchTool(name) {
    if (_currentTool === name) return
    T[_currentTool] && T[_currentTool].stop && T[_currentTool].stop()
    $.particles.stop()
    _currentTool = name
    document.querySelectorAll('.tab').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tool === name)
    })
    document.querySelectorAll('.tool-panel').forEach(function (p) {
      p.classList.toggle('active', p.id === 'tool-' + name)
    })
    document.documentElement.setAttribute('data-tool', name)
    if (name === 'wheel') T.wheel.init()
    if (name === 'coin') T.coin.init()
    if (name === 'random') T.randomNum.init()
    if (_soundOn) $.sounds.play('page')
  }

  /* ========== 弹窗管理 ========== */
  function showModal(title, result) {
    var modal = document.getElementById('result-modal')
    document.getElementById('modal-body').innerHTML =
      '<div style="text-align:center;font-size:48px;margin-bottom:16px">' + title.split(' ')[0] + '</div>' +
      '<div style="text-align:center;font-size:28px;font-weight:bold;color:var(--accent)">' + result + '</div>'
    modal.classList.remove('hidden')
    modal._resultText = result
    modal._toolName = title
  }

  function showSharePreview() {
    var modal = document.getElementById('result-modal')
    if (!modal._resultText) return
    modal.classList.add('hidden')
    var emojiMap = {
      '🎡 幸运转盘': '🎡', '🎴 今日运势': '🎴', '📖 答案之书': '📖',
      '🪙 抛硬币': '🪙', '🎲 掷骰子': '🎲', '🔢 随机数': '🔢'
    }
    var emoji = emojiMap[modal._toolName] || '🎲'
    $.shareCard.generate(modal._toolName, modal._resultText, emoji)
    document.getElementById('share-preview').classList.remove('hidden')
  }

  function showTimeline() {
    var list = $.timeline.getAll()
    var body = document.getElementById('timeline-body')
    body.innerHTML = list.length === 0
      ? '<p style="text-align:center;color:var(--text-dim)">暂无记录</p>'
      : list.map(function (e) {
        var d = new Date(e.ts)
        var time = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
        return '<div class="timeline-entry"><span class="timeline-tool">' + e.tool +
          '</span><span class="timeline-result">' + e.result +
          '</span><span class="timeline-time">' + time + '</span></div>'
      }).join('')
    document.getElementById('timeline-modal').classList.remove('hidden')
  }

  /* ========== PWA ========== */
  function registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(function () {})
    }
  }

  function setupNotification() {
    if (!('Notification' in window)) return
    if (Notification.permission === 'default') {
      setTimeout(function () {
        Notification.requestPermission().then(function (p) {
          if (p === 'granted') scheduleNotification()
        })
      }, 30000)
    }
  }

  function scheduleNotification() {
    var now = new Date()
    var night = new Date(now)
    night.setHours(20, 0, 0, 0)
    if (night <= now) night.setDate(night.getDate() + 1)
    var delay = night - now
    setTimeout(function () {
      if (Notification.permission === 'granted') {
        new Notification('🌙 今日运势已更新', {
          body: '打开懒人娱乐工具箱，看看今晚的运势如何！',
          icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🎴</text></svg>',
          tag: 'lazytools-daily'
        })
      }
      scheduleNotification()
    }, delay)
  }

  /* ========== 键盘快捷键 ========== */
  function setupKeyboard() {
    var toolMap = { '1': 'wheel', '2': 'fortune', '3': 'answer', '4': 'coin', '5': 'dice', '6': 'random' }
    document.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (toolMap[e.key]) { switchTool(toolMap[e.key]); return }
      if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); triggerAction() }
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
    _soundOn = $.storage.get('sound_enabled') !== false
    var soundBtn = document.getElementById('sound-toggle')
    if (soundBtn) soundBtn.textContent = _soundOn ? '🔊' : '🔇'
    $.easterEgg.check()
    setInterval(function () { $.easterEgg.check() }, 60000)
    T.wheel.init()
    T.coin.init()
    T.randomNum.init()
    $.theme.init()
    setupKeyboard()
    registerSW()
    setupNotification()
  }

  document.addEventListener('DOMContentLoaded', init)

  return {
    switchTool: switchTool,
    showModal: showModal,
    showSharePreview: showSharePreview,
    showTimeline: showTimeline,
    triggerAction: triggerAction
  }
})()
