/**
 * Whispers of the Garden - Unified Game Engine
 * Features: Multi-phase progression, X/Z attack keys, and Ethan-focused controls.
 */

class UIManager {
    constructor() {
        this.combatScreen = document.getElementById('combat-screen');
        this.logEl = document.getElementById('combat-log');
        this.hpBar = document.getElementById('hp-bar');
        this.toastContainer = document.getElementById('toast-container');
        this.victoryModal = document.getElementById('victory-modal');
        this.setupActions();
    }

    setupActions() {
        const btn = document.getElementById('btn-strike');
        if (btn) btn.onclick = () => this.executeAttack();
    }

    executeAttack() {
        if (window.gameInstance && window.gameInstance.state === 'COMBAT') {
            const boss = window.gameInstance.entities.boss;
            boss.hp -= 25;
            this.log(`Ethan desfere um golpe tático! Boss: ${Math.max(0, boss.hp)}%`);
            if (boss.hp <= 0) window.gameInstance.nextPhase();
        }
    }

    toast(message) {
        const div = document.createElement('div');
        div.className = 'player-card';
        div.style.marginTop = '10px';
        div.textContent = message;
        this.toastContainer.appendChild(div);
        setTimeout(() => div.remove(), 4000);
    }

    showCombat() { this.combatScreen.classList.remove('hidden'); }
    hideCombat() { this.combatScreen.classList.add('hidden'); }
    log(msg) { this.logEl.textContent = msg; }
    showVictory() {
        this.hideCombat();
        this.victoryModal.classList.remove('hidden');
    }
}

class EntityManager {
    constructor() {
        this.player = { x: 200, y: 0, w: 200, h: 320, vx: 0, vy: 0, hasSword: false, flip: false, grounded: false };
        this.sword = { x: 600, y: 0, w: 100, h: 100, active: true };
        this.boss = { x: 2000, y: 0, w: 500, h: 550, active: false, hp: 100 }; // Boss hidden initially
        this.gravity = 1.0;
        this.keys = {};
        this.assets = {};
        this.setupInput();
    }

    setupInput() {
        window.addEventListener('keydown', e => {
            this.keys[e.code] = true;
            // Attack with X or Z
            if (e.code === 'KeyX' || e.code === 'KeyZ') {
                if (window.gameInstance && window.gameInstance.state === 'COMBAT') {
                    window.gameInstance.ui.executeAttack();
                }
            }
        });
        window.addEventListener('keyup', e => this.keys[e.code] = false);
        
        const bind = (id, key) => {
            const el = document.getElementById(id);
            if (el) {
                el.onmousedown = el.ontouchstart = (e) => { e.preventDefault(); this.keys[key] = true; };
                el.onmouseup = el.ontouchend = (e) => { e.preventDefault(); this.keys[key] = false; };
            }
        };
        bind('m-left', 'KeyA'); bind('m-right', 'KeyD'); bind('m-jump', 'Space');
        bind('m-action', 'KeyX'); // Map mobile action to X
    }

    update(engine) {
        const p = this.player;
        const groundY = engine.canvas.height - 50;

        // ETHAN MOVEMENT (only applies to p.x)
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) { p.vx = -10; p.flip = true; }
        else if (this.keys['KeyD'] || this.keys['ArrowRight']) { p.vx = 10; p.flip = false; }
        else { p.vx *= 0.8; }
        p.x += p.vx;

        if ((this.keys['Space'] || this.keys['ArrowUp'] || this.keys['KeyW']) && p.grounded) { p.vy = -25; p.grounded = false; }
        p.vy += this.gravity;
        p.y += p.vy;

        if (p.y + p.h > groundY) { p.y = groundY - p.h; p.vy = 0; p.grounded = true; }
        
        // Items and Boss stay fixed relative to ground (they don't "walk")
        this.sword.y = groundY - this.sword.h;
        this.boss.y = groundY - this.boss.h;
    }

    render(ctx, camX) {
        // Render Sword
        if (this.sword.active) {
            if (this.assets.sword) ctx.drawImage(this.assets.sword, this.sword.x - camX, this.sword.y, this.sword.w, this.sword.h);
            else { ctx.fillStyle = 'yellow'; ctx.fillRect(this.sword.x - camX, this.sword.y, this.sword.w, this.sword.h); }
        }
        // Render Boss
        if (this.boss.active) {
            if (this.assets.boss) ctx.drawImage(this.assets.boss, this.boss.x - camX, this.boss.y, this.boss.w, this.boss.h);
            else { ctx.fillStyle = 'red'; ctx.fillRect(this.boss.x - camX, this.boss.y, this.boss.w, this.boss.h); }
        }
        // Render Ethan
        if (this.assets.player) {
            ctx.save();
            if (this.player.flip) {
                ctx.scale(-1, 1);
                ctx.drawImage(this.assets.player, -(this.player.x - camX) - this.player.w, this.player.y, this.player.w, this.player.h);
            } else {
                ctx.drawImage(this.assets.player, this.player.x - camX, this.player.y, this.player.w, this.player.h);
            }
            ctx.restore();
        } else {
            ctx.fillStyle = 'blue'; ctx.fillRect(this.player.x - camX, this.player.y, this.player.w, this.player.h);
        }
    }
}

class Engine {
    constructor() {
        this.canvas = document.getElementById('game-viewport');
        this.ctx = this.canvas.getContext('2d');
        this.ui = new UIManager();
        this.entities = new EntityManager();
        this.state = 'EXPLORATION';
        this.phase = 1;
        this.camera = { x: 0 };
        this.assets = {};
        this.isReady = false;
        this.resize();
        window.addEventListener('resize', () => this.resize());
        window.gameInstance = this;
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    async loadAssets() {
        const manifest = {
            player: 'assets/ethan.png',
            bg1: 'assets/cenario 1.png',
            bg2: 'assets/cenario 2.png',
            bg3: 'assets/cenario 3.png',
            boss: 'assets/boss.png',
            boss2: 'assets/boss 2.png',
            boss3: 'assets/boss 3.png',
            sword: 'assets/espada.png'
        };
        const promises = Object.entries(manifest).map(([name, src]) => {
            return new Promise(resolve => {
                const img = new Image();
                img.onload = () => { this.assets[name] = img; resolve(); };
                img.onerror = () => resolve();
                img.src = src;
            });
        });
        await Promise.all(promises);
        this.entities.assets = this.assets;
        this.isReady = true;
    }

    update() {
        if (this.state === 'EXPLORATION') {
            this.entities.update(this);
            this.camera.x = this.entities.player.x - this.canvas.width / 2;
            
            // Interaction: Sword
            if (this.entities.sword.active && Math.abs(this.entities.player.x - this.entities.sword.x) < 150) {
                this.entities.sword.active = false;
                this.entities.player.hasSword = true;
                this.entities.boss.active = true;
                this.ui.toast("Ethan recuperou a Espada! Pressione X/Z para atacar.");
            }
            
            // Interaction: Boss Encounter
            if (this.entities.boss.active && Math.abs(this.entities.player.x - this.entities.boss.x) < 500) {
                this.state = 'COMBAT';
                this.ui.showCombat();
                this.ui.log(`Fase ${this.phase}: O Guardião bloqueia seu caminho! Pressione X ou Z.`);
            }
        }
    }

    nextPhase() {
        this.phase++;
        if (this.phase > 3) {
            this.onVictory();
        } else {
            this.ui.toast(`Fase ${this.phase - 1} Concluída! Avançando...`);
            this.state = 'EXPLORATION';
            this.ui.hideCombat();
            
            // Reset Positions
            this.entities.player.x = 200;
            this.entities.boss.hp = 100 + (this.phase * 20); // Scale HP
            this.entities.boss.x = 2500;
            this.entities.boss.active = true; // Boss stays active in next phases
            
            // Update Boss Asset if available
            const bossAsset = this.phase === 2 ? this.assets.boss2 : this.assets.boss3;
            if (bossAsset) this.entities.assets.boss = bossAsset;
        }
    }

    draw() {
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Background based on Phase
        const bg = this.assets['bg' + this.phase] || this.assets.bg1;
        if (bg) this.ctx.drawImage(bg, 0, 0, this.canvas.width, this.canvas.height);
        
        this.entities.render(this.ctx, this.camera.x);
    }

    gameLoop() {
        this.update();
        this.draw();
        requestAnimationFrame(() => this.gameLoop());
    }

    async start() {
        await this.loadAssets();
        this.gameLoop();
    }

    onVictory() {
        this.state = 'VICTORY';
        this.ui.showVictory();
    }
}

window.addEventListener('load', () => {
    const game = new Engine();
    game.start();
});
