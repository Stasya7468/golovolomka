const COLS = 8;
const ROWS = 8;
const CELL = 48;
const GRID_W = COLS * CELL;
const GRID_H = ROWS * CELL;
const OX = 48;
const OY = 60;
const CW = GRID_W + OX * 2;
const CH = GRID_H + OY + 40;
const TYPES = 6;
const COLORS = ['#4fc3f7', '#ef5350', '#66bb6a', '#fdd835', '#ff9800', '#bdbdbd'];
const LEVEL_GOALS = [
    null,
    { pieces: { 3: 10, 2: 15, 1: 10 } },
    { pieces: { 0: 12, 4: 10, 5: 8 } },
    { pieces: { 1: 12, 2: 12, 0: 12, 3: 8 } }
];
const LERP = 0.18;
const SETTLE = 0.5;

class Piece {
    constructor(type, col, row) {
        this.type = type;
        this.col = col;
        this.row = row;
        this.x = col * CELL;
        this.y = row * CELL;
        this.tx = this.x;
        this.ty = this.y;
        this.alive = true;
        this.alpha = 1;
        this.scale = 1;
        this.matched = false;
        this.fadeTimer = 0;
    }

    update() {
        this.x += (this.tx - this.x) * LERP;
        this.y += (this.ty - this.y) * LERP;
        if (Math.abs(this.x - this.tx) < SETTLE) this.x = this.tx;
        if (Math.abs(this.y - this.ty) < SETTLE) this.y = this.ty;
        if (this.matched) {
            this.fadeTimer--;
            this.alpha = Math.max(0, this.fadeTimer / 10);
            this.scale = 0.5 + 0.5 * (this.alpha);
            if (this.fadeTimer <= 0) this.alive = false;
        }
    }

    settled() {
        return this.x === this.tx && this.y === this.ty;
    }

    draw(ctx, img, selected = false) {
        if (!this.alive) return;
        ctx.save();
        ctx.globalAlpha = this.alpha;
        const s = CELL * this.scale;
        const d = (CELL - s) / 2;
        const px = OX + this.x + d;
        const py = OY + this.y + d;

        if (selected) {
            ctx.save();
            ctx.filter = 'brightness(0) invert(1)';
            const outline = 2;
            for (let ox = -outline; ox <= outline; ox++) {
                for (let oy = -outline; oy <= outline; oy++) {
                    if (ox === 0 && oy === 0) continue;
                    ctx.drawImage(img, px + ox, py + oy, s, s);
                }
            }
            ctx.restore();
        }

        if (this.matched) {
            ctx.shadowColor = COLORS[this.type];
            ctx.shadowBlur = 40 * this.alpha;
            ctx.globalCompositeOperation = 'lighter';
        }
        ctx.drawImage(img, px, py, s, s);
        ctx.restore();
    }
}

class Particle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 5;
        this.vy = (Math.random() - 0.5) * 5 - 1;
        this.life = 40 + Math.random() * 20;
        this.maxLife = this.life;
        this.size = 8 + Math.random() * 8;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.08;
        this.life--;
    }

    draw(ctx, img) {
        const a = Math.max(0, this.life / this.maxLife);
        if (a <= 0) return;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.drawImage(img, this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
        ctx.restore();
    }

    get dead() { return this.life <= 0; }
}

class Board {
    constructor(images) {
        this.images = images;
        this.grid = [];
    }

    create() {
        for (let r = 0; r < ROWS; r++) {
            this.grid[r] = [];
            for (let c = 0; c < COLS; c++) {
                let t;
                do { t = Math.floor(Math.random() * TYPES); }
                while (this.wouldMatch(r, c, t));
                this.grid[r][c] = new Piece(t, c, r);
            }
        }
    }

    wouldMatch(r, c, t) {
        if (c >= 2 && this.grid[r][c - 1].type === t && this.grid[r][c - 2].type === t) return true;
        if (r >= 2 && this.grid[r - 1][c].type === t && this.grid[r - 2][c].type === t) return true;
        return false;
    }

    get(r, c) {
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
        return this.grid[r][c];
    }

    matches() {
        const set = new Set();
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS - 2; c++) {
                const a = this.grid[r][c];
                const b = this.grid[r][c + 1];
                const cc = this.grid[r][c + 2];
                if (a.alive && b.alive && cc.alive && a.type === b.type && b.type === cc.type) {
                    set.add(`${r},${c}`); set.add(`${r},${c + 1}`); set.add(`${r},${c + 2}`);
                }
            }
        }
        for (let c = 0; c < COLS; c++) {
            for (let r = 0; r < ROWS - 2; r++) {
                const a = this.grid[r][c];
                const b = this.grid[r + 1][c];
                const cc = this.grid[r + 2][c];
                if (a.alive && b.alive && cc.alive && a.type === b.type && b.type === cc.type) {
                    set.add(`${r},${c}`); set.add(`${r + 1},${c}`); set.add(`${r + 2},${c}`);
                }
            }
        }
        return [...set].map(k => {
            const [r, c] = k.split(',').map(Number);
            return { r, c };
        });
    }

    mark(matches) {
        for (const { r, c } of matches) {
            this.grid[r][c].matched = true;
            this.grid[r][c].fadeTimer = 10;
        }
    }

    removeDead() {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (!this.grid[r][c].alive) this.grid[r][c] = null;
            }
        }
    }

    compact() {
        for (let c = 0; c < COLS; c++) {
            let wr = ROWS - 1;
            for (let r = ROWS - 1; r >= 0; r--) {
                if (this.grid[r][c] !== null) {
                    if (r !== wr) {
                        this.grid[r][c].row = wr;
                        this.grid[r][c].ty = wr * CELL;
                        this.grid[wr][c] = this.grid[r][c];
                        this.grid[r][c] = null;
                    }
                    wr--;
                }
            }
            for (let r = wr; r >= 0; r--) {
                const t = Math.floor(Math.random() * TYPES);
                const p = new Piece(t, c, r);
                p.y = -(wr - r + 1) * CELL;
                p.ty = r * CELL;
                this.grid[r][c] = p;
            }
        }
    }

    swap(r1, c1, r2, c2) {
        const a = this.grid[r1][c1];
        const b = this.grid[r2][c2];
        a.row = r2; a.col = c2;
        a.tx = c2 * CELL; a.ty = r2 * CELL;
        b.row = r1; b.col = c1;
        b.tx = c1 * CELL; b.ty = r1 * CELL;
        this.grid[r1][c1] = b;
        this.grid[r2][c2] = a;
    }

    swapGrid(r1, c1, r2, c2) {
        const tmp = this.grid[r1][c1];
        this.grid[r1][c1] = this.grid[r2][c2];
        this.grid[r2][c2] = tmp;
    }

    hasValidMove() {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS - 1; c++) {
                this.swapGrid(r, c, r, c + 1);
                const ok = this.matches().length > 0;
                this.swapGrid(r, c, r, c + 1);
                if (ok) return true;
            }
        }
        for (let r = 0; r < ROWS - 1; r++) {
            for (let c = 0; c < COLS; c++) {
                this.swapGrid(r, c, r + 1, c);
                const ok = this.matches().length > 0;
                this.swapGrid(r, c, r + 1, c);
                if (ok) return true;
            }
        }
        return false;
    }

    isSettled() {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const p = this.grid[r][c];
                if (p && !p.settled()) return false;
            }
        }
        return true;
    }

    allAnimDone() {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const p = this.grid[r][c];
                if (p && p.matched && p.alive) return false;
            }
        }
        return true;
    }

    update() {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (this.grid[r][c]) this.grid[r][c].update();
            }
        }
    }

    draw(ctx, sel) {
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                ctx.fillRect(OX + c * CELL, OY + r * CELL, CELL, CELL);
            }
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 1;
        for (let r = 0; r <= ROWS; r++) {
            ctx.beginPath();
            ctx.moveTo(OX, OY + r * CELL);
            ctx.lineTo(OX + GRID_W, OY + r * CELL);
            ctx.stroke();
        }
        for (let c = 0; c <= COLS; c++) {
            ctx.beginPath();
            ctx.moveTo(OX + c * CELL, OY);
            ctx.lineTo(OX + c * CELL, OY + GRID_H);
            ctx.stroke();
        }
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (this.grid[r][c]) {
                    const piece = this.grid[r][c];
                    const selected = sel && sel.r === r && sel.c === c;
                    piece.draw(ctx, this.images[piece.type], selected);
                }
            }
        }
    }
}

class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.canvas.width = CW;
        this.canvas.height = CH;
        this.score = 0;
        this.sel = null;
        this.lastSwap = null;
        this.images = [];
        this.board = null;
        this.particles = [];
        this.particleImg = null;
        this.particleYellow = null;
        this.level = 1;
        this.messageText = '';
        this.messageTimer = 0;
        this.state = 'idle';
        this.collected = {};
        this.assetUrls = [];
        this.gameStarted = false;
        this.audioCtx = null;
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) this.audioCtx = new Ctx();
        } catch (_) {}
        this.confirmSound = new Audio('assets/confirmation_001.ogg');
        this.confirmSound.preload = 'auto';
        this.levelCompleteSound = new Audio('assets/switch_004.ogg');
        this.levelCompleteSound.preload = 'auto';
        this.victorySound = new Audio('assets/jingles_PIZZI10.ogg');
        this.victorySound.preload = 'auto';
        this.pieceSound = new Audio('assets/glass_005.ogg');
        this.pieceSound.preload = 'auto';
        this.btnDefault = null;
        this.btnSelected = null;
        this.mouseX = 0;
        this.mouseY = 0;
        this.btnRect = { x: (CW - 200) / 2, y: CH / 2 + 30, w: 200, h: 60 };
    }

    playSound(audio, fallback) {
        if (!audio) {
            fallback?.();
            return;
        }
        audio.currentTime = 0;
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
            p.catch(() => fallback?.());
        }
    }

    ensureAudio() {
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
            this.audioCtx.resume().catch(() => {});
        }
    }

    playTone(freq, duration, type = 'sine') {
        if (!this.audioCtx) return;
        const t0 = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.12, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + duration);
    }

    playConfirm() {
        this.ensureAudio();
        this.playTone(523, 0.08);
    }

    playError() {
        this.ensureAudio();
        this.playTone(180, 0.12, 'square');
    }

    playLevelComplete() {
        this.ensureAudio();
        this.playSound(this.levelCompleteSound);
    }

    playVictory() {
        this.ensureAudio();
        this.playSound(this.victorySound);
    }

    playPieceClick() {
        this.ensureAudio();
        this.playSound(this.pieceSound);
    }

    load(assets) {
        this.assetUrls = assets.slice();
        let loaded = 0;
        const check = () => {
            loaded++;
            if (loaded === TYPES + 4) this.startMenu();
        };
        this.particleImg = new Image();
        this.particleImg.src = 'assets/particleWhite_7.png';
        this.particleImg.onload = check;
        this.particleYellow = new Image();
        this.particleYellow.src = 'assets/particleYellow_3.png';
        this.particleYellow.onload = check;
        this.btnDefault = new Image();
        this.btnDefault.src = 'assets/buttonDefault.png';
        this.btnDefault.onload = check;
        this.btnSelected = new Image();
        this.btnSelected.src = 'assets/buttonSelected.png';
        this.btnSelected.onload = check;
        for (let i = 0; i < TYPES; i++) {
            const img = new Image();
            img.src = assets[i];
            img.onload = check;
            this.images.push(img);
        }
    }

    initLevel() {
        this.score = 0;
        document.getElementById('score-val').textContent = '0';
        this.collected = {};
        const goals = LEVEL_GOALS[this.level].pieces;
        for (const t of Object.keys(goals)) {
            this.collected[Number(t)] = 0;
        }
        this.buildGoalUI(goals);
        document.getElementById('level-val').textContent = this.level;
    }

    buildGoalUI(goals) {
        const container = document.getElementById('goals');
        container.innerHTML = '';
        for (const [typeStr, need] of Object.entries(goals)) {
            const type = Number(typeStr);
            const div = document.createElement('div');
            div.className = 'goal';
            div.dataset.type = type;
            const img = document.createElement('img');
            img.className = 'goal-img';
            img.src = this.assetUrls[type];
            const span = document.createElement('span');
            span.className = 'goal-count';
            span.textContent = `0 / ${need}`;
            div.appendChild(img);
            div.appendChild(span);
            container.appendChild(div);
        }
    }

    updateGoalUI() {
        const goals = LEVEL_GOALS[this.level].pieces;
        document.querySelectorAll('#goals .goal').forEach((el) => {
            const type = Number(el.dataset.type);
            const span = el.querySelector('.goal-count');
            const need = goals[type];
            const have = this.collected[type] || 0;
            span.textContent = `${have} / ${need}`;
        });
    }

    countMatched(matches) {
        const goals = LEVEL_GOALS[this.level].pieces;
        for (const { r, c } of matches) {
            const p = this.board.get(r, c);
            if (!p) continue;
            const t = p.type;
            if (this.collected[t] === undefined) continue;
            const need = goals[t];
            if (this.collected[t] >= need) continue;
            this.collected[t]++;
        }
        this.updateGoalUI();
    }

    checkLevelComplete() {
        const goals = LEVEL_GOALS[this.level].pieces;
        for (const [typeStr, need] of Object.entries(goals)) {
            if ((this.collected[Number(typeStr)] || 0) < need) return;
        }
        this.state = 'level-complete';
        this.messageText = `Уровень ${this.level} пройден!`;
        this.messageTimer = 120;
        this.playLevelComplete();
    }

    nextLevel() {
        this.messageText = '';
        this.level++;
        if (this.level >= LEVEL_GOALS.length || !LEVEL_GOALS[this.level]) {
            this.state = 'victory';
            this.messageText = 'Поздравляем! Ты молодец!';
            this.playVictory();
            return;
        }
        this.initLevel();
        this.board.create();
        this.state = 'idle';
        this.sel = null;
    }

    resetLevel() {
        this.board.create();
        this.state = 'idle';
        this.sel = null;
        this.lastSwap = null;
    }

    click(e) {
        this.ensureAudio();
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        const bx = this.btnRect.x;
        const by = this.btnRect.y;
        const bw = this.btnRect.w;
        const bh = this.btnRect.h;
        const inBtn = x >= bx && x <= bx + bw && y >= by && y <= by + bh;

        if (this.state === 'start' || this.state === 'victory') {
            if (inBtn) {
                this.level = this.state === 'victory' ? 1 : this.level;
                this.score = 0;
                this.particles = [];
                this.messageText = '';
                document.getElementById('score-val').textContent = '0';
                this.initLevel();
                this.board = new Board(this.images);
                this.board.create();
                this.state = 'idle';
                this.sel = null;
            }
            return;
        }
        if (this.state !== 'idle') return;
        const c = Math.floor((x - OX) / CELL);
        const r = Math.floor((y - OY) / CELL);
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) {
            this.sel = null;
            return;
        }

        const piece = this.board.get(r, c);
        if (!piece || !piece.alive) {
            this.sel = null;
            return;
        }

        this.playPieceClick();

        if (!this.sel) {
            this.sel = { r, c };
            return;
        }
        if (this.sel.r === r && this.sel.c === c) {
            this.sel = null;
            return;
        }
        const dr = Math.abs(this.sel.r - r);
        const dc = Math.abs(this.sel.c - c);
        if (dr + dc !== 1) {
            this.sel = { r, c };
            return;
        }

        const r1 = this.sel.r;
        const c1 = this.sel.c;
        this.board.swap(r1, c1, r, c);
        this.lastSwap = { r1, c1, r2: r, c2: c };
        this.state = 'swapping';
        this.sel = null;
    }

    startMenu() {
        this.state = 'start';
        this.board = new Board(this.images);
        this.board.create();
        this.initLevel();
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const scaleX = this.canvas.width / rect.width;
            const scaleY = this.canvas.height / rect.height;
            this.mouseX = (e.clientX - rect.left) * scaleX;
            this.mouseY = (e.clientY - rect.top) * scaleY;
        });
        this.canvas.addEventListener('click', (e) => this.click(e));
        this.loop();
    }

    start() {
        this.state = 'idle';
        this.board = new Board(this.images);
        this.board.create();
        this.initLevel();
    }

    spawnParticles(matches) {
        for (const { r, c } of matches) {
            const cx = OX + c * CELL + CELL / 2;
            const cy = OY + r * CELL + CELL / 2;
            for (let i = 0; i < 4; i++) {
                this.particles.push(new Particle(cx, cy));
            }
        }
    }

    update() {
        if (this.board) this.board.update();
        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update();
            if (this.particles[i].dead) this.particles.splice(i, 1);
        }

        if (this.state === 'level-complete') {
            this.messageTimer--;
            if (this.messageTimer <= 0) this.nextLevel();
            return;
        }

        if (this.state === 'victory') {
            if (Math.random() < 0.4) {
                const cx = Math.random() * CW;
                const cy = Math.random() * CH;
                this.particles.push(new Particle(cx, cy));
            }
            return;
        }

        if (this.state === 'swapping' && this.board.isSettled()) {
            const m = this.board.matches();
            if (m.length > 0) {
                this.playConfirm();
                this.score += m.length * 10;
                document.getElementById('score-val').textContent = this.score;
                this.countMatched(m);
                this.board.mark(m);
                this.spawnParticles(m);
                this.state = 'removing';
            } else {
                this.playError();
                const s = this.lastSwap;
                this.board.swap(s.r1, s.c1, s.r2, s.c2);
                this.lastSwap = null;
                this.state = 'returning';
            }
        }

        if (this.state === 'returning' && this.board.isSettled()) {
            this.lastSwap = null;
            this.state = 'idle';
            this.checkLevelComplete();
            if (this.state === 'idle' && !this.board.hasValidMove()) this.resetLevel();
        }

        if (this.state === 'removing' && this.board.allAnimDone()) {
            this.board.removeDead();
            this.board.compact();
            this.state = 'dropping';
        }

        if (this.state === 'dropping' && this.board.isSettled()) {
            const m = this.board.matches();
            if (m.length > 0) {
                this.playConfirm();
                this.score += m.length * 10;
                document.getElementById('score-val').textContent = this.score;
                this.countMatched(m);
                this.board.mark(m);
                this.spawnParticles(m);
                this.state = 'removing';
            } else {
                this.state = 'idle';
                this.checkLevelComplete();
                if (this.state === 'idle' && !this.board.hasValidMove()) this.resetLevel();
            }
        }
    }

    render() {
        const ctx = this.ctx;
        ctx.fillStyle = '#2a2a3e';
        ctx.fillRect(0, 0, CW, CH);

        if (this.state === 'start') {
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(0, 0, CW, CH);
            const bx = this.btnRect.x;
            const by = this.btnRect.y;
            const bw = this.btnRect.w;
            const bh = this.btnRect.h;
            const hover = this.mouseX >= bx && this.mouseX <= bx + bw && this.mouseY >= by && this.mouseY <= by + bh;
            ctx.drawImage(hover ? this.btnSelected : this.btnDefault, bx, by, bw, bh);
            ctx.fillStyle = '#000';
            ctx.font = 'bold 20px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Start', bx + bw / 2, by + bh / 2);
            return;
        }

        if (this.board && this.state !== 'victory') this.board.draw(ctx, this.sel);

        const pImg = this.state === 'victory' ? this.particleYellow : this.particleImg;
        for (const p of this.particles) {
            p.draw(ctx, pImg);
        }

        if (this.messageText) {
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(0, 0, CW, CH);
            ctx.fillStyle = '#FFD700';
            ctx.font = 'bold 32px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = '#FFD700';
            ctx.shadowBlur = 20;
            ctx.fillText(this.messageText, CW / 2, CH / 2 - 20);
            ctx.shadowBlur = 0;
            if (this.state === 'victory') {
                const bx = this.btnRect.x;
                const by = this.btnRect.y;
                const bw = this.btnRect.w;
                const bh = this.btnRect.h;
                const hover = this.mouseX >= bx && this.mouseX <= bx + bw && this.mouseY >= by && this.mouseY <= by + bh;
                ctx.drawImage(hover ? this.btnSelected : this.btnDefault, bx, by, bw, bh);
                ctx.fillStyle = '#000';
                ctx.font = 'bold 20px Segoe UI, sans-serif';
                ctx.fillText('Начать заново', bx + bw / 2, by + bh / 2);
            }
            ctx.restore();
        }
    }

    loop() {
        this.update();
        this.render();
        requestAnimationFrame(() => this.loop());
    }
}
