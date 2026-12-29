import Phaser from 'phaser';
import LEVELS from '../Levels/levels.js';
import { makeMaze, bfs, firstStep, neighbours } from './maze.js';
import { setup, show, held } from './ui.js';
import { play, startAudio } from './audio.js';
import * as Art from './art.js';
import '@fontsource/cinzel-decorative/700.css';

// any PNG placed in these folders is used automatically
const art = import.meta.glob(['../Player/*.png', '../Enemies/**/*.png', '../Allies/*.png', '../player-walking-direction/*.png'], { eager: true, query: '?url', import: 'default' });
const n = +document.body.dataset.level, L = LEVELS[n-1], T = 48, SPEED = 4 * T;
const mid = c => c * T + T / 2, pick = a => a[Math.random() * a.length | 0];
const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

class Game extends Phaser.Scene {
  preload() { for (const [p, url] of Object.entries(art)) this.load.image(p.slice(3, -4), url); }

  // use the PNG if present, otherwise the drawn art
  actor(key, paint, x, y) {
    return this.add.image(x, y, Art.draw(this, key, 80, 96, paint)).setDisplaySize(40, 48).setDepth(2);
  }

  burst(x, y, color, count = 14, spread = 40) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 7, d = spread * (.4 + Math.random());
      const dot = this.add.circle(x, y, 2 + Math.random() * 3, color).setDepth(5);
      this.tweens.add({ targets: dot, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, duration: 400 + Math.random() * 400, onComplete: () => dot.destroy() });
    }
  }

  wave(o, color, from = 8, to = 56) {
    const c = this.add.circle(o.x, o.y, from).setStrokeStyle(3, color).setDepth(5);
    this.tweens.add({ targets: c, radius: to, alpha: 0, duration: 550, onUpdate: () => c.setPosition(o.x, o.y), onComplete: () => c.destroy() });
  }

  create() {
    const g = this.grid = makeMaze(L.size, L.seed);
    const decos = Art.tileset(this, n, L.floor, L.wall);
    const hash = (x, y) => (x * 73856093 ^ y * 19349663) >>> 3;
    const tiles = g.map((row, y) => row.map((w, x) => w ? 4 + (hash(x, y) % 7 ? 0 : 1) : hash(x, y) % 4));
    const map = this.make.tilemap({ data: tiles, tileWidth: T, tileHeight: T });
    map.createLayer(0, map.addTilesetImage('tiles'), 0, 0);
    g.forEach((row, y) => row.forEach((w, x) => {
      const h = hash(y, x);
      if (w || h % 17 || x + y < 4) return;
      const d = this.add.image(mid(x), mid(y), decos[(h >>> 5) % decos.length]);
      if (d.texture.key === 'deco0' && n === 2) this.tweens.add({ targets: d, alpha: .65, duration: 180 + h % 200, yoyo: true, repeat: -1 });
    }));
    const { dist, cells } = bfs(g, [1,1]);
    this.exit = cells.at(-1);
    const [ex, ey] = this.exit.map(mid);
    Art.doorArt(this);
    this.door = this.add.image(ex, ey - 8, 'arch').setDisplaySize(50, 58).setDepth(1);
    this.leaves = [-1, 1].map(side => this.add.image(ex + side * 15.5, ey - 7, 'leaf').setOrigin(side < 0 ? 0 : 1, .5).setDisplaySize(15.5, 43).setFlipX(side > 0).setDepth(1));
    this.add.text(ex, ey - 48, L.door, { fontFamily: 'Cinzel Decorative, Georgia', fontStyle: 'bold', fontSize: '14px', color: '#ffd9a0', stroke: '#000', strokeThickness: 4 }).setOrigin(.5).setDepth(4);

    if (!this.textures.exists('Player/player')) for (const face of ['front', 'back', 'left', 'right']) {
      Art.draw(this, 'idle-' + face, 80, 96, Art.explorer(face, 0));
      for (const [name, step] of [['left', -1], ['right', 1]]) Art.draw(this, `player-walking-direction/${face}-${name}step`, 80, 96, Art.explorer(face, step));
    }
    this.face = 'front';
    this.player = this.actor('Player/player', Art.explorer('front', 0), mid(1), mid(1));
    const far = cells.filter(([x,y]) => dist[y*L.size+x] > 18);
    this.enemies = [];
    for (let t = 1; t <= L.types; t++) for (let i = 0; i < L.each; i++) {
      const cell = pick(far);
      const [kind, color] = Art.ROSTER[n-1][t-1];
      const s = this.actor(`Enemies/level${n}enemy/Enemy${t}`, Art.monsters[kind](color), mid(cell[0]), mid(cell[1]));
      this.enemies.push({ s, cell, to: cell, last: cell, seen: null });
    }

    Object.assign(this, { inv: 0, shield: 0, friendTime: 0, left: L.ally.count, next: Phaser.Math.Between(6, 15), item: null, friend: null, trail: [], cool: 0, over: false, step: 0 });
    this.ring = this.add.graphics().setDepth(3);
    this.setupCamera();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');

    const pause = () => {
      if (this.over) return;
      this.scene.pause();
      show('Paused', [['Resume', () => { show(); this.scene.resume(); }], ['Restart level', () => location.reload()],
        ['Fullscreen', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()],
        ['Level select', () => location.href = 'level-select.html']]);
    };
    setup(pause);
    startAudio(n);
    this.clock = this.stepSound = this.enemySound = 0;
    this.input.keyboard.on('keydown-ESC', pause);
    window.maze = this;
  }

  // free camera: drag to look around, pinch or wheel to zoom at that spot
  setupCamera() {
    const el = this.game.canvas, touches = new Map();
    this.view = { x: this.player.x, y: this.player.y, z: 1, vx: 0, vy: 0, free: false, t: 0, touches };
    el.style.touchAction = 'none';
    const gesture = () => {
      const [a, b = a] = [...touches.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    el.addEventListener('pointerdown', e => {
      el.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.view.vx = this.view.vy = 0;
    });
    el.addEventListener('pointermove', e => {
      if (!touches.has(e.pointerId)) return;
      const old = gesture();
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const now = gesture(), v = this.view;
      if (touches.size === 1 && !v.free && Math.hypot(now.x - old.x, now.y - old.y) < 2) return;
      this.moveView(old, now, old.d && now.d ? now.d / old.d : 1);
      const dt = Math.max(e.timeStamp - v.t, 8) / 1000;
      v.t = e.timeStamp;
      v.vx = touches.size === 1 ? (old.x - now.x) / v.z / dt : 0;
      v.vy = touches.size === 1 ? (old.y - now.y) / v.z / dt : 0;
    });
    const end = e => {
      touches.delete(e.pointerId);
      if (e.timeStamp - this.view.t > 80) this.view.vx = this.view.vy = 0;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', e => {
      e.preventDefault();
      const at = { x: e.clientX, y: e.clientY };
      this.moveView(at, at, Math.exp(-e.deltaY * .0015));
    }, { passive: false });
  }

  // keep the maze point that was under "from" underneath "to"
  moveView(from, to, factor) {
    const v = this.view, { width, height } = this.scale;
    const wx = v.x + (from.x - width / 2) / v.z, wy = v.y + (from.y - height / 2) / v.z;
    v.z = Phaser.Math.Clamp(v.z * factor, Math.min(width, height) / (L.size * T), 2);
    v.x = wx - (to.x - width / 2) / v.z;
    v.y = wy - (to.y - height / 2) / v.z;
    v.free = true;
    this.applyView();
  }

  applyView() {
    const v = this.view, cam = this.cameras.main, size = L.size * T;
    const clamp = (c, screen) => screen / v.z >= size ? size / 2 : Phaser.Math.Clamp(c, screen / v.z / 2, size - screen / v.z / 2);
    v.x = clamp(v.x, this.scale.width);
    v.y = clamp(v.y, this.scale.height);
    cam.setZoom(v.z).centerOn(v.x, v.y);
  }

  updateView(moving, dt) {
    const v = this.view;
    if (!v.touches.size) {
      if (moving) v.free = false; // walking brings the camera back to the player
      if (!v.free) {
        const t = 1 - Math.exp(-8 * dt);
        v.x += (this.player.x - v.x) * t; v.y += (this.player.y - v.y) * t;
      } else {
        v.x += v.vx * dt; v.y += v.vy * dt;
        const slow = Math.exp(-6 * dt); v.vx *= slow; v.vy *= slow;
      }
    }
    this.applyView();
  }

  open(x, y) { return this.grid[y / T | 0]?.[x / T | 0] === 0; }
  fits(x, y) { return [-14, 14].every(a => [-14, 14].every(b => this.open(x+a, y+b))); }
  sees(a, b) {
    const d = near(a, b);
    for (let i = 0; i < d; i += 8) if (!this.open(a.x + (b.x-a.x)*i/d, a.y + (b.y-a.y)*i/d)) return false;
    return d < 9 * T;
  }
  cellOf(o) { return [o.x / T | 0, o.y / T | 0]; }

  update(_, ms) {
    if (this.over) return;
    const dt = Math.min(ms, 50) / 1000, p = this.player, k = this.keys;
    this.clock += dt;
    const wasInv = this.inv, wasShield = this.shield;
    for (const v of ['inv', 'shield', 'friendTime', 'cool']) this[v] = Math.max(0, this[v] - dt);
    const dx = (k.D.isDown || k.RIGHT.isDown || held.right ? 1 : 0) - (k.A.isDown || k.LEFT.isDown || held.left ? 1 : 0);
    const dy = dx ? 0 : (k.S.isDown || k.DOWN.isDown || held.down ? 1 : 0) - (k.W.isDown || k.UP.isDown || held.up ? 1 : 0);
    const s = SPEED * dt;
    if (dx || dy) {
      if (this.fits(p.x + dx*s, p.y + dy*s)) { p.x += dx*s; p.y += dy*s; this.trail.push([p.x, p.y]); if (this.trail.length > 14) this.trail.shift(); }
      else { // slide towards the corridor centre so turning is easy
        const axis = dx ? 'y' : 'x', off = mid(p[axis] / T | 0) - p[axis];
        if (this.open(mid(p.x / T | 0) + dx*T, mid(p.y / T | 0) + dy*T)) p[axis] += Phaser.Math.Clamp(off, -s, s);
      }
      this.step += dt;
      if ((this.stepSound -= dt) <= 0) { play('step'); this.stepSound = .28; }
      const face = this.face = dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'back' : 'front';
      const key = `player-walking-direction/${face}-${(this.step * 6 | 0) % 2 ? 'left' : 'right'}step`;
      p.setTexture(this.textures.exists(key) ? key : 'Player/player').setDisplaySize(40, 48);
    } else p.setTexture(this.textures.exists('idle-' + this.face) && this.face !== 'front' ? 'idle-' + this.face : 'Player/player').setDisplaySize(40, 48 + Math.sin(this.clock * 3));
    if (wasInv && !this.inv) { play('visible'); this.burst(p.x, p.y, 0xd8c8ff); }
    if (wasShield && !this.shield) { play('shieldEnd'); this.burst(p.x, p.y, 0x7fd8ff, 24); this.wave(p, 0x7fd8ff, 30, 70); }
    p.setAlpha(this.inv ? .3 + Math.sin(this.clock * 8) * .08 : 1);
    this.updateView(dx || dy, dt);

    this.updateAlly(dt);
    let closest = 8 * T;
    for (const e of this.enemies) {
      closest = Math.min(closest, near(e.s, p));
      e.s.setDisplaySize(40, 48 + Math.sin(this.clock * 7 + e.s.x / 30) * 2.5).setFlipX(e.to[0] < e.last[0]);
      if (!this.inv && !this.shield && this.sees(e.s, p)) e.seen = this.cellOf(p);
      if (this.inv || this.shield) e.seen = null;
      let tx = mid(e.to[0]), ty = mid(e.to[1]);
      if (e.s.x === tx && e.s.y === ty) {
        const from = e.to;
        if (e.seen && String(e.seen) === String(from)) e.seen = null;
        const opts = neighbours(this.grid, ...from);
        const onward = opts.filter(c => String(c) !== String(e.last));
        if (this.shield && near(e.s, p) < 3*T) e.to = opts.sort((a, b) => Math.hypot(mid(b[0])-p.x, mid(b[1])-p.y) - Math.hypot(mid(a[0])-p.x, mid(a[1])-p.y))[0];
        else e.to = e.seen ? firstStep(this.grid, from, e.seen) : pick(onward.length ? onward : opts);
        e.last = from; tx = mid(e.to[0]); ty = mid(e.to[1]);
      }
      const v = SPEED * L.speed * dt;
      e.s.x += Phaser.Math.Clamp(tx - e.s.x, -v, v); e.s.y += Phaser.Math.Clamp(ty - e.s.y, -v, v);
      if (!this.inv && !this.shield && near(e.s, p) < 26) return this.capture(e);
    }
    if ((this.enemySound -= dt) <= 0) {
      const loud = 1 - closest / (8 * T);
      if (loud > 0) play(Math.random() < .12 ? 'growl' : 'enemy', loud);
      this.enemySound = .4 / (1 + L.speed);
    }
    this.ring.clear();
    if (this.shield) for (const o of [p, this.friend]) o && this.ring.lineStyle(3, 0x7fd8ff, this.shield < 2 ? .4 : .9).strokeCircle(o.x, o.y, 30);
    if (near(p, this.door) < 24) this.escape();
  }

  updateAlly(dt) {
    const p = this.player, A = L.ally;
    if (!this.item && this.left && (this.next -= dt) <= 0) {
      const { dist, cells } = bfs(this.grid, this.cellOf(p));
      const spots = cells.filter(([x,y]) => { const d = dist[y*L.size+x]; return d > 2 && d < 11 && this.enemies.every(e => Math.hypot(e.s.x-mid(x), e.s.y-mid(y)) > 2*T); });
      if (spots.length) {
        const [x,y] = pick(spots).map(mid);
        this.item = this.actor(`Allies/Ally${n}`, Art.allies[n-1], x, y);
        const { scaleX, scaleY } = this.item;
        this.item.setScale(0);
        this.tweens.add({ targets: this.item, scaleX, scaleY, duration: 500, ease: 'Back.out' });
        play('appear'); this.wave(this.item, 0x9dffd0, 50, 6); this.burst(x, y, 0x9dffd0);
        this.itemTime = A.stay; this.left--;
      }
    }
    if (this.item) {
      this.itemTime -= dt;
      this.item.y += Math.cos(this.clock * 4) * .12;
      if (this.itemTime < 1.5) this.item.setVisible((this.itemTime * 8 | 0) % 2 === 0);
      const got = near(p, this.item) < 28;
      if (got) {
        play('collect'); this.wave(p, 0xfff0a0); this.burst(p.x, p.y, 0xfff0a0, 20);
        const flash = this.add.image(p.x, p.y, p.texture.key).setDisplaySize(40, 48).setTintFill(0xffffff).setDepth(5);
        this.tweens.add({ targets: flash, scale: flash.scale * 1.8, alpha: 0, duration: 400, onComplete: () => flash.destroy() });
        play(['invisible', 'shield', 'fire'][n-1]);
        if (n === 1) this.inv = A.power;
        else {
          this.friend?.destroy();
          this.friend = this.item.setVisible(true); this.friendTime = A.power;
          if (n === 2) this.shield = A.power;
        }
      }
      if (got || this.itemTime <= 0) {
        if (this.item !== this.friend) {
          if (!got) { play('vanish'); this.burst(this.item.x, this.item.y, 0x888899); }
          this.item.destroy();
        }
        this.item = null; this.next = Phaser.Math.Between(10, 30);
      }
    }
    const f = this.friend;
    if (!f) return;
    if (!this.friendTime) { play('vanish'); this.burst(f.x, f.y, 0xbbbbcc); f.destroy(); this.friend = null; return; }
    if (this.trail[0]) f.setPosition(this.trail[0][0], this.trail[0][1] + Math.sin(this.clock * 9) * 2);
    f.setAlpha(this.friendTime < 1.5 && (this.friendTime * 8 | 0) % 2 ? .25 : 1);
    if (n === 3 && !this.cool) {
      const i = this.enemies.findIndex(e => this.sees(f, e.s) && near(f, e.s) < 6*T);
      if (i < 0) return;
      const [e] = this.enemies.splice(i, 1); this.cool = .5;
      play('fire'); this.wave(f, 0xff9a30, 6, 28);
      const shot = this.add.circle(f.x, f.y, 8, 0xff7a1a).setDepth(3);
      this.tweens.add({ targets: shot, x: e.s.x, y: e.s.y, duration: 180, onComplete: () => {
        shot.destroy(); e.s.setTint(0x555555);
        play('impact'); this.burst(e.s.x, e.s.y, 0xff7a1a, 20); this.burst(e.s.x, e.s.y + 12, 0x777777, 30, 30);
        this.tweens.add({ targets: e.s, alpha: 0, scaleY: 0, y: e.s.y + 20, duration: 700, onComplete: () => e.s.destroy() });
      } });
    }
  }

  capture(e) {
    this.over = true;
    play('capture'); this.ring.clear(); this.wave(this.player, 0xff2020, 80, 10);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, chain = this.add.line(0, 0, 0, 0, 0, 0, 0x9aa0aa).setOrigin(0).setLineWidth(2).setDepth(4);
      this.tweens.addCounter({ from: 0, to: 1, duration: 500, onUpdate: t => {
        const x = this.player.x + Math.cos(a) * 70, y = this.player.y + Math.sin(a) * 70, k = t.getValue();
        chain.setTo(x, y, x + (this.player.x - x) * k, y + (this.player.y - y) * k);
      } });
    }
    this.cameras.main.shake(300, .012);
    this.tweens.add({ targets: this.player, x: e.s.x, y: e.s.y, angle: 25, alpha: .2, duration: 600,
      onComplete: () => show('You have been captured', [['Retry level', () => location.reload()], ['Level select', () => location.href = 'level-select.html']]) });
  }

  escape() {
    this.over = true;
    try { localStorage.setItem('mazeUnlocked', Math.max(Math.min(n + 1, 3), +localStorage.getItem('mazeUnlocked') || 1)); } catch {}
    play('door'); this.burst(this.door.x, this.door.y, 0xffd98a, 30, 60);
    this.tweens.add({ targets: this.player, x: this.door.x, y: this.door.y, alpha: 0, delay: 500, duration: 700 });
    this.tweens.add({ targets: this.leaves, scaleX: .05, duration: 900,
      onComplete: () => this.time.delayedCall(500, () => { play(n < 3 ? 'transition' : 'victory'); show(n < 3 ? L.door : 'Victory: ' + L.door, [n < 3 ? ['Next level', () => location.href = `level${n+1}.html`] : ['Home', () => location.href = 'homepage.html']]); }) });
  }
}

new Phaser.Game({ type: Phaser.AUTO, parent: 'game', backgroundColor: '#000', scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' }, scene: Game });
