// Catur Timer Waladelah Skenpat
class ChessClock {
    constructor() {
        // State
        this.state = {
            running: false,
            paused: false,
            started: false,
            current: 1,
            p1: { time: 600, moves: 0, name: 'Player 1' },
            p2: { time: 600, moves: 0, name: 'Player 2' },
            inc: 0,
            lastTime: 0,
            settings: {
                sound: true,
                vibration: true,
                showMoves: true,
                showIncrement: true,
                tournament: false,
                bestOf: 1,
                soundTheme: 'classic',
                darkTheme: true
            },
            tournament: {
                games: [],
                currentGame: 0,
                p1Score: 0,
                p2Score: 0
            },
            history: [],
            soundThemes: {
                classic: { move: 800, warning: 400, end: 300 },
                modern: { move: 600, warning: 500, end: 400 },
                digital: { move: 1000, warning: 700, end: 500 }
            }
        };

        // Cache DOM elements
        this.elements = {
            start: document.getElementById('start'),
            inGameMenu: document.getElementById('inGameMenu'),
            gameOver: document.getElementById('gameOver'),
            winner: document.getElementById('winner'),
            gameStats: document.getElementById('gameStats'),
            mainMenuBtn: document.getElementById('mainMenuBtn'),
            settings: document.getElementById('settings'),
            settingsMenuBtn: document.getElementById('settingsMenuBtn'),
            pauseMenuBtn: document.getElementById('pauseMenuBtn'),
            resetMenuBtn: document.getElementById('resetMenuBtn'),
            closeSettingsBtn: document.getElementById('closeSettingsBtn'),
            soundToggle: document.getElementById('soundToggle'),
            vibrationToggle: document.getElementById('vibrationToggle'),
            movesToggle: document.getElementById('movesToggle'),
            incrementToggle: document.getElementById('incrementToggle'),
            tournamentToggle: document.getElementById('tournamentToggle'),
            bestOf: document.getElementById('bestOf'),
            soundTheme: document.getElementById('soundTheme'),
            customMinutes: document.getElementById('customMinutes'),
            customIncrement: document.getElementById('customIncrement'),
            customStartBtn: document.getElementById('customStartBtn'),
            player1Name: document.getElementById('player1Name'),
            player2Name: document.getElementById('player2Name'),
            players: document.querySelectorAll('.player'),
            times: document.querySelectorAll('.time'),
            moves: document.querySelectorAll('.info.moves'),
            increments: document.querySelectorAll('.info.increment'),
            names: document.querySelectorAll('.info.name'),
            tournamentInfo: document.getElementById('tournamentInfo'),
            tournamentScore: document.getElementById('tournamentScore'),
            topHint: document.getElementById('topHint'),
            bottomHint: document.getElementById('bottomHint'),
            themeToggle: document.getElementById('themeToggle'),
            fullscreenToggle: document.getElementById('fullscreenToggle'),
            historyPanel: document.getElementById('historyPanel'),
            chessBoard: document.getElementById('chessBoard')
        };

        // Audio context for sounds
        this.audioCtx = null;
        this.sounds = this.state.soundThemes.classic;

        // Bind methods
        this.update = this.update.bind(this);
        this.handleTap = this.handleTap.bind(this);

        // Initialize
        this.init();
    }

    init() {
        // Event delegation for optimal performance
        document.addEventListener('click', this.handleTap, { passive: true });
        document.addEventListener('keydown', this.handleKey.bind(this));

        // Tab functionality
        document.querySelectorAll('.tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

                tab.classList.add('active');
                document.getElementById(`${tab.dataset.tab}-tab`).classList.add('active');
            });
        });

        // Preset buttons
        this.elements.start.addEventListener('click', (e) => {
            const preset = e.target.closest('.preset');
            if (preset) {
                const time = parseInt(preset.dataset.time);
                const inc = parseInt(preset.dataset.inc);
                this.setup(time, inc);
            }
        }, { passive: true });

        // Custom time button
        this.elements.customStartBtn.addEventListener('click', () => {
            const minutes = parseInt(this.elements.customMinutes.value) || 10;
            const inc = parseInt(this.elements.customIncrement.value) || 0;
            this.setup(minutes * 60, inc);
        });

        // Main menu button
        this.elements.mainMenuBtn.addEventListener('click', () => this.showStart());

        // Menu buttons
        this.elements.settingsMenuBtn.addEventListener('click', () => this.showSettings());
        this.elements.pauseMenuBtn.addEventListener('click', () => this.togglePause());
        this.elements.resetMenuBtn.addEventListener('click', () => this.reset());

        // Settings
        this.elements.closeSettingsBtn.addEventListener('click', () => this.hideSettings());

        // Settings toggles
        this.elements.soundToggle.addEventListener('click', () => this.toggleSetting('sound'));
        this.elements.vibrationToggle.addEventListener('click', () => this.toggleSetting('vibration'));
        this.elements.movesToggle.addEventListener('click', () => this.toggleSetting('showMoves'));
        this.elements.incrementToggle.addEventListener('click', () => this.toggleSetting('showIncrement'));
        this.elements.tournamentToggle.addEventListener('click', () => this.toggleSetting('tournament'));

        // Theme toggle
        this.elements.themeToggle.addEventListener('click', () => this.toggleTheme());

        // Fullscreen toggle
        this.elements.fullscreenToggle.addEventListener('click', () => this.toggleFullscreen());

        // Sound theme selector
        this.elements.soundTheme.addEventListener('change', (e) => {
            this.state.settings.soundTheme = e.target.value;
            this.sounds = this.state.soundThemes[e.target.value];
        });

        // Player name inputs
        this.elements.player1Name.addEventListener('input', (e) => {
            this.state.p1.name = e.target.value || 'Player 1';
            this.elements.names[0].textContent = this.state.p1.name;
        });

        this.elements.player2Name.addEventListener('input', (e) => {
            this.state.p2.name = e.target.value || 'Player 2';
            this.elements.names[1].textContent = this.state.p2.name;
        });

        // Best of input
        this.elements.bestOf.addEventListener('change', (e) => {
            this.state.settings.bestOf = parseInt(e.target.value) || 1;
            if (this.state.settings.tournament) {
                this.updateTournamentInfo();
            }
        });

        // Initialize audio on first interaction
        document.addEventListener('touchstart', () => {
            if (!this.audioCtx) {
                this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
        }, { once: true, passive: true });

        // Prevent scrolling on mobile
        document.addEventListener('touchmove', (e) => {
            if (this.state.running) {
                e.preventDefault();
            }
        }, { passive: false });

        // Handle orientation changes
        window.addEventListener('orientationchange', () => {
            setTimeout(() => {
                this.updateDisplay();
            }, 100);
        });

        // Initialize chess board
        this.initChessBoard();

        // Load history from localStorage
        this.loadHistory();

        // Install service worker for PWA functionality
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('data:text/javascript,' + encodeURIComponent(`
                        self.addEventListener('install', (event) => {
                            self.skipWaiting();
                        });
                        
                        self.addEventListener('activate', (event) => {
                            event.waitUntil(clients.claim());
                        });
                        
                        self.addEventListener('fetch', (event) => {
                            event.respondWith(
                                caches.match(event.request).then(response => {
                                    return response || fetch(event.request);
                                })
                            );
                        });
                    `)).catch(() => {
                // Service worker registration failed
            });
        }
    }

    initChessBoard() {
        const pieces = {
            'a8': '♜', 'b8': '♞', 'c8': '♝', 'd8': '♛', 'e8': '♚', 'f8': '♝', 'g8': '♞', 'h8': '♜',
            'a7': '♟', 'b7': '♟', 'c7': '♟', 'd7': '♟', 'e7': '♟', 'f7': '♟', 'g7': '♟', 'h7': '♟',
            'a2': '♙', 'b2': '♙', 'c2': '♙', 'd2': '♙', 'e2': '♙', 'f2': '♙', 'g2': '♙', 'h2': '♙',
            'a1': '♖', 'b1': '♘', 'c1': '♗', 'd1': '♕', 'e1': '♔', 'f1': '♗', 'g1': '♘', 'h1': '♖'
        };

        const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
        const ranks = [8, 7, 6, 5, 4, 3, 2, 1];

        this.elements.chessBoard.innerHTML = '';

        ranks.forEach(rank => {
            files.forEach(file => {
                const square = document.createElement('div');
                square.className = 'chess-square';

                // Alternate colors
                if ((files.indexOf(file) + rank) % 2 === 0) {
                    square.classList.add('light');
                } else {
                    square.classList.add('dark');
                }

                // Add piece if exists
                const position = file + rank;
                if (pieces[position]) {
                    square.textContent = pieces[position];
                }

                this.elements.chessBoard.appendChild(square);
            });
        });
    }

    handleTap(e) {
        if (this.state.running && !this.state.paused) {
            // Any tap switches turns
            this.switchTurn();
        } else if (!this.state.started) {
            // Check if a player area was tapped to start the game
            const player = e.target.closest('.player');
            if (player) {
                const playerNum = parseInt(player.dataset.player);
                this.startGame(playerNum);
            }
        }
    }

    handleKey(e) {
        switch (e.key.toLowerCase()) {
            case ' ':
                e.preventDefault();
                if (!this.state.started) {
                    this.startGame(1); // Default to player 1 starting
                } else if (this.state.running) {
                    this.togglePause();
                }
                break;
            case 's':
                e.preventDefault();
                this.showSettings();
                break;
            case 'r':
                e.preventDefault();
                if (this.state.started) {
                    this.reset();
                }
                break;
            case 'escape':
                e.preventDefault();
                this.showStart();
                break;
        }
    }

    setup(time, inc) {
        // Reset state with new time settings
        this.state = {
            ...this.state,
            running: false,
            paused: false,
            started: false,
            current: 1,
            p1: {
                ...this.state.p1,
                time,
                moves: 0,
                name: this.elements.player1Name.value || 'Player 1'
            },
            p2: {
                ...this.state.p2,
                time,
                moves: 0,
                name: this.elements.player2Name.value || 'Player 2'
            },
            inc,
            lastTime: 0
        };

        // UI updates
        this.elements.start.classList.add('hidden');
        this.elements.inGameMenu.classList.add('visible');
        this.elements.gameOver.classList.remove('active');
        this.hideSettings();

        // Clear active players
        this.elements.players.forEach(el => el.classList.remove('active'));

        // Update display
        this.updateDisplay();

        // Show hints
        this.elements.topHint.style.display = 'block';
        this.elements.bottomHint.style.display = 'block';

        // Update tournament info if needed
        if (this.state.settings.tournament) {
            this.updateTournamentInfo();
        }
    }

    startGame(player) {
        // Set which player starts
        this.state.current = player;
        this.state.started = true;
        this.state.running = true;
        this.state.lastTime = performance.now();

        // Hide hints
        this.elements.topHint.style.display = 'none';
        this.elements.bottomHint.style.display = 'none';

        // Set active player
        this.setActive(player);

        // Show pause and reset buttons in menu
        this.elements.pauseMenuBtn.style.display = 'flex';
        this.elements.resetMenuBtn.style.display = 'flex';

        // Start animation loop
        requestAnimationFrame(this.update);

        // Play sound
        this.playSound(this.sounds.move);
    }

    update(timestamp) {
        if (!this.state.running || this.state.paused) return;

        // Calculate delta time
        const delta = (timestamp - this.state.lastTime) / 1000;
        this.state.lastTime = timestamp;

        // Update current player time
        const current = this.state.current === 1 ? this.state.p1 : this.state.p2;
        current.time -= delta;

        // Check for game over
        if (current.time <= 0) {
            current.time = 0;
            this.endGame(this.state.current === 1 ? 2 : 1);
            return;
        }

        // Update display
        this.updateDisplay();

        // Continue loop
        requestAnimationFrame(this.update);
    }

    switchTurn() {
        // Add increment
        const current = this.state.current === 1 ? this.state.p1 : this.state.p2;
        current.time += this.state.inc;
        current.moves++;

        // Switch player
        this.state.current = this.state.current === 1 ? 2 : 1;
        this.setActive(this.state.current);

        // Play sound
        this.playSound(this.sounds.move);

        // Vibrate if available
        if (this.state.settings.vibration && navigator.vibrate) navigator.vibrate(50);
    }

    togglePause() {
        this.state.paused = !this.state.paused;
        this.elements.pauseMenuBtn.innerHTML = this.state.paused ?
            '<span>▶️</span> Resume' : '<span>⏸️</span> Pause';

        if (!this.state.paused) {
            this.state.lastTime = performance.now();
            requestAnimationFrame(this.update);
        }

        this.playSound(this.sounds.move);
    }

    reset() {
        // Get current time settings
        const time = this.state.p1.time + this.state.p2.time > 0 ?
            Math.max(this.state.p1.time, this.state.p2.time) : 600;

        // Reset state
        this.state = {
            ...this.state,
            running: false,
            paused: false,
            started: false,
            current: 1,
            p1: { ...this.state.p1, time, moves: 0 },
            p2: { ...this.state.p2, time, moves: 0 },
            lastTime: 0
        };

        // Update UI
        this.elements.players.forEach(el => el.classList.remove('active'));
        this.updateDisplay();

        // Reset pause button text
        this.elements.pauseMenuBtn.innerHTML = '<span>⏸️</span> Pause';

        // Show hints
        this.elements.topHint.style.display = 'block';
        this.elements.bottomHint.style.display = 'block';

        // Don't restart automatically - wait for user to tap
        this.playSound(this.sounds.move);
    }

    endGame(winner) {
        this.state.running = false;

        // Save game to history
        this.saveGameToHistory(winner);

        // Update tournament stats if needed
        if (this.state.settings.tournament) {
            if (winner === 1) {
                this.state.tournament.p1Score++;
            } else {
                this.state.tournament.p2Score++;
            }

            this.state.tournament.currentGame++;

            // Check if tournament is over
            const gamesToWin = Math.ceil(this.state.settings.bestOf / 2);
            if (this.state.tournament.p1Score >= gamesToWin ||
                this.state.tournament.p2Score >= gamesToWin ||
                this.state.tournament.currentGame >= this.state.settings.bestOf) {
                // Tournament is over
                const tournamentWinner = this.state.tournament.p1Score > this.state.tournament.p2Score ? 1 : 2;
                this.elements.winner.textContent = `${this.state[`p${tournamentWinner}`].name} Wins Tournament!`;
                this.elements.gameStats.innerHTML = `
                            <p>Final Score: ${this.state.tournament.p1Score} - ${this.state.tournament.p2Score}</p>
                            <p>Games Played: ${this.state.tournament.currentGame}</p>
                        `;
            } else {
                // Continue tournament
                this.elements.winner.textContent = `${this.state[`p${winner}`].name} Wins Game ${this.state.tournament.currentGame}!`;
                this.elements.gameStats.innerHTML = `
                            <p>Current Score: ${this.state.tournament.p1Score} - ${this.state.tournament.p2Score}</p>
                            <p>Game ${this.state.tournament.currentGame} of ${this.state.settings.bestOf}</p>
                        `;
            }
        } else {
            // Regular game
            this.elements.winner.textContent = `${this.state[`p${winner}`].name} Wins!`;
            this.elements.gameStats.innerHTML = `
                        <p>Total Moves: ${this.state.p1.moves + this.state.p2.moves}</p>
                        <p>${this.state.p1.name} Moves: ${this.state.p1.moves}</p>
                        <p>${this.state.p2.name} Moves: ${this.state.p2.moves}</p>
                    `;
        }

        this.elements.gameOver.classList.add('active');
        this.playSound(this.sounds.end, 500);
    }

    newGame() {
        if (this.state.settings.tournament) {
            // Check if tournament is over
            const gamesToWin = Math.ceil(this.state.settings.bestOf / 2);
            if (this.state.tournament.p1Score >= gamesToWin ||
                this.state.tournament.p2Score >= gamesToWin ||
                this.state.tournament.currentGame >= this.state.settings.bestOf) {
                // Start new tournament
                this.state.tournament = {
                    games: [],
                    currentGame: 0,
                    p1Score: 0,
                    p2Score: 0
                };
            }
        }

        this.elements.gameOver.classList.remove('active');
        this.reset();
    }

    showStart() {
        this.elements.start.classList.remove('hidden');
        this.elements.inGameMenu.classList.remove('visible');
        this.elements.gameOver.classList.remove('active');
        this.state.running = false;
        this.state.started = false;

        // Hide pause and reset buttons when returning to menu
        this.elements.pauseMenuBtn.style.display = 'none';
        this.elements.resetMenuBtn.style.display = 'none';

        // Update history display
        this.updateHistoryDisplay();
    }

    showSettings() {
        this.elements.settings.classList.add('active');
    }

    hideSettings() {
        this.elements.settings.classList.remove('active');
    }

    toggleSetting(setting) {
        this.state.settings[setting] = !this.state.settings[setting];

        // Update UI
        switch (setting) {
            case 'sound':
                this.elements.soundToggle.classList.toggle('active');
                break;
            case 'vibration':
                this.elements.vibrationToggle.classList.toggle('active');
                break;
            case 'showMoves':
                this.elements.movesToggle.classList.toggle('active');
                this.elements.moves.forEach(el => {
                    el.style.display = this.state.settings.showMoves ? 'block' : 'none';
                });
                break;
            case 'showIncrement':
                this.elements.incrementToggle.classList.toggle('active');
                this.elements.increments.forEach(el => {
                    el.style.display = this.state.settings.showIncrement ? 'block' : 'none';
                });
                break;
            case 'tournament':
                this.elements.tournamentToggle.classList.toggle('active');
                this.elements.tournamentInfo.style.display = this.state.settings.tournament ? 'block' : 'none';
                if (this.state.settings.tournament) {
                    this.updateTournamentInfo();
                }
                break;
        }
    }

    toggleTheme() {
        this.state.settings.darkTheme = !this.state.settings.darkTheme;

        if (this.state.settings.darkTheme) {
            document.documentElement.style.setProperty('--bg', '#0f0f0f');
            document.documentElement.style.setProperty('--player-bg', '#1a1a1a');
            document.documentElement.style.setProperty('--secondary', '#2a2a2a');
            document.documentElement.style.setProperty('--tertiary', '#1e1e1e');
            this.elements.themeToggle.textContent = 'mlm';
        } else {
            document.documentElement.style.setProperty('--bg', '#f5f5f5');
            document.documentElement.style.setProperty('--player-bg', '#ffffff');
            document.documentElement.style.setProperty('--secondary', '#e0e0e0');
            document.documentElement.style.setProperty('--tertiary', '#f0f0f0');
            document.documentElement.style.setProperty('--text', '#333333');
            document.documentElement.style.setProperty('--border', '#cccccc');
            this.elements.themeToggle.textContent = 'pgi';
        }
    }

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
            this.elements.fullscreenToggle.textContent = '⛶';
        } else {
            document.exitFullscreen();
            this.elements.fullscreenToggle.textContent = '⛶';
        }
    }

    saveGameToHistory(winner) {
        const game = {
            date: new Date().toISOString(),
            p1: {
                name: this.state.p1.name,
                time: this.formatTime(this.state.p1.time),
                moves: this.state.p1.moves
            },
            p2: {
                name: this.state.p2.name,
                time: this.formatTime(this.state.p2.time),
                moves: this.state.p2.moves
            },
            winner: winner,
            timeControl: `${this.formatTime(Math.max(this.state.p1.time, this.state.p2.time))}+${this.state.inc}s`
        };

        this.state.history.unshift(game);

        // Keep only last 20 games
        if (this.state.history.length > 20) {
            this.state.history = this.state.history.slice(0, 20);
        }

        // Save to localStorage
        localStorage.setItem('chessClockHistory', JSON.stringify(this.state.history));
    }

    loadHistory() {
        const savedHistory = localStorage.getItem('chessClockHistory');
        if (savedHistory) {
            this.state.history = JSON.parse(savedHistory);
            this.updateHistoryDisplay();
        }
    }

    updateHistoryDisplay() {
        if (this.state.history.length === 0) {
            this.elements.historyPanel.innerHTML = '<p>No games played yet</p>';
            return;
        }

        this.elements.historyPanel.innerHTML = '';

        this.state.history.forEach(game => {
            const item = document.createElement('div');
            item.className = 'history-item';

            const date = new Date(game.date);
            const dateStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString();

            item.innerHTML = `
                        <div>
                            <strong>${game.p1.name} vs ${game.p2.name}</strong><br>
                            <small>${dateStr} • ${game.timeControl}</small>
                        </div>
                        <div style="text-align: right;">
                            <strong>${game[`p${game.winner}`].name} won</strong><br>
                            <small>${game.p1.moves} - ${game.p2.moves} moves</small>
                        </div>
                    `;

            this.elements.historyPanel.appendChild(item);
        });
    }

    updateTournamentInfo() {
        this.elements.tournamentScore.textContent =
            `Best of ${this.state.settings.bestOf} | Score: ${this.state.tournament.p1Score} - ${this.state.tournament.p2Score}`;
    }

    setActive(player) {
        this.elements.players.forEach((el, i) => {
            el.classList.toggle('active', i === player - 1);
        });
    }

    updateDisplay() {
        // Batch DOM updates
        const times = [
            this.formatTime(this.state.p1.time),
            this.formatTime(this.state.p2.time)
        ];

        const moves = [
            `${this.state.p1.moves} moves`,
            `${this.state.p2.moves} moves`
        ];

        const increments = [
            `+${this.state.inc}s`,
            `+${this.state.inc}s`
        ];

        // Update times
        this.elements.times.forEach((el, i) => {
            el.textContent = times[i];

            // Warning states
            const time = i === 0 ? this.state.p1.time : this.state.p2.time;
            el.classList.toggle('warning', time > 0 && time <= 30);
            el.classList.toggle('danger', time > 0 && time <= 10);

            // Warning sound
            if (time > 0 && time <= 10 && Math.floor(time) !== Math.floor(time + 0.016)) {
                this.playSound(this.sounds.warning, 50);
            }
        });

        // Update moves
        this.elements.moves.forEach((el, i) => {
            el.textContent = moves[i];
            el.style.display = this.state.settings.showMoves ? 'block' : 'none';
        });

        // Update increments
        this.elements.increments.forEach((el, i) => {
            el.textContent = increments[i];
            el.style.display = this.state.settings.showIncrement ? 'block' : 'none';
        });

        // Update names
        this.elements.names.forEach((el, i) => {
            el.textContent = this.state[`p${i + 1}`].name;
        });
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    playSound(freq, duration = 100) {
        if (!this.state.settings.sound || !this.audioCtx) return;

        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();

        osc.connect(gain);
        gain.connect(this.audioCtx.destination);

        osc.frequency.value = freq;
        osc.type = 'sine';

        gain.gain.setValueAtTime(0.3, this.audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.audioCtx.currentTime + duration / 1000);

        osc.start(this.audioCtx.currentTime);
        osc.stop(this.audioCtx.currentTime + duration / 1000);
    }
}

// Initialize game
const game = new ChessClock();