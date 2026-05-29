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

    draw(ctx, img) {
        if (!this.alive) return;
        ctx.save();
        ctx.globalAlpha = this.alpha;
        const s = CELL * this.scale;
        const d = (CELL - s) / 2;
        if (this.matched) {
            ctx.shadowColor = COLORS[this.type];
            ctx.shadowBlur = 40 * this.alpha;
            ctx.globalCompositeOperation = 'lighter';
        }
        ctx.drawImage(img, OX + this.x + d, OY + this.y + d, s, s);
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

    draw(ctx) {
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
                    this.grid[r][c].draw(ctx, this.images[this.grid[r][c].type]);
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
        this.state = 'load';
        this.sel = null;
        this.lastSwap = null;
        this.images = [];
        this.board = null;
        this.particles = [];
        this.particleImg = null;
    }

    load(assets) {
        let loaded = 0;
        const check = () => {
            loaded++;
            if (loaded === TYPES + 1) this.start();
        };
        this.particleImg = new Image();
        this.particleImg.src = 'assets/particleWhite_7.png';
        this.particleImg.onload = check;
        for (let i = 0; i < TYPES; i++) {
            const img = new Image();
            img.src = assets[i];
            img.onload = check;
            this.images.push(img);
        }
    }

    start() {
        this.board = new Board(this.images);
        this.board.create();
        this.state = 'idle';
        this.loop();
        this.canvas.addEventListener('click', (e) => this.click(e));
    }

    click(e) {
        if (this.state !== 'idle' && this.state !== 'selected') return;
        const rect = this.canvas.getBoundingClientRect();
        const sx = (e.clientX - rect.left) * (CW / rect.width);
        const sy = (e.clientY - rect.top) * (CH / rect.height);
        const c = Math.floor((sx - OX) / CELL);
        const r = Math.floor((sy - OY) / CELL);
        if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;
        if (!this.board.get(r, c) || !this.board.get(r, c).alive) return;

        if (this.sel === null) {
            this.sel = { r, c };
            this.state = 'selected';
        } else {
            const sr = this.sel.r;
            const sc = this.sel.c;
            if (r === sr && c === sc) {
                this.sel = null;
                this.state = 'idle';
                return;
            }
            if (Math.abs(r - sr) + Math.abs(c - sc) === 1) {
                this.lastSwap = { r1: sr, c1: sc, r2: r, c2: c };
                this.board.swap(sr, sc, r, c);
                this.state = 'swapping';
                this.sel = null;
            } else {
                this.sel = { r, c };
            }
        }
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

        if (this.state === 'swapping' && this.board.isSettled()) {
            const m = this.board.matches();
            if (m.length > 0) {
                this.score += m.length * 10;
                document.getElementById('score-val').textContent = this.score;
                this.board.mark(m);
                this.spawnParticles(m);
                this.state = 'removing';
            } else {
                const s = this.lastSwap;
                this.board.swap(s.r1, s.c1, s.r2, s.c2);
                this.lastSwap = null;
                this.state = 'returning';
            }
        }

        if (this.state === 'returning' && this.board.isSettled()) {
            this.lastSwap = null;
            this.state = 'idle';
        }

        if (this.state === 'removing' && this.board.allAnimDone()) {
            this.board.removeDead();
            this.board.compact();
            this.state = 'dropping';
        }

        if (this.state === 'dropping' && this.board.isSettled()) {
            const m = this.board.matches();
            if (m.length > 0) {
                this.score += m.length * 10;
                document.getElementById('score-val').textContent = this.score;
                this.board.mark(m);
                this.spawnParticles(m);
                this.state = 'removing';
            } else {
                this.state = 'idle';
            }
        }
    }

    render() {
        const ctx = this.ctx;
        ctx.fillStyle = '#2a2a3e';
        ctx.fillRect(0, 0, CW, CH);

        if (this.board) this.board.draw(ctx);

        for (const p of this.particles) {
            p.draw(ctx, this.particleImg);
        }

        if (this.sel) {
            const p = this.board.get(this.sel.r, this.sel.c);
            if (p && p.alive) {
                ctx.strokeStyle = '#f0c040';
                ctx.lineWidth = 2.5;
                ctx.shadowColor = '#f0c040';
                ctx.shadowBlur = 8;
                ctx.strokeRect(OX + p.x + 1, OY + p.y + 1, CELL - 2, CELL - 2);
                ctx.shadowBlur = 0;
            }
        }
    }

    loop() {
        this.update();
        this.render();
        requestAnimationFrame(() => this.loop());
    }
}
