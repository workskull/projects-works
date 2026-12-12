// Catur Timer Waladelah Skenpat
(() => {
'use strict';
const $ = id => document.getElementById(id);
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sc = x => (x % 1 ? (Math.floor(x) || '') + '½' : String(x));
const ICON = {
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',
  play:  '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
  moon:  '<svg viewBox="0 0 24 24"><path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/></svg>',
  sun:   '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg>'
};

class ChessClock {
  constructor() {
    const saved = LS.get('skenpat.settings', {});
    this.state = {
      running: false, paused: false, started: false, over: false,
      current: 1, base: 600, inc: 0, lastTime: 0,
      p1: { time: 600, moves: 0, name: saved.p1 || 'Pemain 1' },
      p2: { time: 600, moves: 0, name: saved.p2 || 'Pemain 2' },
      settings: Object.assign({
        sound: true, vibration: true, showMoves: true, showIncrement: true,
        rotate: true, tournament: false, bestOf: 3, soundTheme: 'classic', darkTheme: true
      }, saved.settings || {}),
      tournament: { currentGame: 0, p1Score: 0, p2Score: 0 },
      history: LS.get('skenpat.history', [])
    };
    this.soundThemes = {
      classic: { move: 800,  warning: 400, end: 300, type: 'sine' },
      modern:  { move: 600,  warning: 500, end: 400, type: 'triangle' },
      digital: { move: 1000, warning: 700, end: 500, type: 'square' }
    };

    // Cache DOM
    this.el = {
      start: $('start'), details: $('details'), detailBtn: $('detailBtn'),
      settings: $('settings'), gameOver: $('gameOver'), winner: $('winner'), gameStats: $('gameStats'),
      newGameBtn: $('newGameBtn'), pauseBtn: $('pauseBtn'), midInfo: $('midInfo'),
      historyPanel: $('historyPanel'), p1Name: $('player1Name'), p2Name: $('player2Name'),
      customMinutes: $('customMinutes'), customIncrement: $('customIncrement'),
      bestOf: $('bestOf'), bestOfRow: $('bestOfRow'), soundTheme: $('soundTheme'),
      winP1: $('winP1'), winP2: $('winP2'),
      themeBtns: document.querySelectorAll('.themeToggle'),
      toggles: document.querySelectorAll('.tg'),
      meta: document.querySelector('meta[name="theme-color"]')
    };
    // Per-player cache — the time uses a raw Text node (cheapest DOM write)
    this.ui = {};
    for (const n of [1, 2]) {
      const root = document.querySelector(`.player[data-player="${n}"]`);
      const t = root.querySelector('.time');
      const node = document.createTextNode('');
      t.textContent = ''; t.appendChild(node);
      this.ui[n] = { root, node, moves: root.querySelector('.moves'), inc: root.querySelector('.increment'),
                     name: root.querySelector('.name'), last: '', lvl: -1 };
    }

    this.audioCtx = null;
    this.raf = 0;
    this.warnSec = -1;
    this.update = this.update.bind(this);
    this.init();
  }

  init() {
    // Klik di mana saja untuk mulai atau pindah giliran
    document.addEventListener('pointerdown', e => {
      this.ensureAudio();
      // Abaikan jika yang diklik adalah elemen UI (tombol, input, menu, dll) agar tidak salah pencet
      if (e.target.closest('button, input, select, .bar, .screen, #pausedBox')) return;
      
      const s = this.state;
      if (s.over || s.paused) return;

      if (!s.started) {
        // Belum mulai: deteksi posisi layar (separuh atas = Pemain 2, separuh bawah = Pemain 1)
        const y = e.clientY !== undefined ? e.clientY : window.innerHeight / 2;
        const n = y < window.innerHeight / 2 ? 2 : 1;
        this.startGame(n); // Otomatis ada suara & getar dari fungsi startGame
      } else if (s.running) {
        // Sudah mulai: klik di mana saja akan memindahkan giliran (timer berpindah)
        this.switchTurn(); // Otomatis ada suara & getar dari fungsi switchTurn
      }
    }, { passive: false });
    document.addEventListener('keydown', e => this.handleKey(e));

    // Tabs
    document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('active', c.id === tab.dataset.tab + '-tab'));
      if (tab.dataset.tab === 'history') this.updateHistoryDisplay();
    }));
    this.el.detailBtn.addEventListener('click', () => {
      const hidden = this.el.details.classList.toggle('hidden');
      this.el.detailBtn.textContent = hidden ? 'Detail ▾' : 'Tutup ▴';
    });

    // Start options
    $('quickStart').addEventListener('click', () => this.setup(600, 0));
    $('presetGrid').addEventListener('click', e => {
      const p = e.target.closest('.preset');
      if (p) this.setup(+p.dataset.time, +p.dataset.inc);
    });
    $('customStartBtn').addEventListener('click', () => {
      let m = parseFloat(this.el.customMinutes.value);
      if (!(m > 0)) m = 10;
      m = Math.min(600, m);
      const i = Math.min(300, Math.max(0, parseInt(this.el.customIncrement.value) || 0));
      this.setup(Math.max(1, Math.round(m * 60)), i);
    });

    // In-game menu
    $('menuBtn').addEventListener('click', () => this.showStart());
    this.el.pauseBtn.addEventListener('click', () => this.togglePause());
    $('resetBtn').addEventListener('click', () => this.reset());
    document.querySelectorAll('.settingsBtn').forEach(b => b.addEventListener('click', () => this.showSettings()));
    this.el.themeBtns.forEach(b => b.addEventListener('click', () => this.toggleSetting('darkTheme')));
    $('fullscreenBtn').addEventListener('click', () => this.toggleFullscreen());

    // Paused box
    $('resumeBtn').addEventListener('click', () => this.togglePause());
    this.el.winP1.addEventListener('click', () => this.endGame(1, 'manual'));
    this.el.winP2.addEventListener('click', () => this.endGame(2, 'manual'));
    $('drawBtn').addEventListener('click', () => this.endGame(0, 'manual'));

    // Settings
    $('closeSettingsBtn').addEventListener('click', () => this.hideSettings());
    this.el.toggles.forEach(b => b.addEventListener('click', () => this.toggleSetting(b.dataset.set)));
    this.el.soundTheme.addEventListener('change', e => {
      this.state.settings.soundTheme = e.target.value; this.save(); this.beep('move', 60);
    });
    this.el.bestOf.addEventListener('change', e => {
      this.state.settings.bestOf = parseInt(e.target.value) || 1;
      this.resetTournament(); this.save(); this.updateMid();
    });
    this.el.p1Name.addEventListener('input', e => this.setName(1, e.target.value));
    this.el.p2Name.addEventListener('input', e => this.setName(2, e.target.value));

    // Game over
    this.el.newGameBtn.addEventListener('click', () => this.newGame());
    $('mainMenuBtn').addEventListener('click', () => this.showStart());
    $('clearHistory').addEventListener('click', () => {
      this.state.history = []; LS.set('skenpat.history', []); this.updateHistoryDisplay();
    });

    // Mobile guards
    document.addEventListener('touchmove', e => { if (!e.target.closest('.scroll')) e.preventDefault(); }, { passive: false });
    document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state.running && !this.state.paused) this.togglePause();
      else if (!document.hidden && this.state.running) this.requestWake();
    });

    // Initial UI
    const s = this.state;
    this.el.p1Name.value = s.p1.name === 'Pemain 1' ? '' : s.p1.name;
    this.el.p2Name.value = s.p2.name === 'Pemain 2' ? '' : s.p2.name;
    this.applySettings();
    this.renderAll();
    this.updateHistoryDisplay();
  }

  /* ---------- AUDIO / HAPTIC ---------- */
  ensureAudio() {
    if (!this.audioCtx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (C) this.audioCtx = new C();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') this.audioCtx.resume();
  }
  beep(kind, dur = 60) {
    if (!this.state.settings.sound || !this.audioCtx) return;
    const th = this.soundThemes[this.state.settings.soundTheme] || this.soundThemes.classic;
    const c = this.audioCtx, t = c.currentTime, d = dur / 1000;
    const o = c.createOscillator(), g = c.createGain();
    o.type = th.type; o.frequency.value = th[kind];
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(th.type === 'square' ? 0.12 : 0.3, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + d + 0.02);
  }
  vibe(p) { if (this.state.settings.vibration && navigator.vibrate) navigator.vibrate(p); }

  /* ---------- INPUT ---------- */
  handleTap(n) {
    this.ensureAudio();
    const s = this.state;
    if (s.over || s.paused) return;
    if (!s.started) { this.startGame(n); return; }
    if (s.running && n === s.current) this.switchTurn();
  }
  handleKey(e) {
    if (e.target.closest && e.target.closest('input,select')) return;
    const s = this.state, k = e.key.toLowerCase();
    const inGame = this.el.start.classList.contains('hidden') && this.el.settings.classList.contains('hidden');
    switch (k) {
      case ' ':
        e.preventDefault();
        if (!inGame) break;
        this.ensureAudio();
        if (!s.started && !s.over) this.startGame(1);
        else if (s.running) this.togglePause();
        break;
      case 'enter':
        if (inGame && s.running && !s.paused) { e.preventDefault(); this.switchTurn(); }
        break;
      case 's': e.preventDefault(); this.showSettings(); break;
      case 'r': if (s.started) { e.preventDefault(); this.reset(); } break;
      case 'escape':
        e.preventDefault();
        if (!this.el.settings.classList.contains('hidden')) this.hideSettings();
        else this.showStart();
        break;
    }
  }

  /* ---------- GAME FLOW ---------- */
  setup(time, inc) {
    this.state.base = time;
    this.state.inc = inc;
    this.resetTournament();
    this.reset(true);
    this.el.start.classList.add('hidden');
    this.hideSettings();
    if (document.activeElement) document.activeElement.blur();
    this.goFullscreen();
  }

  startGame(n) {
    const s = this.state;
    s.current = n; s.started = true; s.running = true; s.paused = false;
    s.lastTime = performance.now();
    this.warnSec = -1;
    document.body.classList.add('started');
    this.setActive(n);
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.update);
    this.beep('move', 60); this.vibe(30);
    this.requestWake();
  }

  update() {
    const s = this.state;
    if (!s.running || s.paused) return;
    const now = performance.now(), p = s['p' + s.current];
    p.time -= (now - s.lastTime) / 1000;
    s.lastTime = now;
    if (p.time <= 0) { p.time = 0; this.renderTime(s.current); this.endGame(3 - s.current, 'time'); return; }
    this.renderTime(s.current);
    if (p.time <= 10) {
      const sec = Math.ceil(p.time);
      if (sec !== this.warnSec) { this.warnSec = sec; this.beep('warning', 70); this.vibe(15); }
    }
    this.raf = requestAnimationFrame(this.update);
  }

  switchTurn() {
    const s = this.state, n = s.current, p = s['p' + n], now = performance.now();
    p.time -= (now - s.lastTime) / 1000;           // charge exact elapsed time up to the tap
    s.lastTime = now;
    if (p.time <= 0) { p.time = 0; this.renderTime(n); this.endGame(3 - n, 'time'); return; }
    p.time += s.inc;
    p.moves++;
    this.renderTime(n);
    this.renderMoves(n);
    s.current = 3 - n;
    this.setActive(s.current);
    this.warnSec = -1;
    this.beep('move', 45); this.vibe(35);
  }

  togglePause() {
    const s = this.state;
    if (!s.started || s.over) return;
    const now = performance.now();
    cancelAnimationFrame(this.raf);
    if (!s.paused) {
      s['p' + s.current].time -= (now - s.lastTime) / 1000;
      s.paused = true;
      this.renderTime(s.current);
    } else {
      s.paused = false;
      s.lastTime = now;
      this.raf = requestAnimationFrame(this.update);
    }
    document.body.classList.toggle('paused', s.paused);
    this.el.pauseBtn.innerHTML = s.paused ? ICON.play : ICON.pause;
    this.el.winP1.textContent = '▼ ' + s.p1.name;
    this.el.winP2.textContent = '▲ ' + s.p2.name;
    this.beep('move', 40);
  }

  reset(silent) {
    const s = this.state;
    cancelAnimationFrame(this.raf);
    s.running = false; s.paused = false; s.started = false; s.over = false;
    s.current = 1; s.lastTime = 0;
    s.p1.time = s.p2.time = s.base;
    s.p1.moves = s.p2.moves = 0;
    this.warnSec = -1;
    document.body.classList.remove('started', 'paused');
    this.el.pauseBtn.innerHTML = ICON.pause;
    for (const n of [1, 2]) this.ui[n].root.classList.remove('active', 'flag');
    this.el.gameOver.classList.add('hidden');
    this.renderAll();
    if (!silent) this.beep('move', 40);
  }

  endGame(winner, reason) {
    const s = this.state;
    cancelAnimationFrame(this.raf);
    s.running = false; s.paused = false; s.over = true;
    document.body.classList.remove('paused');
    if (reason === 'time') this.ui[3 - winner].root.classList.add('flag');
    this.saveGameToHistory(winner, reason);

    const nm = w => s['p' + w].name;
    const why = reason === 'time' ? `Waktu ${esc(nm(3 - winner))} habis`
              : (winner ? 'Hasil dicatat manual' : 'Remis disepakati');
    const base = `<p>${why}</p>
      <p>Total langkah: <b>${s.p1.moves + s.p2.moves}</b></p>
      <p>${esc(nm(1))}: <b>${s.p1.moves}</b> langkah · sisa <b>${this.formatTime(s.p1.time)}</b></p>
      <p>${esc(nm(2))}: <b>${s.p2.moves}</b> langkah · sisa <b>${this.formatTime(s.p2.time)}</b></p>`;
    let title, stats, btn = 'Main lagi';

    if (s.settings.tournament) {
      const T = s.tournament;
      if (winner === 1) T.p1Score++;
      else if (winner === 2) T.p2Score++;
      else { T.p1Score += 0.5; T.p2Score += 0.5; }
      T.currentGame++;
      if (this.tournamentDone()) {
        const tw = T.p1Score > T.p2Score ? 1 : T.p2Score > T.p1Score ? 2 : 0;
        title = tw ? `${nm(tw)} juara turnamen!` : 'Turnamen seri!';
        stats = `<p>Skor akhir: <b>${sc(T.p1Score)} – ${sc(T.p2Score)}</b></p><p>Game dimainkan: ${T.currentGame}</p>`;
        btn = 'Turnamen baru';
      } else {
        title = winner ? `${nm(winner)} menang game ${T.currentGame}` : `Game ${T.currentGame} remis`;
        stats = `<p>Skor: <b>${sc(T.p1Score)} – ${sc(T.p2Score)}</b> · Game ${T.currentGame} dari ${s.settings.bestOf}</p>` + base;
        btn = 'Game berikutnya';
      }
      this.updateMid();
    } else {
      title = winner ? `${nm(winner)} menang!` : 'Remis';
      stats = base;
    }

    this.el.winner.textContent = title;
    this.el.gameStats.innerHTML = stats;
    this.el.newGameBtn.textContent = btn;
    this.el.gameOver.classList.remove('hidden');
    this.beep('end', 500);
    this.vibe([80, 60, 80, 60, 200]);
  }

  newGame() {
    if (this.state.settings.tournament && this.tournamentDone()) this.resetTournament();
    this.reset();
    this.updateMid();
  }

  tournamentDone() {
    const T = this.state.tournament, bo = this.state.settings.bestOf;
    return T.p1Score > bo / 2 || T.p2Score > bo / 2 || T.currentGame >= bo;
  }
  resetTournament() { this.state.tournament = { currentGame: 0, p1Score: 0, p2Score: 0 }; }

  showStart() {
    this.reset(true);
    this.el.start.classList.remove('hidden');
    this.updateHistoryDisplay();
  }
  showSettings() {
    if (this.state.running && !this.state.paused) this.togglePause();
    this.el.settings.classList.remove('hidden');
  }
  hideSettings() { this.el.settings.classList.add('hidden'); }

  /* ---------- SETTINGS ---------- */
  toggleSetting(key) {
    const st = this.state.settings;
    st[key] = !st[key];
    if (key === 'tournament') this.resetTournament();
    this.applySettings();
    this.save();
    this.beep('move', 30);
  }
  applySettings() {
    const st = this.state.settings, b = document.body.classList;
    b.toggle('hide-moves', !st.showMoves);
    b.toggle('hide-inc', !st.showIncrement);
    b.toggle('rot', st.rotate);
    document.documentElement.dataset.theme = st.darkTheme ? 'dark' : 'light';
    if (this.el.meta) this.el.meta.content = st.darkTheme ? '#111111' : '#f0f0f0';
    this.el.toggles.forEach(t => t.classList.toggle('on', !!st[t.dataset.set]));
    this.el.themeBtns.forEach(t => { t.innerHTML = st.darkTheme ? ICON.sun : ICON.moon; });
    this.el.bestOf.value = String(st.bestOf);
    this.el.soundTheme.value = st.soundTheme;
    this.el.bestOfRow.classList.toggle('hidden', !st.tournament);
    this.updateMid();
  }
  setName(n, v) {
    const p = this.state['p' + n];
    p.name = v.trim() || 'Pemain ' + n;
    this.ui[n].name.textContent = p.name;
    this.save();
  }
  save() {
    const s = this.state;
    LS.set('skenpat.settings', { settings: s.settings, p1: s.p1.name, p2: s.p2.name });
  }

  toggleFullscreen() {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else this.goFullscreen();
  }
  goFullscreen() {
    const el = document.documentElement;
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return;
    try {
      const p = req.call(el, { navigationUI: 'hide' });
      if (p && p.then) p.then(() => {
        if (screen.orientation && screen.orientation.lock) screen.orientation.lock('portrait').catch(() => {});
      }).catch(() => {});
    } catch (e) {}
  }
  requestWake() {
    if ('wakeLock' in navigator) navigator.wakeLock.request('screen').catch(() => {});
  }

  /* ---------- HISTORY ---------- */
  saveGameToHistory(winner, reason) {
    const s = this.state;
    this.state.history.unshift({
      date: Date.now(), winner, reason, tc: this.tcLabel(),
      p1: { name: s.p1.name, moves: s.p1.moves, time: this.formatTime(s.p1.time) },
      p2: { name: s.p2.name, moves: s.p2.moves, time: this.formatTime(s.p2.time) }
    });
    if (this.state.history.length > 20) this.state.history.length = 20;
    LS.set('skenpat.history', this.state.history);
  }
  updateHistoryDisplay() {
    const h = this.state.history;
    if (!h.length) { this.el.historyPanel.innerHTML = '<p class="muted" style="text-align:center;padding:12px">Belum ada permainan</p>'; return; }
    this.el.historyPanel.innerHTML = h.map(g => {
      const d = new Date(g.date).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      const res = g.winner ? esc(g['p' + g.winner].name) + ' menang' : 'Remis';
      return `<div class="hitem"><div><b>${esc(g.p1.name)} vs ${esc(g.p2.name)}</b><br><small>${d} · ${esc(g.tc)}</small></div>
              <div><b>${res}</b><br><small>${g.p1.moves} – ${g.p2.moves} langkah</small></div></div>`;
    }).join('');
  }

  /* ---------- RENDER (dirty-checked) ---------- */
  tcLabel() { return `${+(this.state.base / 60).toFixed(2)}+${this.state.inc}`; }
  updateMid() {
    const s = this.state, T = s.tournament;
    this.el.midInfo.textContent = this.tcLabel() +
      (s.settings.tournament ? ` · Bo${s.settings.bestOf} ${sc(T.p1Score)}–${sc(T.p2Score)}` : '');
  }
  setActive(n) {
    this.ui[1].root.classList.toggle('active', n === 1);
    this.ui[2].root.classList.toggle('active', n === 2);
  }
  renderAll() {
    for (const n of [1, 2]) {
      const u = this.ui[n];
      u.last = ''; u.lvl = -1;
      this.renderTime(n);
      this.renderMoves(n);
      u.name.textContent = this.state['p' + n].name;
      u.inc.textContent = `+${this.state.inc}s`;
    }
    this.updateMid();
  }
  renderTime(n) {
    const t = this.state['p' + n].time, u = this.ui[n];
    const txt = this.formatTime(t);
    if (txt !== u.last) { u.last = txt; u.node.nodeValue = txt; }
    const lvl = t <= 10 ? 2 : t <= 30 ? 1 : 0;
    if (lvl !== u.lvl) {
      u.lvl = lvl;
      u.root.classList.toggle('warning', lvl === 1);
      u.root.classList.toggle('danger', lvl === 2);
    }
  }
  renderMoves(n) { this.ui[n].moves.textContent = `${this.state['p' + n].moves} langkah`; }

  formatTime(sec) {
    if (sec <= 0) return '0.0';
    if (sec < 10) return (Math.floor(sec * 10) / 10).toFixed(1);
    const t = Math.floor(sec), h = (t / 3600) | 0, m = ((t % 3600) / 60) | 0, s = t % 60;
    const ss = s < 10 ? '0' + s : s;
    return h ? `${h}:${m < 10 ? '0' + m : m}:${ss}` : `${m}:${ss}`;
  }
}

window.game = new ChessClock();
})();