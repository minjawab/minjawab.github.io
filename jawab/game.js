// عقل لعبة "مين جاوب": الفئات، واللوحة، والنقاط، ورجل المباراة.
{
// ---------- قوانين ثابتة ----------
const CATS = 6;                  // كم فئة في اللعبة
const VALUES = [100, 200, 300];

// العادي: كل مربع سؤال وحد. المنافسة: كل مربع معركة، يبي له إجابتين من نفس الفريق
const MODES = {
  normal: { name: 'عادي', about: 'كل سؤال بنقاطه، واللي يجاوب ياخذها' },
  battle: { name: 'منافسة بالسؤال ⚡', about: 'أول إجابة تاخذ نص المربع، والثانية تاخذه كامل. جاوب خصمك فيه؟ ينقفل على الكل!' },
};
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
  mode: 'normal',  // normal أو battle
  cats: [],        // أسماء الفئات المختارة
  teams: [[newPlayer(), newPlayer()], [newPlayer(), newPlayer()]],
  titles: ['', ''], // أسماء الفرق. فاضي = الاسم الأساسي
  running: false,  // فيه لعبة شغالة؟
  starts: {},      // مين يبدأ كل مستوى: { 100: فريق, 200: الثاني, 300: قرعة }
  draw: null,      // مستوى بدأ وما عرضنا قرعته للحين
  turn: 0,         // أي فريق يختار
  used: {},        // المربعات اللي راحت: { 'عواصم 100 يمين': { name, team } }، وnull = ولا أحد.
                   // وفي المنافسة: { team, done }. done فاضي = ماسك نصه، وtaken = خذاه، وblocked = انقفل
  open: {},        // أسئلة انفتحت: { 'عواصم 100 يمين': { text, answer, left } }. left = كم باقي من الوقت
  current: null,   // السؤال المفتوح: { cat, value, key, shown, pick }
  news: '',
  fresh: '',       // آخر مربع تغيّر، عشان الموج يطلع فيه قدامهم
  decks: {},       // أسئلة مخلوطة باقي ما طلعت، لكل فئة ومستوى
  ...load(),
};
// الـ100 قرعة، والـ200 للفريق الثاني، والـ300 قرعة جديدة.
// نحددها كلها من بداية اللعبة، عشان ما أحد يضغط تراجع ويعيد القرعة لين تعجبه
function newStarts() {
  const first = randomBelow(2);
  return { 100: first, 200: 1 - first, 300: randomBelow(2) };
}
function load() {
  const saved = loadGame('jawab-board');
  // لعبة محفوظة من قبل ما تصير الأسئلة صفين؟ نبقي الأسماء ونبدأ من جديد
  if (saved && !saved.open) Object.assign(saved, { open: {}, used: {}, current: null, running: false, screen: 'cats' });
  // محفوظة من قبل القرعة؟ نحط لها بدايات
  if (saved && !saved.starts) saved.starts = newStarts();
  return saved;
}
let past = [];     // نسخ سابقة لزر التراجع
let stopClock = null;

const save = () => saveGame('jawab-board', game);
const remember = () => past.push(JSON.stringify(game));

// ---------- النقاط ----------
// ما نحفظ نقاط الفريق، نجمعها من لاعبينه. لو حفظنا الرقمين ممكن يختلفون بالغلط.
// القاعدة: كل معلومة لها مكان واحد بس (Single Source of Truth).
// وفي المنافسة، نقاط الفريق من المربعات اللي خذاها كاملة.
const isBattle = () => game.mode === 'battle';
const scoreOf = (team) => (isBattle()
  ? allCells().filter(({ key }) => game.used[key] && game.used[key].done === 'taken' && game.used[key].team === team)
    .reduce((sum, { value }) => sum + value, 0)
  : game.teams[team].reduce((sum, p) => sum + p.points, 0));
const cellKey = (cat, value, side) => `${cat} ${value} ${side ? 'يسار' : 'يمين'}`;
// نقاط اللاعب في الصدارة أصغر: سؤال الـ300 يعطيه 30
const small = (points) => points / 10;
// العادي فيه صفين لكل فئة (0 يمين الصورة و1 يسارها)، والمنافسة صف واحد
const sides = () => (isBattle() ? [0] : [0, 1]);
const allCells = () => game.cats.flatMap((cat) => VALUES.flatMap((value) => sides().map((side) => ({ value, key: cellKey(cat, value, side) }))));
// المربع خلص؟ في المنافسة ما يخلص لين ينوخذ أو ينقفل
const isClosed = (key) => (isBattle() ? !!(game.used[key] && game.used[key].done) : key in game.used);
const isOver = () => openLevel() === null;

// المستوى المفتوح: أصغر مستوى باقي فيه أسئلة. null = خلصت كلها
const openLevel = () => VALUES.find((level) => allCells().some(({ value, key }) => value === level && !isClosed(key))) || null;

// مستوى جديد: نغيّر مين يبدأ، ونعرض القرعة
function startLevel(value) {
  game.turn = game.starts[value];
  game.draw = value;
  game.news = '';
}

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
    Object.assign(game, { running: true, starts: newStarts(), used: {}, open: {}, current: null });
    startLevel(VALUES[0]);
  }
  // تغيّر اسم؟ نغيّره في المربعات بعد
  for (const cell of Object.values(game.used)) {
    const player = cell && cell.name && game.teams[cell.team].find((p) => p.was === cell.name);
    if (player) cell.name = player.name;
  }
  go('board');
}

function editNames() {
  game.teams.flat().forEach((p) => { p.was = p.name; }); // was = اسمه قبل التعديل
  go('names');
}

function openCell(cat, value, side) {
  remember();
  const key = cellKey(cat, value, side);
  // انفتح قبل ورجعوا؟ يطلع نفس السؤال وبنفس الوقت الباقي
  if (!game.open[key]) {
    const { text, answer } = drawFrom(game.decks, `${cat} ${value}`, questionsFor(cat, value));
    game.open[key] = { text, answer, left: SECONDS };
  }
  game.current = { cat, value, key, shown: false, pick: null };
  go('question');
}

function leaveQuestion() {
  past.pop(); // ما صار شي، فما نحتاج نتراجع عنه
  game.current = null;
  go('board');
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
  const { value, key, pick } = game.current;
  const player = pick === 'none' ? null : game.teams[pick.team][pick.i];
  if (player) {
    player.points += value;
    player.answers++;
  }
  if (isBattle()) battle(key, value, player ? pick.team : null);
  else {
    game.used[key] = player ? { name: player.name, team: pick.team } : null;
    game.news = player ? `${player.name} +${value}` : 'ولا أحد جاوب';
  }
  game.current = null;
  game.turn = 1 - game.turn;
  if (isOver()) return finish();
  if (openLevel() !== value) startLevel(openLevel()); // خلص المستوى
  go('board');
}

// وش يصير للمربع لو جاوب فيه هذا الفريق؟ half ثم taken، أو blocked لو كان نصه للخصم
function battleResult(key, team) {
  const cell = game.used[key];
  if (!cell) return 'half';
  return cell.team === team ? 'taken' : 'blocked';
}

function battle(key, value, team) {
  delete game.open[key]; // المرة الجاية يطلع فيه سؤال جديد
  game.fresh = '';
  if (team === null) { game.news = 'ولا أحد جاوب، والمربع مثل ما هو'; return; }
  const result = battleResult(key, team);
  const name = teamTitle(game, team);
  if (result === 'half') game.used[key] = { team, done: '' };
  else game.used[key].done = result;
  game.fresh = key;
  game.news = {
    half: `⚡ ${name}: نص الـ${value} لهم`,
    taken: `🔥 ${name}: خذوا الـ${value} كاملة!`,
    blocked: `🔒 ${name}: قفلوا الـ${value} على خصمهم`,
  }[result];
}

function finish() {
  game.running = false;
  go('result');
}

function undo() {
  // الأسئلة اللي انفتحت تبقى مفتوحة، عشان ما يتغيّر السؤال إذا رجعوا
  const { decks, open } = game;
  game = JSON.parse(past.pop());
  game.decks = decks;
  // السؤال اللي راجعين له ناخذه من النسخة القديمة، لأن المنافسة تمسحه بعد الجواب
  const back = game.current && game.open[game.current.key];
  game.open = { ...game.open, ...open };
  if (back) game.open[game.current.key] = back;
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
  $('modes').replaceChildren(...Object.entries(MODES).map(([key, { name }]) => {
    const b = makeButton(name, () => { game.mode = key; draw(); });
    b.setAttribute('aria-pressed', game.mode === key);
    return b;
  }));
  $('mode-about').textContent = MODES[game.mode].about;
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

// اللي عليه الدور يطلع أول، والـCSS يكبّره (كلاس now)
const turnOrder = () => (game.running ? [game.turn, 1 - game.turn] : [0, 1]);
const turnClass = (t) => (game.running && game.turn === t ? ' now' : '');

// دائرة تنوّر جنب اسم الفريق اللي عليه الدور
function makeTitle(t) {
  const title = make('h2', teamTitle(game, t));
  if (game.running && game.turn === t) title.prepend(make('span', '', 'dot'));
  return title;
}

function makeScores() {
  const box = make('div', '', 'pair scores');
  if (game.running) box.classList.add('has-turn');
  box.append(...turnOrder().map((t) => {
    const el = make('div', '', `team team-${t}${turnClass(t)}`);
    el.append(makeTitle(t), make('div', scoreOf(t), 'big'));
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
    row.append(make('span', p.name), make('b', small(p.points)));
    return row;
  }));
  return box;
}

// قرعة بالاسم. الـ200 معروف مين يبدأها، فما تدور
function showDraw() {
  window.nameDraw({
    title: 'البداية عند',
    note: `أسئلة الـ${game.draw}`,
    names: [teamTitle(game, 0), teamTitle(game, 1)],
    colors: ['#8fdcff', '#ffc657'],
    winner: game.turn,
    spin: game.draw !== 200,
    onDone: () => { game.draw = null; draw(); },
  });
}

// مربع المنافسة: نصه موج بلون اللي ماسكه، أو كامل، أو مقفل
function makeBattleCell(cat, value, level) {
  const key = cellKey(cat, value, 0);
  const cell = game.used[key];
  const state = !cell ? '' : cell.done || 'half';
  const b = makeButton('', () => openCell(cat, value, 0), `cell battle ${state}`);
  b.append(make('span', state === 'blocked' ? '🔒' : value, 'points'));
  if (cell && state !== 'blocked') {
    b.classList.add(`team-${cell.team}`);
    const wave = make('span', '', 'wave' + (game.fresh === key ? ' fresh' : ''));
    wave.append(make('span', teamTitle(game, cell.team)));
    b.append(wave);
  }
  b.disabled = isClosed(key) || value !== level;
  if (!cell && value !== level) b.classList.add('locked');
  b.setAttribute('aria-label', `${cat} ${value} ${cell ? `${teamTitle(game, cell.team)} ${state}` : ''}`);
  return b;
}

function drawBoard() {
  const level = openLevel();
  if (game.draw) showDraw();
  const grid = make('div', '', 'grid');
  grid.append(...game.cats.map((cat) => {
    // الصورة بالنص، ويمينها 100 و200 و300، ويسارها مثلها
    const box = make('div', '', 'column');
    const cellsOf = (side) => {
      const cells = make('div', '', 'cells');
      cells.append(...VALUES.map((value) => {
        const key = cellKey(cat, value, side);
        const by = game.used[key]; // مين جاوبه
        const isUsed = key in game.used;
        const b = makeButton(isUsed ? (by ? by.name : '—') : value, () => openCell(cat, value, side), 'cell' + (by ? ` by team-${by.team}` : ''));
        b.disabled = isUsed || value !== level; // راح؟ نكتب مكانه مين جاوبه. ومستوى ما جاء دوره؟ مقفل
        if (!isUsed && value !== level) b.classList.add('locked');
        b.setAttribute('aria-label', key);
        return b;
      }));
      return cells;
    };
    const title = make('div', '', 'title');
    title.append(makeIcon(cat), make('b', cat));
    if (isBattle()) {
      const cells = make('div', '', 'cells');
      cells.append(...VALUES.map((value) => makeBattleCell(cat, value, level)));
      box.classList.add('battle-row');
      box.append(title, cells);
    } else box.append(cellsOf(0), title, cellsOf(1));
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
  const { cat, value, key, shown, pick } = game.current;
  const question = game.open[key];
  const { text, answer } = question;
  const head = make('div', '', 'title');
  head.append(makeIcon(cat), make('b', cat), make('span', value, 'value'));
  const parts = [head, make('h1', text, 'text')];
  const holder = isBattle() && game.used[key];
  if (holder) parts.splice(1, 0, make('p', `⚡ نص المربع مع ${teamTitle(game, holder.team)}`, 'news'));

  if (!shown) {
    // دور مين، ومعه الوقت
    const turn = make('div', '', `turn with-clock team-${game.turn}`);
    const clock = make('span', '', 'clock');
    const timeUp = () => { clock.textContent = 'خلص الوقت!'; };
    turn.append(make('span', '', 'dot'), make('span', teamTitle(game, game.turn)), clock);
    if (!question.left) timeUp();
    else stopClock = countDown(question.left, (left) => {
      question.left = left; // نحفظه، فلو رجعوا ودخلوا يكمل من مكانه
      save();
      clock.textContent = left;
      clock.classList.toggle('low', left <= 10);
    }, () => { question.left = 0; save(); timeUp(); beep(330); });
    parts.push(turn, makeButton('اظهر الجواب', showAnswer));
  } else {
    parts.push(make('div', answer, 'answer big'), make('h2', 'مين جاوب؟'));
    const pair = make('div', '', 'pair has-turn');
    pair.append(...turnOrder().map((t) => {
      const team = game.teams[t];
      const box = make('div', '', `team team-${t}${turnClass(t)}`);
      box.append(makeTitle(t), ...team.map((p, i) => {
        const b = makeButton(p.name, () => choose({ team: t, i }), 'player');
        b.setAttribute('aria-pressed', !!pick && pick.team === t && pick.i === i);
        return b;
      }));
      return box;
    }));
    const nobody = makeButton('ولا أحد', () => choose('none'), 'nobody');
    nobody.setAttribute('aria-pressed', pick === 'none');
    const name = !pick ? '' : pick === 'none' ? 'ولا أحد' : `${game.teams[pick.team][pick.i].name} ${isBattle()
      ? { half: '⚡ ياخذ النص', taken: `🔥 ياخذ الـ${value} كاملة`, blocked: '🔒 يقفل المربع' }[battleResult(key, pick.team)]
      : `+${value}`}`;
    const confirm = makeButton(pick ? `اعتمد: ${name}` : 'اختاروا مين جاوب', confirmPick, 'confirm');
    confirm.disabled = !pick;
    parts.push(pair, nobody, confirm);
  }
  $('question').replaceChildren(...parts, makeButton('رجوع للوحة', leaveQuestion, 'quiet'));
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
      box.append(make('b', p.name), make('small', `${small(p.points)} نقطة`), make('div', place, 'step'));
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
