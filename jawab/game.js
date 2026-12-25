// عقل لعبة "مين جاوب": الفئات، واللوحة، والنقاط، ورجل المباراة.
{
// ---------- قوانين ثابتة ----------
const CATS = 6;                  // كم فئة في اللعبة
const VALUES = [100, 200, 300];
const SECONDS = 60;              // وقت السؤال
const SKIP = ['أعلام', 'خريطة']; // فئات تحتاج صورة

// SECTIONS في questions.js: [القسم، [[الفئة، الوصف، الرسمة], ...]]. نبي الفئة ورسمتها بس
const ALL_CATS = SECTIONS.flatMap(([, list]) => list)
  .filter(([name]) => !SKIP.includes(name))
  .map(([name, , icon]) => ({ name, icon }));

// ---------- حالة اللعبة ----------
const newPlayer = (name = '') => ({ name, points: 0, answers: 0 });
let game = {
  screen: 'cats',  // cats ثم names ثم board ثم question (ونرجع للوحة) ثم result
  cats: [],        // أسماء الفئات المختارة
  teams: [[newPlayer(), newPlayer()], [newPlayer(), newPlayer()]],
  titles: ['', ''], // أسماء الفرق. فاضي = الاسم الأساسي
  running: false,  // فيه لعبة شغالة؟
  turn: 0,         // أي فريق يختار
  used: {},        // المربعات اللي راحت: { 'عواصم 100': { name, team } }، وnull = ولا أحد
  current: null,   // السؤال المفتوح: { cat, value, text, answer, shown, pick }
  news: '',
  decks: {},       // أسئلة مخلوطة باقي ما طلعت، لكل فئة ومستوى
  ...loadGame('jawab-board'),
};
let past = [];     // نسخ سابقة لزر التراجع
let stopClock = null;

const save = () => saveGame('jawab-board', game);
const remember = () => past.push(JSON.stringify(game));

// ---------- النقاط ----------
// ما نحفظ نقاط الفريق، نجمعها من لاعبينه. لو حفظنا الرقمين ممكن يختلفون بالغلط.
// القاعدة: كل معلومة لها مكان واحد بس (Single Source of Truth).
const scoreOf = (team) => game.teams[team].reduce((sum, p) => sum + p.points, 0);
const cellKey = (cat, value) => `${cat} ${value}`;
const isOver = () => Object.keys(game.used).length === game.cats.length * VALUES.length;

function questionsFor(cat, value) {
  const isMedium = ([text]) => (MEDIUM[cat] || []).includes(text);
  const list = value === 300 ? BLACK[cat]
    : QUESTIONS[cat].filter((q) => isMedium(q) === (value === 200));
  return list.map(([text, answer]) => ({ text, answer }));
}

// ---------- الحركات ----------
function toggleCat(name) {
  if (game.cats.includes(name)) game.cats = game.cats.filter((c) => c !== name);
  else if (game.cats.length < CATS) game.cats.push(name);
  draw();
}

// زر شاشة الأسماء: يبدأ لعبة جديدة، أو يكمل الشغالة بعد تعديل الأسماء
function start() {
  // مسحوا اسم لاعب عنده نقاط؟ نرجّع اسمه، عشان ما تضيع نقاطه
  game.teams.flat().forEach((p) => { if (p.points && !p.name.trim()) p.name = p.was; });
  const { error } = checkTeams(game.teams);
  $('error').textContent = error;
  if (error) return;
  game.teams = game.teams.map((team) => team.filter((p) => p.name.trim())
    .map((p) => ({ ...newPlayer(), ...p, name: p.name.trim() })));
  past = [];
  if (!game.running) {
    game.teams.flat().forEach((p) => { p.points = 0; p.answers = 0; });
    const turn = randomBelow(2);
    Object.assign(game, { running: true, turn, used: {}, current: null, news: `القرعة: ${teamTitle(game, turn)} يبدأ` });
  }
  // تغيّر اسم؟ نغيّره في المربعات بعد
  for (const cell of Object.values(game.used)) {
    const player = cell && game.teams[cell.team].find((p) => p.was === cell.name);
    if (player) cell.name = player.name;
  }
  go('board');
}

function editNames() {
  game.teams.flat().forEach((p) => { p.was = p.name; }); // was = اسمه قبل التعديل
  go('names');
}

function openCell(cat, value) {
  remember();
  const { text, answer } = drawFrom(game.decks, cellKey(cat, value), questionsFor(cat, value));
  game.current = { cat, value, text, answer, shown: false, pick: null };
  go('question');
}

function showAnswer() {
  game.current.shown = true;
  draw();
}

// pick = وش اختاروا: { team, i }، أو 'none' يعني ولا أحد. يتغيّر لين يعتمدون
function choose(pick) {
  game.current.pick = pick;
  draw();
}

function confirmPick() {
  remember(); // اعتمدوا اسم غلط؟ التراجع يرجعهم لنفس السؤال
  const { cat, value, pick } = game.current;
  const player = pick === 'none' ? null : game.teams[pick.team][pick.i];
  if (player) {
    player.points += value;
    player.answers++;
  }
  game.used[cellKey(cat, value)] = player ? { name: player.name, team: pick.team } : null;
  game.news = player ? `${player.name} +${value}` : 'ولا أحد جاوب';
  game.current = null;
  game.turn = 1 - game.turn;
  if (isOver()) return finish();
  go('board');
}

function finish() {
  game.running = false;
  go('result');
}

function undo() {
  // الأسئلة اللي طلعت ما ترجع للقائمة، عشان ما يطلع سؤال شافوه
  const { decks } = game;
  game = JSON.parse(past.pop());
  game.decks = decks;
  draw();
}

// ---------- الرسم ----------
function go(screen) {
  game.screen = screen;
  draw();
  scrollTo(0, 0);
}

function draw() {
  save();
  if (stopClock) stopClock();
  stopClock = null;
  document.body.dataset.screen = game.screen;
  const screens = { cats: drawCats, names: drawNames, board: drawBoard, question: drawQuestion, result: drawResult };
  for (const id in screens) $(id).hidden = id !== game.screen;
  screens[game.screen]();
}

// أيقونة الفئة مرسومة SVG في questions.js
function makeIcon(name) {
  const box = make('span', '', 'icon');
  box.innerHTML = ALL_CATS.find((c) => c.name === name).icon;
  return box;
}

function drawCats() {
  const left = CATS - game.cats.length;
  $('cat-count').textContent = left ? `اختر ${CATS} فئات، باقي ${left}` : 'تمام، اخترت الكل ✔';
  $('cat-list').replaceChildren(...ALL_CATS.map(({ name }) => {
    const b = makeButton('', () => toggleCat(name), 'cat');
    b.append(makeIcon(name), make('b', name));
    b.setAttribute('aria-pressed', game.cats.includes(name));
    b.disabled = !left && !game.cats.includes(name);
    return b;
  }));
  $('to-names').disabled = left > 0;
}

function drawNames() {
  $('error').textContent = '';
  $('start').textContent = game.running ? 'كمّل اللعب' : 'ابدأ اللعب';
  $('to-cats').hidden = game.running; // ما نغيّر الفئات بنص اللعبة
  drawTeamsForm($('name-teams'), game, save, (p) => !p.points); // اللي عنده نقاط ما ينحذف
}

function makeScores() {
  const box = make('div', '', 'pair scores');
  box.append(...TEAMS.map((_, t) => {
    const el = make('div', '', `team team-${t}` + (game.screen === 'board' && game.turn === t ? ' now' : ''));
    el.append(make('h2', teamTitle(game, t)), make('div', scoreOf(t), 'big'));
    return el;
  }));
  return box;
}

// كل اللاعبين من الفريقين، الأكثر نقاط أول. ولو تساووا، الأكثر إجابات
const ranking = () => game.teams
  .flatMap((team, t) => team.map((p) => ({ ...p, team: t })))
  .sort((x, y) => y.points - x.points || y.answers - x.answers);

// الصدارة: كل لاعب بلون فريقه
function makeRank() {
  const box = make('aside', '', 'rank');
  box.append(make('h2', 'الصدارة ☝🏻'), ...ranking().map((p) => {
    const row = make('div', '', `row team-${p.team}`);
    row.append(make('span', p.name), make('b', p.points));
    return row;
  }));
  return box;
}

function drawBoard() {
  const grid = make('div', '', 'grid');
  grid.append(...game.cats.map((cat) => {
    const box = make('div', '', 'column');
    const cells = make('div', '', 'cells');
    cells.append(...VALUES.map((value) => {
      const key = cellKey(cat, value);
      const isUsed = key in game.used;
      const by = game.used[key]; // مين جاوبه
      const b = makeButton(isUsed ? (by ? by.name : '—') : value, () => openCell(cat, value), 'cell' + (by ? ` by team-${by.team}` : ''));
      b.disabled = isUsed; // راح؟ نكتب مكانه مين جاوبه
      b.setAttribute('aria-label', `${cat} ${value}`);
      return b;
    }));
    const title = make('div', '', 'title');
    title.append(makeIcon(cat), make('b', cat));
    box.append(title, cells);
    return box;
  }));
  const arena = make('div', '', 'arena');
  arena.append(grid, makeRank()); // العربي من اليمين: الفئات يمين، والصدارة يسار
  $('board').replaceChildren(
    makeScores(),
    make('p', game.news, 'news'),
    make('p', `دور ${teamTitle(game, game.turn)}`, `turn team-${game.turn}`),
    arena,
    ...(past.length ? [makeButton('تراجع', undo, 'quiet')] : []),
    makeButton('تعديل الأسماء', editNames, 'edit'),
    makeButton('إنهاء اللعبة', () => { remember(); finish(); }, 'quiet'),
  );
}

function drawQuestion() {
  const { cat, value, text, answer, shown, pick } = game.current;
  const head = make('div', '', 'title');
  head.append(makeIcon(cat), make('b', cat), make('span', value, 'value'));
  const parts = [head, make('h1', text, 'text')];

  if (!shown) {
    const clock = make('div', '', 'clock big');
    stopClock = countDown(SECONDS, (left) => {
      clock.textContent = left;
      clock.classList.toggle('low', left <= 10);
    }, () => { clock.textContent = 'خلص الوقت!'; beep(330); });
    parts.push(clock, makeButton('اظهر الجواب', showAnswer));
  } else {
    parts.push(make('div', answer, 'answer big'), make('h2', 'مين جاوب؟'));
    const pair = make('div', '', 'pair');
    pair.append(...game.teams.map((team, t) => {
      const box = make('div', '', `team team-${t}`);
      box.append(make('h2', teamTitle(game, t)), ...team.map((p, i) => {
        const b = makeButton(p.name, () => choose({ team: t, i }), 'player');
        b.setAttribute('aria-pressed', !!pick && pick.team === t && pick.i === i);
        return b;
      }));
      return box;
    }));
    const nobody = makeButton('ولا أحد', () => choose('none'), 'nobody');
    nobody.setAttribute('aria-pressed', pick === 'none');
    const name = !pick ? '' : pick === 'none' ? 'ولا أحد' : `${game.teams[pick.team][pick.i].name} +${value}`;
    const confirm = makeButton(pick ? `اعتمد: ${name}` : 'اختاروا مين جاوب', confirmPick, 'confirm');
    confirm.disabled = !pick;
    parts.push(pair, nobody, confirm);
  }
  $('question').replaceChildren(...parts, makeButton('رجوع للوحة', undo, 'quiet'));
  $('question').lastChild.hidden = !past.length;
}

function drawResult() {
  const [a, b] = [scoreOf(0), scoreOf(1)];
  const winner = a === b ? null : a > b ? 0 : 1;
  const best = ranking().filter((p) => p.points);

  const podium = make('div', '', 'podium');
  // المنصة: الثاني، ثم الأول بالوسط، ثم الثالث
  for (const place of [2, 1, 3]) {
    const p = best[place - 1];
    const box = make('div', '', `place place-${place}` + (p ? ` team-${p.team}` : ''));
    if (p) {
      if (place === 1) box.append(make('div', 'رجل المباراة 🏆', 'crown'));
      box.append(make('b', p.name), make('small', `${p.points} نقطة`), make('div', place, 'step'));
    }
    podium.append(box);
  }

  $('result').replaceChildren(
    make('h1', winner === null ? 'تعادل!' : 'فوووووز!'),
    ...(winner === null ? [] : [make('div', teamTitle(game, winner), `champion team-${winner}`)]),
    makeScores(),
    ...(best.length ? [podium] : []),
    makeRank(),
    makeButton('لعبة جديدة بنفس الأسماء', () => { game.cats = []; go('cats'); }),
    ...(past.length ? [makeButton(isOver() ? 'تراجع' : 'رجوع للعبة', undo, 'quiet')] : []),
  );
}

// ---------- التشغيل ----------
$('cat-random').onclick = () => { game.cats = shuffle(ALL_CATS.map((c) => c.name)).slice(0, CATS); draw(); };
$('to-names').onclick = () => go('names');
$('to-cats').onclick = () => go('cats');
$('start').onclick = start;
$('to-home').onclick = () => {
  if (game.screen === 'result') { game.screen = 'cats'; game.cats = []; }
  save();
  location.href = '../index.html';
};
draw();
}
