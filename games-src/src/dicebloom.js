// Dicebloom: move dice between blocks, collect 10 of a number to make 2 of the next one.
// 1-6 are drawn as dots, 7 and higher as the number with one dot.
const CAP = 10, BLOCKS = 15;
const OPEN = [5, 7, 9, 11, 12, 13, 14, 15, 15, 15];   // open blocks on each level
const SETS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];         // sets of 10 needed to win each level
const COL = ['#ffffff', '#ffe08a', '#ffb36b', '#ff8f8f', '#d7a1ff', '#93c2ff'];

const css = document.createElement('style');
css.textContent = `
.db { position: absolute; inset: 0; display: flex; flex-direction: column; gap: 12px; }
.db-board { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(5, 1fr); grid-template-rows: repeat(3, minmax(0, 1fr)); gap: 5px; }
.db-block { position: relative; min-width: 0; min-height: 0; padding: 14px 3px 3px; border-radius: 10px; border: 2px solid var(--line); background: var(--panel);
  display: flex; flex-direction: column-reverse; align-items: stretch; cursor: pointer; font: inherit; color: inherit; }
.db-block.sel { border-color: #fff; background: var(--panel-hi); }
.db-block.sel .run { outline: 2px solid #fff; transform: translateY(-2px); }
.db-block.locked { padding: 3px; justify-content: center; align-items: center; opacity: .5; cursor: default; font-size: 12px; }
.db-block.bloom { animation: dbbloom .6s; }
@keyframes dbbloom { 50% { box-shadow: 0 0 0 5px var(--accent); } }
.db-count { position: absolute; top: 1px; left: 0; right: 0; text-align: center; font-size: 10px; color: var(--muted); }
.db-die { height: 10%; min-height: 0; flex: none; border-radius: 5px; border-bottom: 1px solid rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; gap: 2px; overflow: hidden; }
.db-die i { width: 5px; height: 5px; border-radius: 50%; background: #1b1530; flex: none; }
.db-die.num { color: #fff; font: 900 11px/1 var(--font-body); }
.db-die.num i { background: #fff; align-self: flex-end; margin-bottom: 2px; }
.db .kbtn { flex: none; }
`;
document.head.appendChild(css);

Kit.start({
  id: 'dicebloom', title: 'Dicebloom', accent: ['#7ee081', '#3f9a52'],
  help: ['Tap a block, then tap another one to move its top dice. They can go on the same number or into an empty block.', 'Collect 10 dice of one number in a block: they bloom into 2 dice of the next number.', 'ROLL adds 1 to 3 dice to every open block.', 'Reach the level goal before every block is full.'],
  tips: { 0: 'Put 10 matching dice in one block' },
  level(i, api) {
    const open = OPEN[i], goal = SETS[i];
    const blocks = Array.from({ length: BLOCKS }, () => []);
    let sel = null, best = 1, made = 0, flash = [];

    const root = document.createElement('div'); root.className = 'db';
    root.innerHTML = '<div class="db-board"></div><button class="kbtn primary" style="max-width:none">🎲 ROLL</button>';
    api.stage.appendChild(root);
    const board = root.firstElementChild;

    const top = b => b[b.length - 1];
    const run = b => { let n = 0; while (n < b.length && b[b.length - 1 - n] === top(b)) n++; return n; };
    // 3 numbers are rolled at a time; they rise as bigger dice are made
    const range = () => { const hi = Math.max(3, best - 1); return [hi - 2, hi]; };
    const canMove = (a, b) => a !== b && blocks[a].length > 0 && blocks[b].length < CAP && (!blocks[b].length || top(blocks[b]) === top(blocks[a]));

    function deal() {
      const [lo, hi] = range(); let added = 0;
      for (let k = 0; k < open; k++) {
        // each block gets 1, 2 or 3 dice of one number (fewer if it is nearly full)
        const n = Math.min(1 + Math.floor(api.rng() * 3), CAP - blocks[k].length), v = lo + Math.floor(api.rng() * (hi - lo + 1));
        for (let d = 0; d < n; d++) { blocks[k].push(v); added++; }
      }
      return added;
    }
    function bloom(k) {
      const b = blocks[k];
      if (b.length !== CAP || run(b) !== CAP) return;
      const v = b[0], oldLo = range()[0];
      blocks[k] = [v + 1, v + 1]; flash.push(k); made++; best = Math.max(best, v + 1);
      api.snd.pop(made * 2 + 2); api.vib(25);
      const lo = range()[0];
      if (lo > oldLo) { for (let j = 0; j < BLOCKS; j++) blocks[j] = blocks[j].filter(x => x >= lo); api.toast(`Dice below ${lo} are gone`); }
    }
    function check() {
      if (made >= goal) { api.win(`Highest die: ${best}`); return; }
      const ids = [...Array(open).keys()];
      if (ids.every(k => blocks[k].length === CAP) && !ids.some(a => ids.some(b => canMove(a, b)))) api.lose('No room left', `You made ${made} of ${goal} sets of 10.`);
    }
    function die(v) {
      const d = document.createElement('span');
      if (v <= 6) { d.className = 'db-die'; d.style.background = COL[v - 1]; d.innerHTML = '<i></i>'.repeat(v); }
      else { d.className = 'db-die num'; d.style.background = `hsl(${v * 47 % 360},60%,40%)`; d.innerHTML = v + '<i></i>'; }
      return d;
    }
    function render() {
      board.innerHTML = '';
      for (let k = 0; k < BLOCKS; k++) {
        const el = document.createElement('button'); el.type = 'button'; el.className = 'db-block'; el.dataset.k = k;
        if (k >= open) {
          el.classList.add('locked'); el.disabled = true;
          const lv = OPEN.findIndex(n => n > k) + 1;
          el.innerHTML = `<span>🔒<br>Lv ${lv}</span>`; el.setAttribute('aria-label', `Locked until level ${lv}`);
        } else {
          const b = blocks[k], r = run(b);
          el.setAttribute('aria-label', b.length ? `Block ${k + 1}: ${b.length} dice, top ${top(b)}` : `Block ${k + 1}: empty`);
          b.forEach((v, n) => { const d = die(v); if (n >= b.length - r) d.classList.add('run'); el.appendChild(d); });
          el.insertAdjacentHTML('beforeend', `<span class="db-count">${b.length}/10</span>`);
          if (sel === k) el.classList.add('sel');
          if (flash.includes(k)) el.classList.add('bloom');
        }
        board.appendChild(el);
      }
      flash = [];
      api.info(`<span class="chip">Sets of 10: ${made} / ${goal}</span><span class="chip">Highest: ${best}</span>`);
    }
    board.addEventListener('click', e => {
      const el = e.target.closest('.db-block'); if (!el || api.ended()) return;
      const k = +el.dataset.k; if (k >= open) return;
      if (sel === null) { if (blocks[k].length) { sel = k; api.snd.tap(); } }
      else if (sel === k) sel = null;
      else if (canMove(sel, k)) {
        const n = Math.min(run(blocks[sel]), CAP - blocks[k].length);
        blocks[k].push(...blocks[sel].splice(-n)); sel = null; api.snd.tap(); bloom(k); render(); check(); return;
      } else { api.snd.bad(); api.shake(el); api.toast('Move onto the same number or into an empty block', 1800); return; }
      render();
    });
    root.lastElementChild.addEventListener('click', () => {
      if (api.ended()) return;
      sel = null;
      if (deal()) { api.snd.whoosh(); for (let k = 0; k < open; k++) bloom(k); }
      else { api.snd.bad(); api.toast('All blocks are full. Move some dice first.'); }
      render(); check();
    });

    deal(); render();
    return {};
  },
});
