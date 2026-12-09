// Bounty Hunter — a poidh-themed catch game. Tap/drag to move the hunter basket,
// catch falling proof pics (📷), dodge scam bombs (💀). Vanilla canvas, mobile-first.
(function () {
  'use strict';

  var cv = document.getElementById('c');
  var ctx = cv.getContext('2d');
  var stage = document.getElementById('stage');
  var W = 0, H = 0, DPR = Math.min(2, window.devicePixelRatio || 1);

  function resize() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    cv.width = W * DPR;
    cv.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  var state = null;
  var scoreEl = document.getElementById('score');
  var livesEl = document.getElementById('lives');

  function newState() {
    return {
      running: false,
      over: false,
      score: 0,
      lives: 3,
      t: 0,
      spawn: 0,
      speed: 140,
      items: [],
      px: W / 2,
      targetX: W / 2,
      best: Number(localStorage.getItem('bh_best') || 0),
      combo: 0,
      comboT: 0,
      pops: []
    };
  }

  // The hunter: a little basket with a camera.
  function drawHunter(x) {
    var y = H - 74;
    ctx.save();
    ctx.translate(x, y);
    // basket
    ctx.fillStyle = '#6faae1';
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(34, 0);
    ctx.lineTo(24, 34);
    ctx.lineTo(-24, 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(-30, 4, 60, 5);
    // camera
    ctx.font = '22px serif';
    ctx.textAlign = 'center';
    ctx.fillText('📷', 0, -8);
    ctx.restore();
  }

  function drawItem(it) {
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(Math.sin(it.t * 3 + it.seed) * 0.15);
    ctx.font = '30px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.bad ? '💀' : it.kind, 0, 0);
    ctx.restore();
  }

  function drawPops() {
    for (var i = 0; i < state.pops.length; i++) {
      var p = state.pops[i];
      ctx.save();
      ctx.globalAlpha = p.life / 40;
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = p.good ? '#e3b341' : '#f85149';
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }

  function bg() {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0d1117');
    g.addColorStop(1, '#101a2e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // faint stars
    ctx.fillStyle = '#1c2438';
    for (var i = 0; i < 24; i++) {
      var x = (i * 97) % W;
      var y = (i * 211 + ((state.t * 12) % H)) % H;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  function spawnItem() {
    var bad = Math.random() < Math.min(0.38, 0.16 + state.t * 0.004);
    var kinds = ['📸', '🖼️', '🎞️'];
    state.items.push({
      x: 30 + Math.random() * (W - 60),
      y: -30,
      vy: state.speed * (0.8 + Math.random() * 0.5),
      bad: bad,
      kind: kinds[Math.floor(Math.random() * kinds.length)],
      t: 0,
      seed: Math.random() * 6.28
    });
  }

  function pop(x, y, text, good) {
    state.pops.push({ x: x, y: y, text: text, good: good, life: 40 });
  }

  function end() {
    state.running = false;
    state.over = true;
    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem('bh_best', String(state.best));
    }
    var ov = document.getElementById('ov');
    var st = document.getElementById('endStats');
    st.style.display = 'flex';
    st.innerHTML = '<div><b>' + state.score + '</b><span>proofs</span></div>' +
      '<div><b>' + state.best + '</b><span>best</span></div>';
    document.getElementById('play').textContent = '↻ Hunt again';
    ov.classList.remove('hide');
  }

  function step(dt) {
    state.t += dt;
    state.speed = 140 + state.t * 7;
    state.spawn -= dt;
    if (state.spawn <= 0) {
      spawnItem();
      state.spawn = Math.max(0.32, 0.9 - state.t * 0.012);
    }
    // hunter follows target
    state.px += (state.targetX - state.px) * Math.min(1, dt * 12);

    var hx = state.px;
    var hy = H - 74;
    for (var i = state.items.length - 1; i >= 0; i--) {
      var it = state.items[i];
      it.t += dt;
      it.y += it.vy * dt;
      // catch check
      if (it.y > hy - 22 && it.y < hy + 34 && Math.abs(it.x - hx) < 44) {
        state.items.splice(i, 1);
        if (it.bad) {
          state.lives -= 1;
          state.combo = 0;
          pop(it.x, it.y - 20, 'SCAM!', false);
          if (state.lives <= 0) { end(); return; }
        } else {
          state.combo += 1;
          var pts = 1 + Math.floor(state.combo / 5);
          state.score += pts;
          pop(it.x, it.y - 20, '+' + pts + (state.combo >= 5 ? ' x' + state.combo : ''), true);
        }
        scoreEl.textContent = state.score;
        livesEl.textContent = '✖'.repeat(3 - state.lives);
        continue;
      }
      // missed
      if (it.y > H + 30) {
        state.items.splice(i, 1);
        if (!it.bad) { state.combo = 0; }
      }
    }
    for (var p = state.pops.length - 1; p >= 0; p--) {
      state.pops[p].life -= 1;
      state.pops[p].y -= 1;
      if (state.pops[p].life <= 0) state.pops.splice(p, 1);
    }
  }

  function draw() {
    bg();
    for (var i = 0; i < state.items.length; i++) drawItem(state.items[i]);
    drawHunter(state.px);
    drawPops();
  }

  var last = 0;
  function loop(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts;
    if (state && state.running) {
      step(dt);
      draw();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  function pointerMove(clientX) {
    var r = stage.getBoundingClientRect();
    state.targetX = Math.max(34, Math.min(W - 34, clientX - r.left));
  }

  stage.addEventListener('pointermove', function (e) { if (state && state.running) pointerMove(e.clientX); }, { passive: true });
  stage.addEventListener('touchmove', function (e) { if (state && state.running) pointerMove(e.touches[0].clientX); }, { passive: true });
  stage.addEventListener('pointerdown', function (e) { if (state && state.running) pointerMove(e.clientX); }, { passive: true });

  document.getElementById('play').addEventListener('click', function () {
    state = newState();
    scoreEl.textContent = '0';
    livesEl.textContent = '';
    document.getElementById('ov').classList.add('hide');
    state.running = true;
    last = performance.now();
  });

  state = newState();
})();
