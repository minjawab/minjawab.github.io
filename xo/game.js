// عقل لعبة XO: القوانين والرسم.
{
// ---------- قوانين ثابتة ----------
const WINS_NEEDED = 2; // الفوز من 3: مين يوصل 2 أول
const CATS_NEEDED = 4;
// أرقام الخانات:  0 1 2
//                 3 4 5
//                 6 7 8
const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // أفقي
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // عمودي
  [0, 4, 8], [2, 4, 6],            // مائل
];

// ---------- حالة اللعبة ----------
// كل شي يتغيّر أثناء اللعب موجود داخل game.
const newPlayer = () => ({ name: '', correct: 0 });
const newTeam = () => ({ name: '', wins: 0, players: [newPlayer(), newPlayer(), newPlayer(), newPlayer()] });

let game = {
  screen: 'cats',                      // cats ثم setup ثم play ثم result
  cats: [],                            // الفئات المختارة
  teams: { X: newTeam(), O: newTeam() },
  board: Array(9).fill(''),            // 9 خانات فاضية
  turn: 'X',                           // عليه الدور
  starter: 'X',                        // مين بدأ الجولة
  draw: false,                         // فيه قرعة ما انعرضت؟ (أول المباراة، والفاصلة)
  deck: [],                            // الأسئلة الباقية
  blackDeck: [],                       // الأسئلة السوداء الباقية
  paused: false,                       // true = رحنا نعدّل الأسماء والمباراة شغالة
  ...load(),                           // لو فيه لعبة محفوظة، تحل محل القيم اللي فوق
};
// لعبة محفوظة من نسخة قديمة: نحوّل أسماء الفئات للأسماء الجديدة
const RENAMED = { 'إسلاميات': 'القرآن الكريم', 'جغرافيا': 'معالم وطبيعة', 'علوم': 'معلومات عامة' };
game.cats = game.cats.map((c) => RENAMED[c] || c).filter((c) => QUESTIONS[c]);
if (!game.cats.length || game.screen === 'home') game.screen = 'cats';
let before = null;                     // نسخة قبل آخر حركة، لزر التراجع

// نحفظ في المتصفح، عشان لو تحدّثت الصفحة ما تضيع اللعبة.
function save() {
  try { localStorage.setItem('xo-game', JSON.stringify(game)); } catch {}
}
function load() {
  try { return JSON.parse(localStorage.getItem('xo-game')); } catch { return null; }
}

// ---------- أدوات صغيرة ----------
const $ = (id) => document.getElementById(id); // يجيب عنصر من الصفحة باسمه

// يصنع عنصر: النوع، النص، والـ class
function make(tag, text = '', className = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = className;
  return el;
}
function makeButton(text, onClick, className) {
  const b = make('button', text, className);
  b.onclick = onClick;
  return b;
}
function makePicture(html) {
  const box = make('div');
  box.innerHTML = html;
  return box;
}
const TEAMS = { X: 'الفريق الأول', O: 'الفريق الثاني' }; // إذا ما كتبوا اسم
const teamName = (side) => game.teams[side].name.trim() || TEAMS[side];
const other = (side) => (side === 'X' ? 'O' : 'X');

// ---------- قوانين الفوز ----------
// يرجّع خط الفوز مثل [0,1,2]، أو undefined إذا ما فيه.
function winLine() {
  const b = game.board;
  return LINES.find(([p, q, r]) => b[p] && b[p] === b[q] && b[p] === b[r]);
}
// الخانة سوداء إذا كان أي فريق يفوز لو أخذها:
// فيه خط يمر منها، وباقي خانتين الخط لنفس الفريق.
const isBlack = (cell) =>
  game.board[cell] === '' &&
  ['X', 'O'].some((side) =>
    LINES.some((line) =>
      line.includes(cell) && line.every((i) => i === cell || game.board[i] === side)));
const isFull = () => game.board.every((cell) => cell !== '');
const roundOver = () => Boolean(winLine()) || isFull();

// 2-0 أو 2-1 تنهي المباراة، و1-1 تروح فاصلة.
const wins = (side) => game.teams[side].wins;
const matchOver = () => wins('X') === WINS_NEEDED || wins('O') === WINS_NEEDED;

// ---------- الحركات ----------
function go(screen) {
  game.screen = screen;
  draw();
  scrollTo(0, 0);
}

// تضغط الفئة: مختارة؟ تنشال. مو مختارة؟ تنضاف.
function toggleCat(cat) {
  if (game.cats.includes(cat)) game.cats = game.cats.filter((c) => c !== cat);
  else if (game.cats.length < CATS_NEEDED) game.cats.push(cat);
  game.deck = []; // تغيّرت الفئات، فنحتاج أسئلة جديدة
  game.blackDeck = [];
  draw();
}

function start() {
  for (const side of ['X', 'O']) {
    // نشيل الخانات الفاضية
    const players = game.teams[side].players.filter((p) => p.name.trim());
    if (players.length === 0) {
      $('error').textContent = `اكتب لاعب واحد على الأقل في فريق ${side}`;
      return; // نوقف هنا وما نبدأ
    }
  }
  for (const side of ['X', 'O']) {
    const team = game.teams[side];
    team.players = team.players.filter((p) => p.name.trim());
    if (game.paused) continue; // المباراة شغالة: لا تصفّر النقاط
    team.players.forEach((p) => (p.correct = 0));
    team.wins = 0;
  }
  if (game.paused) { // ارجع لنفس الشبكة ونفس الدور
    game.paused = false;
    return go('play');
  }
  drawStarter();
  startRound();
  go('play');
}

// من اللعب إلى شاشة الأسماء، بدون ما تضيع المباراة.
function editNames() {
  game.paused = true;
  before = null; // التراجع يرجّع الأسماء القديمة، فنلغيه
  go('setup');
}

function removePlayer(team, i) {
  team.players.splice(i, 1); // احذف عنصر واحد من مكان i
  draw();
}

// نسأل الحكم قبل الإنهاء، عشان ما تنتهي بضغطة غلط.
function askEnd() {
  $('ask').className = '';
  $('ask').replaceChildren(
    make('h2', 'تنهي اللعبة الحين؟'),
    make('p', 'بتطلع النتيجة على الوضع الحالي'),
    makeButton('إنهاء اللعبة', () => { $('ask').close(); go('result'); }, 'none'),
    makeButton('كمّل اللعب', () => $('ask').close()),
  );
  $('ask').showModal();
}

// قرعة بالاسم: نحدد مين يبدأ من عشوائية التشفير، ثم drawPlay يعرضها
function drawStarter() {
  const [byte] = crypto.getRandomValues(new Uint8Array(1)); // رقم من 0 إلى 255
  game.starter = byte % 2 ? 'X' : 'O'; // زوجي ولا فردي، نص بنص بالضبط
  game.draw = true;
}

function startRound() {
  game.board = Array(9).fill('');
  game.turn = game.starter;
  before = null;
}

// يسحب سؤال من فئاتكم بدون تكرار، وإذا خلصت الأسئلة يخلطها من جديد.
// black = true يسحب من الأسئلة السوداء.
function nextQuestion(black) {
  const bank = black ? BLACK : QUESTIONS;
  const name = black ? 'blackDeck' : 'deck';

  // السؤال جاهز؟ (الخريطة تحتاج ملف الحدود يكون محمّل)
  const ready = ([cat, i]) => game.cats.includes(cat) && bank[cat][i] && (cat !== 'خريطة' || window.WORLD);

  let card;
  do {
    if (game[name].length === 0) {
      // كل ورقة: [اسم الفئة، رقم السؤال]
      const deck = game.cats.flatMap((cat) => bank[cat].map((_, i) => [cat, i]));
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]]; // بدّل مكانهم
      }
      game[name] = deck;
    }
    card = game[name].pop();
  } while (!ready(card));

  save();
  const [cat, i] = card;
  return [cat, ...bank[cat][i]];
}

// side = الفريق اللي جاوب، player = اللاعب. فاضيين يعني ما أحد جاوب.
function finishMove(cell, side, player) {
  before = JSON.stringify(game);
  if (side) {
    game.board[cell] = side;
    player.correct++;
    if (winLine()) game.teams[side].wins++;
  }
  game.turn = other(game.turn); // بدّل الدور
  $('ask').close();
  draw();
}

function undo() {
  game = JSON.parse(before);
  before = null;
  draw();
}

function nextRound() {
  if (matchOver()) return go('result');
  const tiebreak = wins('X') === 1 && wins('O') === 1;
  if (tiebreak) drawStarter();             // الفاصلة: قرعة 50/50
  else game.starter = other(game.starter); // غيرها: نتبادل مين يبدأ
  startRound();
  draw();
}

// الرجوع للصفحة الرئيسية. .. يعني المجلد اللي فوق
function goHome() {
  if (game.screen === 'result') game.screen = 'cats'; // خلصت المباراة، المرة الجاية يبدأ من الفئات
  save(); // المباراة تبقى محفوظة، ويرجع لها لو فتح اللعبة ثاني
  location.href = '../index.html';
}

function newGame() {
  for (const side of ['X', 'O']) {
    const team = game.teams[side];
    while (team.players.length < 4) team.players.push(newPlayer());
  }
  game.screen = 'cats'; // الأسماء والفئات تبقى مثل ما هي
  goHome();
}

// ---------- نافذة السؤال ----------
function openQuestion(cell) {
  const black = isBlack(cell);
  const [cat, text, answer, picture] = nextQuestion(black);
  $('ask').className = (black ? 'black' : '') + (cat === 'خريطة' ? ' wide' : ''); // يغيّر ألوان النافذة
  showQuestion(false);
  $('ask').showModal();

  // خطوة 1: السؤال ومين الفريق اللي جاوب
  function showQuestion(showAnswer) {
    $('ask').replaceChildren(
      make('p', black ? `سؤال الفوز | ${cat}` : cat, 'cat'),
      make('h2', text),
      ...(picture ? [makePicture(picture())] : []),
      showAnswer
        ? make('p', answer, 'answer')
        : makeButton('إظهار الجواب', () => showQuestion(true), 'quiet'),
      make('p', 'مين جاوب صح؟'),
      // اللي عليه الدور أول وأكبر
      ...[game.turn, other(game.turn)].map((side) => makeButton(teamName(side), () => showPlayers(side, showAnswer),
        (side === 'O' ? 'o' : '') + (side === game.turn ? ' now' : ''))),
      makeButton('لا أحد', () => finishMove(cell), 'none'),
    );
  }

  // خطوة 2: مين اللاعب
  function showPlayers(side, showAnswer) {
    $('ask').replaceChildren(
      make('h2', `مين جاوب من ${teamName(side)}؟`),
      ...game.teams[side].players.map((player) =>
        makeButton(player.name, () => finishMove(cell, side, player), side === 'O' ? 'o' : '')),
      makeButton('رجوع', () => showQuestion(showAnswer), 'quiet'),
    );
  }
}

// ---------- الرسم ----------
// بعد أي تغيير نستدعي draw: تحفظ، وتعرض الشاشة الصح.
function draw() {
  save();
  document.body.dataset.screen = game.screen; // عشان CSS يوسّع بعض الشاشات
  for (const id of ['cats', 'setup', 'play', 'result']) $(id).hidden = id !== game.screen;
  if (game.screen === 'cats') drawCats();
  if (game.screen === 'setup') drawSetup();
  if (game.screen === 'play') drawPlay();
  if (game.screen === 'result') drawResult();
}

function drawCats() {
  const full = game.cats.length === CATS_NEEDED;
  $('cat-count').textContent = `اخترت ${game.cats.length} من ${CATS_NEEDED}`;
  $('to-setup').disabled = !full;
  $('cat-list').replaceChildren(...SECTIONS.map(([title, cats]) => {
    const section = make('div');
    const cards = make('div', '', 'cards');
    cards.append(...cats.map(([name, about, picture]) => makeCard(name, about, picture, full)));
    section.append(make('h2', title), cards);
    return section;
  }));
}

// بطاقة فئة: صورة، واسم، وتعريف بسيط
function makeCard(name, about, picture, full) {
  const chosen = game.cats.includes(name);
  const card = makeButton('', () => toggleCat(name), 'card');
  card.setAttribute('aria-pressed', chosen);
  card.disabled = full && !chosen; // اكتملت 4؟ قفّل الباقي
  const pic = makePicture(picture);
  pic.className = 'pic';
  const text = make('div', name, 'txt');
  text.append(make('small', about));
  card.append(pic, text);
  return card;
}

function drawSetup() {
  $('error').textContent = '';
  $('paused-note').hidden = !game.paused;
  $('to-cats').hidden = game.paused; // ما نغيّر الفئات وسط المباراة
  $('start').textContent = game.paused ? 'كمّل اللعب' : 'ابدأ اللعب';
  $('teams').replaceChildren(...['X', 'O'].map((side) => {
    const team = game.teams[side];
    const card = make('div', '', 'team');
    const players = make('div', '', 'players');

    team.players.forEach((p, i) => {
      const box = make('div', '', 'player');
      const remove = makeButton('×', () => removePlayer(team, i));
      remove.setAttribute('aria-label', `حذف لاعب ${i + 1}`);
      box.append(makeInput(p, `لاعب ${i + 1}`, `${side}-player-${i}`), remove);
      players.append(box);
    });
    card.append(
      make('h2', `${TEAMS[side]} (${side})`),
      makeInput(team, 'اسم الفريق', side + '-name'),
      players,
      makeButton('+ أضف لاعب', () => { team.players.push(newPlayer()); draw(); }, 'quiet'),
    );
    return card;
  }));
}

// خانة كتابة: كل حرف تكتبه ينحفظ مباشرة في target.name
function makeInput(target, hint, id) {
  const input = make('input');
  input.id = id;
  input.value = target.name;
  input.placeholder = hint;
  input.setAttribute('aria-label', hint);
  input.maxLength = 24;
  input.oninput = () => { target.name = input.value; save(); };
  return input;
}

const SHAPES = {
  X: '<svg viewBox="0 0 100 100" stroke="#4A6741"><path d="M14 14 86 86M86 14 14 86"/></svg>',
  O: '<svg viewBox="0 0 100 100" stroke="#8B6B35"><circle cx="50" cy="50" r="38"/></svg>',
};

function drawPlay() {
  if (game.draw) {
    window.nameDraw({
      title: 'البداية عند',
      note: wins('X') + wins('O') ? 'الفاصلة' : '',
      names: [teamName('X'), teamName('O')],
      colors: ['#a5d68f', '#e3b56b'],
      winner: game.starter === 'X' ? 0 : 1,
      onDone: () => { game.draw = false; draw(); },
    });
  }
  const line = winLine();
  const over = roundOver();

  // الجولة المنتهية انحسبت في wins، فما نزيد عليها 1
  const number = wins('X') + wins('O') + (line ? 0 : 1);
  $('round').textContent = number === 3 ? 'الفاصلة' : `الجولة ${number}`;
  $('status').textContent =
    line ? `فاز ${teamName(game.board[line[0]])} بالجولة!`
    : over ? 'تعادل! تنعاد الجولة'
    : `الدور على ${teamName(game.turn)}`;

  // كل فريق ونقاطه، يمين
  for (const side of ['X', 'O']) {
    const team = game.teams[side];
    const box = make('div', '', 'box' + (!over && game.turn === side ? ' turn' : ''));
    box.append(make('div', `${teamName(side)} (${side})`), make('div', team.wins, 'big'));
    $('side-' + side).replaceChildren(box);
    // اللي عليه الدور فوق. x وo أسماء أماكن في الشبكة (xo.css)
    $('side-' + side).style.gridArea = over ? side.toLowerCase() : game.turn === side ? 'x' : 'o';
  }

  // الصدارة يسار: كل اللاعبين مع بعض، الأكثر إجابات أول، وكل واحد بلون فريقه
  const everyone = ['X', 'O'].flatMap((side) => game.teams[side].players.map((p) => ({ ...p, side })));
  $('rank').replaceChildren(
    make('h2', 'الصدارة ☝🏻'),
    ...everyone.sort((a, b) => b.correct - a.correct).map((p) => {
      const row = make('div', '', `row of-${p.side}`);
      row.append(make('span', p.name), make('span', p.correct));
      return row;
    }),
  );

  $('board').replaceChildren(...game.board.map((symbol, i) => {
    const cell = makeButton('', () => openQuestion(i), line?.includes(i) ? 'win' : !over && isBlack(i) ? 'black' : '');
    cell.innerHTML = SHAPES[symbol] || '';
    cell.disabled = symbol !== '' || over; // المحجوزة ما تنضغط
    cell.setAttribute('aria-label', `خانة ${i + 1} ${symbol || (isBlack(i) && !over ? 'سؤال الفوز' : 'فاضية')}`);
    return cell;
  }));

  $('actions').replaceChildren();
  if (over) $('actions').append(makeButton(nextText(line), nextRound));
  if (before) $('actions').append(makeButton('تراجع عن آخر حركة', undo, 'quiet'));
}

function nextText(line) {
  if (!line) return 'إعادة الجولة';
  if (matchOver()) return 'النتيجة النهائية';
  if (wins('X') === 1 && wins('O') === 1) return 'ابدأ الفاصلة';
  return 'الجولة التالية';
}

// "5 إجابات" لكن "11 إجابة"
function countText(n) {
  if (n === 1) return 'إجابة واحدة';
  if (n === 2) return 'إجابتان';
  if (n >= 3 && n <= 10) return `${n} إجابات`;
  return `${n} إجابة`;
}

function drawResult() {
  const winner = wins('X') > wins('O') ? 'X' : 'O';
  const loser = other(winner);
  // التعادل يصير لو انتهت اللعبة قبل وقتها
  $('champion').textContent = wins('X') === wins('O') ? 'تعادل' : `الفائز ${teamName(winner)}`;
  $('final').textContent = `النتيجة ${wins(winner)} - ${wins(loser)}`;

  // أفضل 3 من الفريقين. لو تساوى اثنين، يتقدم لاعب الفريق الفائز.
  const [first, second, third] = [...game.teams[winner].players, ...game.teams[loser].players]
    .filter((p) => p.correct > 0)
    .sort((a, b) => b.correct - a.correct);

  $('podium').hidden = !first; // ما أحد جاوب؟ لا تعرض المنصة
  // الترتيب من اليمين: الثاني، الأول، الثالث
  $('podium').replaceChildren(place(second, 2), place(first, 1), place(third, 3));

  // X يمين و O يسار
  $('lists').replaceChildren(...['X', 'O'].map((side) => {
    const list = make('div', '', 'list');
    list.append(make('h2', teamName(side)));
    const sorted = [...game.teams[side].players].sort((a, b) => b.correct - a.correct);
    for (const p of sorted) {
      const row = make('div', '', 'row');
      row.append(make('span', p.name), make('span', p.correct));
      list.append(row);
    }
    return list;
  }));
}

// درجة وحدة من المنصة
function place(player, number) {
  const box = make('div', '', 'place p' + number);
  if (!player) return box; // ما فيه لاعب لهذا المركز
  if (number === 1) box.append(make('div', 'رجل المباراة 🏆'));
  box.append(
    make('div', player.name, 'big name'),
    make('div', countText(player.correct)),
    make('div', number, 'big step'),
  );
  return box;
}

// ---------- التشغيل ----------
$('to-home').onclick = goHome;
$('to-setup').onclick = () => go('setup');
$('to-cats').onclick = () => go('cats');
$('start').onclick = start;
$('to-names').onclick = editNames;
$('end-game').onclick = askEnd;
$('again').onclick = newGame;
$('ask').oncancel = (e) => e.preventDefault(); // زر Esc ما يقفل السؤال
draw();
}
