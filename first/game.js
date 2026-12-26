// عقل لعبة "مين أول": الفرق، ومين دوره، ومين طلع. المواجهة نفسها في duel.js، والأدوات في shared/teams.js
{
const SKIP = ['أعلام', 'خريطة']; // فئات تحتاج صورة، فما تنفع هنا
const ROUNDS = { 1: 'جولة وحدة', 3: 'من 3', 5: 'من 5' }; // أرقام فردية، فما يصير تعادل

// ---------- حالة اللعبة ----------
const newPlayer = (name = '') => ({ name, out: false, wins: 0 });
let game = {
  screen: 'names',      // names ثم duel (المواجهات كلها فيها) ثم round (بين الجولات) ثم result
  running: false,       // فيه لعبة شغالة؟
  titles: ['', ''],     // أسماء الفرق. فاضي = الاسم الأساسي
  teams: [[newPlayer(), newPlayer()], [newPlayer(), newPlayer()]],
  picked: [null, null], // رقم اللاعب الحالي من كل فريق. null = الفريق للحين ما اختار
  decks: {},            // أسئلة مخلوطة باقي ما طلعت
  rounds: 1,            // الفوز من كم جولة
  score: [0, 0],        // كم جولة أخذ كل فريق
  winner: null,         // رقم الفريق الفايز بآخر جولة
  ...load(),
};
let last = null;        // آخر مواجهة، لزر التراجع: { before, question, first }

const save = () => saveGame('first-game', game);
function load() {
  const saved = loadGame('first-game');
  // تحدّثت الصفحة بنص اللعب؟ نوقف في البداية، وفيها زر "كمّل اللعب"
  if (saved && ['duel', 'board'].includes(saved.screen)) saved.screen = 'names';
  return saved;
}

// نجمع كل الفئات بقائمة وحدة: [{ category, text, answer }]
const ALL = Object.entries(QUESTIONS)
  .filter(([category]) => !SKIP.includes(category))
  .flatMap(([category, list]) => list.map(([text, answer]) => ({ category, text, answer })));

// ---------- قوانين اللعب ----------
const alive = (team) => game.teams[team].filter((p) => !p.out).length;
const current = (team) => game.teams[team][game.picked[team]];

function start() {
  const { names, error } = checkTeams(game.teams);
  $('error').textContent = error;
  if (error) return;
  game.teams = names.map((team) => team.map((name) => newPlayer(name)));
  newGame();
}

function newGame() {
  game.teams.flat().forEach((p) => { p.wins = 0; });
  game.score = [0, 0];
  game.running = true;
  newRound();
}

// الجولة تخلص إذا طلع فريق كامل. وكل جولة يبدأ اللاعب اللي بعده: الأول، ثم الثاني...
const roundNumber = () => game.score[0] + game.score[1] + 1;
function newRound() {
  game.teams.flat().forEach((p) => { p.out = false; });
  game.picked = game.teams.map((team) => (roundNumber() - 1) % team.length);
  game.winner = null;
  last = null;
  go('duel');
}

// كل فريق له لاعب؟ نبدأ مواجهة. ناقص واحد؟ فريقه يختار
function nextStep() {
  const waiting = game.picked.indexOf(null);
  if (waiting === -1) startDuel(drawFrom(game.decks, 'all', ALL));
  else drawPick(waiting);
}

// first = مين ضغط أول. نرسلها بس لو راجعين بالتراجع، فنفتح على "صح ولا غلط" مباشرة
function startDuel(question, first = null) {
  save();
  window.firstDuel.start({
    box: $('duel'),
    names: [current(0).name, current(1).name],
    question,
    first,
    onDone: (winner, pressed) => finishDuel(winner, question, pressed),
    onExit: () => go('names'),
  });
}

function finishDuel(winner, question, first) {
  if (winner === null) return nextStep(); // ما أحد عرف: نفس اللاعبين وسؤال جديد
  last = { before: JSON.stringify(game), question, first };
  const loser = 1 - winner;
  current(winner).wins++;
  current(loser).out = true;
  game.picked[loser] = null;
  if (alive(loser)) return go('duel');
  game.winner = winner;
  game.score[winner]++;
  // أخذ أكثر من النص؟ فاز، حتى لو باقي جولات: 2 من 3، أو 3 من 5
  if (game.score[winner] <= game.rounds / 2) return go('round');
  game.running = false;
  go('result');
}

// ضغطوا صح بدال غلط؟ نرجع لنفس السؤال والجواب ظاهر
function undo() {
  const { before, question, first } = last;
  last = null;
  game = JSON.parse(before);
  draw(() => startDuel(question, first));
}

// ---------- الرسم ----------
function go(screen) {
  game.screen = screen;
  draw();
  scrollTo(0, 0);
}
// play = وش نسوي في شاشة المواجهة. العادي: الخطوة الجاية
function draw(play = nextStep) {
  save();
  window.firstDuel.stop();
  document.body.dataset.screen = game.screen;
  for (const id of ['names', 'duel', 'round', 'result']) $(id).hidden = id !== game.screen;
  if (game.screen === 'names') drawNames();
  if (game.screen === 'duel') play();
  if (game.screen === 'round') drawRound();
  if (game.screen === 'result') drawResult();
}

function drawNames() {
  $('error').textContent = '';
  // لعبة شغالة؟ نخفي الأسماء عشان ما تتغيّر بالنص
  $('paused').hidden = !game.running;
  $('setup').hidden = game.running;
  if (game.running) return;
  drawTeamsForm($('name-teams'), game, save);
  $('rounds').replaceChildren(...Object.entries(ROUNDS).map(([key, text]) => {
    const b = makeButton(text, () => { game.rounds = Number(key); draw(); });
    b.setAttribute('aria-pressed', Number(key) === game.rounds);
    return b;
  }));
}

// زر لاعب، واللي طلع عليه شخط
function makePlayer(p, tag = 'button') {
  const el = make(tag, p.name, 'player' + (p.out ? ' out' : ''));
  if (p.wins) el.append(make('small', `⚡${p.wins}`));
  return el;
}

// الفريق الخسران يختار بجهته، والفايز ينتظر بجهته
function drawPick(team) {
  save();
  const halves = TEAMS.map((_, t) => {
    const title = teamTitle(game, t);
    const half = make('div', '', `half team-${t}`);
    if (t === team) {
      const list = make('div', '', 'choices' + (game.teams[t].length > 6 ? ' many' : ''));
      list.append(...game.teams[t].map((p, i) => {
        const b = makePlayer(p);
        b.disabled = p.out;
        b.onclick = () => { game.picked[t] = i; nextStep(); };
        return b;
      }));
      half.append(make('h2', 'مين دوره؟'), make('div', title, 'who'), list);
    } else {
      const p = current(t);
      half.append(
        make('div', `${p.name} فاز!`, 'winner'),
        make('div', `طلّع ${p.wins} ⚡`, 'note'),
        make('div', `${title}: باقي ${alive(t)} من ${game.teams[t].length}`, 'who'),
      );
    }
    return half;
  });
  const bar = make('div', '', 'bar');
  bar.append(makeButton('خروج', () => go('names'), 'exit'));
  if (game.rounds > 1) bar.append(make('b', `الجولة ${roundNumber()} من ${game.rounds}`));
  if (last) bar.append(makeButton('تراجع', undo, 'exit'));
  $('duel').replaceChildren(halves[0], bar, halves[1]);
}

// كم جولة أخذ كل فريق
function makeScore() {
  const pair = make('div', '', 'pair');
  pair.append(...game.score.map((score, t) => {
    const box = make('div', '', `team team-${t}`);
    box.append(make('h2', teamTitle(game, t)), make('div', score, 'big'));
    return box;
  }));
  return pair;
}

// بين الجولات
function drawRound() {
  $('round').replaceChildren(
    make('h1', `خلصت الجولة ${roundNumber() - 1}`),
    make('div', `${teamTitle(game, game.winner)} أخذها ⚡`, `champion team-${game.winner}`),
    makeScore(),
    make('p', `اللي يوصل ${Math.ceil(game.rounds / 2)} أول يفوز`, 'news'),
    makeButton(`الجولة ${roundNumber()} ⚡`, newRound),
    ...(last ? [makeButton('تراجع', undo, 'quiet')] : []),
  );
}

function drawResult() {
  const everyone = game.teams.flat();
  const most = Math.max(...everyone.map((p) => p.wins));
  const stars = everyone.filter((p) => p.wins === most).map((p) => p.name).join(' و');
  const teams = make('div', '', 'pair');
  teams.append(...game.teams.map((team, t) => {
    const box = make('div', '', `team team-${t}`);
    box.append(make('h2', teamTitle(game, t)), ...team.map((p) => makePlayer(p, 'div')));
    return box;
  }));
  $('result').replaceChildren(
    make('h1', 'فوووووز!'),
    make('div', teamTitle(game, game.winner), `champion team-${game.winner}`),
    ...(game.rounds > 1 ? [makeScore()] : []),
    make('p', `أسرع واحد: ${stars}، طلّع ${most} ⚡`, 'news'),
    teams,
    makeButton('لعبة جديدة بنفس الأسماء', newGame),
    ...(last ? [makeButton('تراجع', undo, 'quiet')] : []),
    makeButton('تعديل الأسماء', () => go('names'), 'quiet'),
  );
}

// ---------- التشغيل ----------
$('start').onclick = start;
$('resume').onclick = () => go('duel');
$('restart').onclick = () => { game.running = false; draw(); };
$('to-home').onclick = () => {
  if (game.screen === 'result') game.screen = 'names';
  save();
  location.href = '../index.html';
};
draw();
}
