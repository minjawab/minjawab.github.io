// عقل لعبة المافيا: القوانين والرسم.
{
// ---------- قوانين ثابتة ----------
const MIN_PLAYERS = 5;
const MAX_PLAYERS = 20;
const MAX_MAFIA = 3;
const DEFENSE_SECONDS = 60; // وقت التبرير

const WIN_MODES = {
  1: 'إذا تساووا مع الباقين (مثل 2 ضد 2)',
  2: 'إذا الباقين أكثر منهم بواحد أو أقل (مثل 2 ضد 3)',
};
const REVEAL = {
  none: 'مخفي',
  killed: 'المقتول',
  voted: 'التصويت',
  all: 'الكل',
};
// خيار "فيه حكم" مخفي الحين. تبيه يرجع؟ غيّر false إلى true
const JUDGE_OPTION = false;
const JUDGE = { yes: 'فيه حكم', no: 'بدون حكم' };
const CALM = { no: 'إيه، فيها قتل', yes: 'لا، ليلة هادية' };
// كيف طلع اللاعب من اللعبة
const OUT = { killed: 'ذبحوه المافيا', sniped: 'قنصه القناص', backfire: 'ضيّع الهدف!', voted: 'طلع بالتصويت', unanimous: 'طلع بالإجماع', avenged: 'أخذه المنتقم معه' };

// ---------- حالة اللعبة ----------
const newPlayer = (name = '') => ({ name, role: null, out: null });
const newNight = () => ({ killed: null, saved: null, sniped: null }); // أرقام اللاعبين
const newTurns = () => ({ done: [], votes: {} }); // بدون حكم: مين جاه الدور، وأصوات المافيا

let game = {
  screen: 'names',        // names ثم roles ثم deal ثم board ثم result (وبدون حكم فيه night وvote)
  players: Array.from({ length: MIN_PLAYERS }, () => newPlayer()),
  judge: 'no',            // no = بدون حكم، والجوال يدير الليل. yes = فيه حكم
  mafia: 1,
  on: { sniper: false, sage: false, joker: false, avenger: false }, // الشايب والدكتور دايم موجودين
  lastSides: [],         // آخر مرتين للعشوائي: true = طلع مع المافيا
  sageSide: 'town',       // الحكيم مع مين؟ town أو mafia أو random
  winMode: 1,
  reveal: 'none',         // وش ينكشف: none أو killed أو voted أو all
  calm: 'no',             // yes = أول ليلة بدون قتل ولا قنص
  minutes: 2,             // وقت المناقشة
  seen: [],               // أرقام اللي شافوا كروتهم
  round: 1,
  phase: 'night',         // night أو day
  night: newNight(),
  turns: newTurns(),
  guide: null,            // وين وصل الحكم بتمشية الليل
  silenced: null,         // رقم المسكّت
  lastSilenced: null,     // مين سكّته الحكيم الليلة اللي فاتت
  news: '',               // وش صار بآخر تصويت
  avenging: null,         // رقم المنتقم وهو يختار مين ياخذ معه
  voting: null,           // التصويت بدون حكم: { votes, among }
  lastSaved: null,        // مين أسعفه الدكتور الليلة اللي فاتت
  shotUsed: false,        // القناص استخدم طلقته؟
  log: [],                // سجل الأحداث، ومنه تنحسب النقاط بالنهاية (points.js)
  winner: null,           // mafia أو citizens أو joker
  defaults: 2,            // رقم نسخة الخيارات الافتراضية
  ...load(),
};

// هذي ما تنحفظ عمدًا: لو تحدّثت الصفحة، كل شي سري يرجع مخفي.
let past = [];            // نسخ سابقة لزر التراجع
let dealStep = 'pick';    // pick (اختر اسمك) ثم me (الكرت مقفول) ثم card (الدور ظاهر)
let holder = null;        // رقم اللي ماسك الجوال الحين
let shown = new Set();    // أدوار كشفها الحكم في لوحته
let talk = null;          // تايمر المناقشة

function save() {
  try { localStorage.setItem('mafia-game', JSON.stringify(game)); } catch {}
}
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem('mafia-game'));
    // محفوظ من قبل ما تتغيّر الخيارات الافتراضية؟ نرجّعه لها مرة وحدة، إلا لو فيه لعبة شغالة
    if (saved && !saved.defaults && !['deal', 'board'].includes(saved.screen)) {
      delete saved.reveal;
      delete saved.mafia;
      delete saved.calm;
    }
    // لعبة محفوظة من أيام الحكم؟ نرجّعها للشخصيات بنفس الأسماء
    if (saved && !JUDGE_OPTION && saved.judge !== 'no') {
      saved.judge = 'no';
      if (['deal', 'board'].includes(saved.screen)) saved.screen = 'roles';
    }
    return saved;
  } catch { return null; }
}

// ---------- أدوات صغيرة ----------
const $ = (id) => document.getElementById(id);

function make(tag, text = '', className = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = className;
  return el;
}
function makeButton(text, onClick, className = '') {
  const b = make('button', text, className);
  b.onclick = onClick;
  return b;
}
function makeImage(role) {
  const img = make('img');
  img.decoding = 'sync'; // تطلع مع الصفحة مباشرة، بدون رمشة
  img.src = pictureOf(role);
  img.alt = ROLES[role].name;
  return img;
}
// كرت الشخصية: صورتها واسمها ووصفها
function makeCard(role, title = ROLES[role].name, about = ROLES[role].about) {
  const card = make('div', '', 'card');
  const text = make('div', '', 'text');
  text.append(make('div', title, 'big'), make('div', about));
  card.append(makeImage(role), text);
  return card;
}

// ---------- العشوائية ----------
// crypto = عشوائية التشفير في المتصفح، ما يقدر أحد يتوقعها.
// Math.random أسهل، بس ممكن تنتوقع، فما نستخدمها هنا.
function randomBelow(n) {
  const limit = Math.floor(2 ** 32 / n) * n; // نرمي الأرقام الزايدة عشان كل الفرص تتساوى بالضبط
  const box = new Uint32Array(1);
  do crypto.getRandomValues(box); while (box[0] >= limit);
  return box[0] % n;
}
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ---------- قوانين الفوز ----------
const noJudge = () => game.judge === 'no' && !!window.autoNight;
const isAlive = (p) => !p.out;
const aliveMafia = () => game.players.filter((p) => isAlive(p) && isMafiaRole(p.role)).length;
const aliveOthers = () => game.players.filter((p) => isAlive(p) && !isMafiaRole(p.role)).length;
const hasAlive = (role) => game.players.some((p) => isAlive(p) && p.role === role);

// others = كل اللي مو مافيا (والجوكر معهم)
const mafiaWins = (mafia, others) => (game.winMode === 1 ? mafia >= others : mafia + 1 >= others);

// يرجّع الفائز، أو null إذا اللعبة مستمرة. فوز الجوكر ينحسب لحاله وقت التصويت.
function findWinner() {
  if (aliveMafia() === 0) return 'citizens';
  if (mafiaWins(aliveMafia(), aliveOthers())) return 'mafia';
  return null;
}

// أكثر عدد مافيا مسموح، بحيث ما يفوزون قبل ما تبدأ اللعبة
function maxMafia() {
  const n = game.players.length;
  if (n === MIN_PLAYERS) return 1;
  for (let m = MAX_MAFIA; m > 1; m--) if (!mafiaWins(m, n - m)) return m;
  return 1;
}
// الحكيم اللي مع المافيا ينحسب من عددهم، مو من الشخصيات
const chosenRoles = () => [...FIXED, ...OPTIONAL.filter((role) => game.on[role] && !(role === 'sage' && game.sageSide === 'mafia'))];
const citizensLeft = () => game.players.length - game.mafia - chosenRoles().length;

// ---------- التنقل والتراجع ----------
function go(screen) {
  game.screen = screen;
  draw();
  scrollTo(0, 0);
}
// نناديها قبل أي حركة نبي نقدر نتراجع عنها
function remember() {
  past.push(JSON.stringify(game));
  if (past.length > 40) past.shift();
}
function undo() {
  game = JSON.parse(past.pop());
  draw();
}

// ---------- 1) الأسماء ----------
function checkNames() {
  const names = game.players.map((p) => p.name.trim()).filter(Boolean);
  if (names.length < MIN_PLAYERS) return `باقي ${MIN_PLAYERS - names.length} من الأسماء`;
  const twice = names.find((name, i) => names.indexOf(name) !== i);
  if (twice) return `اسم "${twice}" مكرر، ميّز بينهم`;
  return '';
}
function toRoles() {
  const error = checkNames();
  $('name-error').textContent = error;
  if (error) return;
  game.players = game.players.filter((p) => p.name.trim()).map((p) => newPlayer(p.name.trim()));
  go('roles');
}

// ---------- 2) الشخصيات ----------
// الحكيم ينقلب بس إذا فيه مافيا ثاني يذبح
const sageCanTurn = () => game.mafia > 1 && noJudge();

// لو تغيّر العدد، نعدّل الاختيارات اللي ما عادت تنفع
function fixRoles() {
  game.mafia = Math.min(game.mafia, maxMafia());
  if (!sageCanTurn()) game.sageSide = 'town';
  const extra = OPTIONAL.filter((role) => game.on[role]);
  while (citizensLeft() < 0 && extra.length) game.on[extra.pop()] = false;
}

// عشوائي 50/50. بس لو تكرر نفس الطرف مرتين ورا بعض، يصير احتمال الثاني 3 من 4 عشان ما تطول السلسلة.
// ما نقلبه أكيد 100%، وإلا يعرفون الجواب قبل يلعبون.
function randomSide() {
  const [a, b] = game.lastSides;
  const streak = game.lastSides.length === 2 && a === b;
  const evil = streak ? (randomBelow(4) === 0 ? b : !b) : randomBelow(2) === 1;
  game.lastSides = [...game.lastSides, evil].slice(-2);
  return evil;
}

function start() {
  // نجهز الكروت: المافيا، ثم الشخصيات، والباقي مواطنين، ثم نخلطها
  // انقلب الحكيم؟ ما أحد يدري إلا هو
  const turned = game.on.sage && (game.sageSide === 'mafia' || (game.sageSide === 'random' && randomSide()));
  const cards = [
    ...Array(game.mafia - (turned ? 1 : 0)).fill('mafia'),
    ...(turned ? ['silencer'] : []),
    ...chosenRoles().filter((role) => !(turned && role === 'sage')),
  ];
  while (cards.length < game.players.length) cards.push('citizen');
  const mixed = shuffle(cards);
  game.players = game.players.map((p, i) => ({ ...newPlayer(p.name), role: mixed[i] }));
  Object.assign(game, {
    seen: [], round: 1, phase: 'night', night: newNight(),
    turns: newTurns(), guide: null, silenced: null, lastSilenced: null, voting: null, avenging: null, news: '', lastSaved: null, shotUsed: false, winner: null, log: [],
  });
  past = [];
  shown = new Set();
  dealStep = 'pick';
  stopTalk();
  // بدون حكم وأول ليلة فيها قتل؟ كل واحد يشوف كرته ويختار بنفس الدور
  if (noJudge() && !isCalmNight()) return startNight();
  go('deal');
}

// ---------- 3) تمرير الجوال ----------
// كل واحد يضغط اسمه، يشوف كرته، ثم يعطي الجوال للي جنبه.
function pickMe(i) {
  holder = i;
  setDeal('me');
}
function showMyCard() {
  game.seen.push(holder); // من الحين ينشال اسمه: لو أحد شاف كرت غيره، ينكشف
  save();
  setDeal('card');
}
function setDeal(step) {
  dealStep = step;
  drawDeal();
  scrollTo(0, 0);
}

// ---------- 4) الليل ----------
// مع حكم: اللوحة وفوقها تمشية الليل. بدون حكم: شاشة الليل اللي تدور على الكل
function startNight() {
  stopNight();
  if (noJudge()) return go('night');
  go('board');
  if (window.nightGuide) startGuide();
}
let autoNight = null;
function drawNight() {
  autoNight ??= window.autoNight({
    game: () => game, make, makeButton, makeImage, isAlive, isCalmNight, save, randomBelow, morning, log,
    canUndo: () => past.length > 0,
    undo: () => { stopNight(); undo(); },
    forget: () => { past = []; }, // بدأ الليل؟ ما نبي أحد يرجع ويشوف اختيارات غيره
  });
  autoNight.draw();
}
function stopNight() {
  autoNight?.stop();
}

const isCalmNight = () => game.round === 1 && game.calm === 'yes';

// هل الناس شافوا كرت هذا الميت؟
function wasRevealed(p) {
  const byVote = markOf(p) === 'by-vote';
  return game.reveal === 'all' || game.reveal === (byVote ? 'voted' : 'killed');
}

// الأدوار اللي الحكم يناديها الليلة. note = تنبيه للحكم إذا الدور ما له اختيار
function nightRoles() {
  const list = [];
  for (const role of NIGHT_ORDER) {
    if (role !== 'mafia' && !chosenRoles().includes(role)) continue;
    let note = '';
    if (!hasAlive(role)) {
      const holder = game.players.find((p) => p.role === role);
      if (!holder || wasRevealed(holder)) continue; // انكشف للكل، ما له داعي نناديه
      note = 'ميت! ناده برضو وانتظر شوي، عشان توهمهم 🤫';
    } else if (role === 'mafia' && isCalmNight()) note = 'ليلة هادية: يتعرفون على بعض بس، بدون قتل';
    else if (role === 'sniper' && isCalmNight()) note = 'ليلة هادية: ما يطلق الليلة';
    else if (role === 'sniper' && game.shotUsed) note = 'طلقته راحت. ناده برضو وانتظر شوي، عشان توهمهم 🤫';
    list.push({ role, note });
  }
  return list;
}

// اختيار بالليل: تضغطه مرة ثانية ينشال. وما يصير شي فعلي لين يطلع الصباح.
function markNight(action, i) {
  choose(action, i);
  closeBox();
}
function toggleSilence(i) {
  choose('silenced', i);
  closeBox();
}
// التسكيت محفوظ لحاله، لأنه يبقى للنهار
const chosen = (action) => (action === 'silenced' ? game.silenced : game.night[action]);
function choose(action, i) {
  remember();
  const value = chosen(action) === i ? null : i;
  if (action === 'silenced') game.silenced = value;
  else game.night[action] = value;
  save();
}

// نسجل وش صار بس. النقاط تنحسب بشاشة الفوز
function log(event) {
  game.log.push(event);
}
// التصويت: مين صوّت على مين، ومين طلع. مع الحكم ما نعرف مين صوّت، فما نسجل
function logVote(out, votes = game.voting && game.voting.votes) {
  if (!votes) return;
  const voters = [...game.players.keys()].filter((i) => isAlive(game.players[i]));
  log({ type: 'vote', votes: voters.map((voter, n) => [voter, votes[n]]), out });
}

function takeOut(i, how) {
  game.players[i].out = how;
}

// القناص: يصيب مافيا يطلع لحاله، ويصيب غيره يموت القناص معه.
// اللي أسعفه الدكتور ينجو من الطلقة، بس القناص يدفع ثمن غلطته.
function shoot(target, saved) {
  game.shotUsed = true;
  log({ type: 'shot', target, died: target !== saved });
  if (target !== saved) takeOut(target, 'sniped');
  if (isMafiaRole(game.players[target].role)) return;
  const sniper = game.players.findIndex((p) => p.role === 'sniper');
  if (isAlive(game.players[sniper])) takeOut(sniper, 'backfire');
}

function morning() {
  remember();
  const { killed, saved, sniped } = game.night;
  const before = game.players.map(isAlive);

  if (sniped !== null) shoot(sniped, saved); // القناص يطلق حتى لو انقتل بنفس الليلة
  if (killed !== null && killed !== saved && isAlive(game.players[killed])) {
    takeOut(killed, 'killed');
    log({ type: 'kill', target: killed });
  }
  if (killed !== null && killed === saved) log({ type: 'save', target: saved });
  if (game.silenced !== null) log({ type: 'silence', target: game.silenced });

  game.lastSaved = saved;
  game.night = newNight();
  game.phase = 'day';
  game.screen = 'board';
  if (noJudge()) past = [];
  draw();

  const dead = game.players.filter((p, i) => before[i] && !isAlive(p));
  const quiet = game.silenced === null ? null : game.players[game.silenced];
  const parts = [make('h2', 'طلع الصباح')];
  parts.push(make('p', dead.length ? `مات الليلة: ${dead.map((p) => p.name).join(' و')}` : 'ما مات أحد الليلة!'));
  if (quiet && isAlive(quiet)) parts.push(make('p', `المسكّت اليوم: ${quiet.name}`));
  if (game.reveal === 'killed' || game.reveal === 'all') {
    for (const p of dead) parts.push(makeCard(p.role, p.name, ROLES[p.role].name));
  }
  openBox(...parts, makeButton('كمّل', () => { closeBox(); checkWinner(); }));
}

// "طلع فلان": الكلمة بلون، والاسم داخل مربع بلون ثاني عشان يوضح
function newsLine(tag, news, className) {
  const line = make(tag, news, className);
  const start = 'طلع ';
  if (!news.startsWith(start)) return line;
  // مع المنتقم يصيرون اسمين: "طلع فلان وأخذ معه فلان"
  const [first, second] = news.slice(start.length).split(TOOK);
  line.replaceChildren(start, make('span', first, 'out-name'));
  if (second) line.append(TOOK, make('span', second, 'out-name'));
  return line;
}
const TOOK = ' وأخذ معه ';

// news = سطر يطلع أول الليل: مين طلع بالتصويت
function nextNight(news = '') {
  game.news = news;
  game.voting = null;
  game.round++;
  game.phase = 'night';
  game.lastSilenced = game.silenced;
  game.silenced = null; // التسكيت جولة وحدة
  game.turns = newTurns();
  game.guide = null;
  stopTalk();
  startNight();
}

// ---------- 4) النهار والتصويت ----------
// مربعات أرقام صغيرة: من رقم إلى رقم، وتضغط واحد
function makeNumbers(from, to, onPick, current = null) {
  const grid = make('div', '', 'numbers');
  for (let n = from; n <= to; n++) {
    const b = makeButton(n, () => onPick(n));
    b.setAttribute('aria-pressed', n === current);
    grid.append(b);
  }
  return grid;
}

// يبقى إذا اقتنع نص اللي صوتوا عليه أو أكثر
const staysAfter = (convinced, votes) => convinced * 2 >= votes;

// التبرير: دقيقة، ثم الحكم يحط كم واحد اقتنع، والجوال يقول يبقى ولا يطلع
// back = وش يسوي زر الرجوع
function defend(i, votes, back = closeBox) {
  const name = game.players[i].name;
  talk?.pause();
  const timer = makeTimer(DEFENSE_SECONDS);
  // تحط العدد، والجوال يقرر على طول. غلطت؟ زر التراجع
  const decide = (convinced) => {
    timer.pause();
    $('box').close();
    if (staysAfter(convinced, votes)) stay(`${name} يبقى 👍🏻`);
    else voteOut(i, 'voted');
  };

  openBox(
    make('h2', `${name}، برر!`),
    timer.element,
    make('p', 'كم واحد اقتنع؟'),
    makeNumbers(0, votes, decide),
    makeButton('رجوع', () => { timer.pause(); $('box').close(); back(); }, 'quiet plain'),
  );
  timer.start();
}

// اقتنعوا فيه، أو ما طلع أحد: الليل يبدأ على طول
function stay(news, votes) {
  remember();
  logVote(null, votes);
  nextNight(news);
}

// بدون حكم: يبدأ لحاله إذا خلص وقت المناقشة
function startVote() {
  stopTalk();
  game.voting = { votes: [], among: null };
  go('vote');
}
let drawVote = null;

function voteOut(i, how) {
  remember();
  logVote(i);
  game.voting = null;
  game.screen = 'board';
  takeOut(i, how);
  const player = game.players[i];
  if (player.role === 'joker') return finish('joker');
  if ($('box').open) $('box').close();
  if (player.role === 'avenger') return askRevenge(i); // قبل ما نشوف مين فاز، لأنه ممكن ياخذ مافيا
  afterVote([player]);
}

// المنتقم طلع بالتصويت: يختار واحد يطلع معه
function askRevenge(i) {
  game.avenging = i; // محفوظ، عشان لو تحدّثت الصفحة يكمل من هنا
  draw();
  const grid = make('div', '', 'picks');
  game.players.forEach((p, n) => {
    if (isAlive(p)) grid.append(makeButton(p.name, () => revenge(i, n)));
  });
  openBox(
    makeImage('avenger'),
    make('h2', `${game.players[i].name} هو المنتقم!`),
    make('p', 'مين تاخذ معك؟'),
    grid,
    ...(past.length ? [makeButton('تراجع', () => { $('box').close(); undo(); }, 'quiet plain')] : []),
  );
}
function revenge(i, target) {
  game.avenging = null;
  takeOut(target, 'avenged');
  log({ type: 'revenge', target });
  $('box').close();
  afterVote([game.players[i], game.players[target]]);
}

// out = اللي طلعوا: واحد، أو المنتقم واللي معه
function afterVote(out) {
  // ما فاز أحد؟ الليل يبدأ على طول
  const news = `طلع ${out.map((p) => p.name).join(TOOK)}`;
  const next = () => { if (!checkWinner()) nextNight(news); };
  if (game.reveal !== 'voted' && game.reveal !== 'all') return next();

  // لازم الكل يشوف الكرت أول
  draw();
  const parts = [newsLine('h2', news), ...out.map((p) => makeCard(p.role, out.length > 1 ? p.name : ROLES[p.role].name, out.length > 1 ? ROLES[p.role].name : undefined))];
  parts.push(makeButton('كمّل', () => { closeBox(); next(); }));
  if (noJudge()) parts.push(makeButton('تراجع', () => { $('box').close(); undo(); }, 'quiet plain'));
  openBox(...parts);
}

function checkWinner() {
  const winner = findWinner();
  if (winner) finish(winner);
  return winner;
}
function finish(winner) {
  game.winner = winner;
  stopTalk();
  if ($('box').open) $('box').close();
  go('result');
}

// ---------- النوافذ ----------
function openBox(...parts) {
  $('box').replaceChildren(...parts);
  if (!$('box').open) $('box').showModal();
  $('box').scrollTop = 0;
}
function closeBox() {
  $('box').close();
  draw();
}
function say(title, text) {
  openBox(make('h2', title), make('p', text), makeButton('تمام', closeBox));
}

// خيارات اللاعب لما الحكم يضغط اسمه
function openPlayer(i) {
  const p = game.players[i];
  if (!isAlive(p)) return say(p.name, `${outText(p)}. لو بالغلط، استخدم زر التراجع تحت.`);

  const parts = [make('h2', p.name)];
  // blocked: الدكتور والحكيم ما يختارون نفس الشخص ليلتين ورا بعض، فالزر مقفل
  const option = (text, isOn, onClick, blocked = false) => {
    const b = makeButton(isOn ? `إلغاء: ${text}` : text, onClick, isOn ? 'on' : '');
    b.disabled = blocked && !isOn;
    parts.push(b);
  };

  if (game.phase === 'night') {
    if (!isCalmNight()) option('مقتول', game.night.killed === i, () => markNight('killed', i));
    if (hasAlive('doctor')) option('أسعفه الدكتور', game.night.saved === i, () => markNight('saved', i), game.lastSaved === i);
    if (hasAlive('sniper') && !game.shotUsed && !isCalmNight() && p.role !== 'sniper') {
      option('قنصه القناص', game.night.sniped === i, () => markNight('sniped', i));
    }
  } else {
    const others = game.players.filter(isAlive).length - 1; // الكل ما عدا هو
    parts.push(
      make('p', 'كم واحد صوّت عليه؟'),
      makeNumbers(1, others, (votes) => defend(i, votes)),
      makeButton('برا بالإجماع (بدون تبرير)', () => voteOut(i, 'unanimous'), 'none'),
    );
  }
  if (hasAlive('sage') && !noJudge()) option('مسكّت', game.silenced === i, () => toggleSilence(i), game.lastSilenced === i);
  parts.push(makeButton('رجوع', closeBox, 'quiet plain'));
  openBox(...parts);
}

function askEnd() {
  openBox(
    make('h2', 'تنهي اللعبة الحين؟'),
    make('p', 'الأسماء والشخصيات تبقى محفوظة'),
    makeButton('إنهاء اللعبة', () => { $('box').close(); stopTalk(); stopNight(); go('roles'); }, 'none'),
    makeButton('كمّل اللعب', closeBox),
  );
}

// ---------- التايمر ----------
let sound = null;
function beep() {
  try {
    sound ??= new AudioContext();
    const tone = sound.createOscillator();
    const volume = sound.createGain();
    volume.gain.value = 0.2;
    tone.frequency.value = 880;
    tone.connect(volume).connect(sound.destination);
    tone.start();
    tone.stop(sound.currentTime + 0.7);
  } catch {}
  try { navigator.vibrate?.([300, 120, 300]); } catch {}
}

// يصنع تايمر كامل: الشاشة وزر التشغيل/الإيقاف وزر الإعادة
function makeTimer(seconds, onEnd) {
  let left = seconds, endsAt = 0, ticking = null;
  const element = make('div', '', 'timer');
  const label = make('div', '', 'big');
  const toggle = makeButton('', () => (ticking ? pause() : start()));
  const reset = makeButton('من جديد', () => { pause(); left = seconds; show(); }, 'none');
  const buttons = make('div', '', 'pair');
  buttons.append(toggle, reset);
  element.append(label, buttons);

  function show() {
    label.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    element.classList.toggle('low', left <= 10 && left > 0);
    element.classList.toggle('done', left === 0);
    toggle.textContent = ticking ? 'إيقاف' : left === 0 ? 'انتهى الوقت' : left === seconds ? 'ابدأ' : 'كمّل';
    toggle.disabled = left === 0;
  }
  function start() {
    if (ticking || left === 0) return;
    endsAt = Date.now() + left * 1000; // نحسب من ساعة الجهاز، عشان ما يتأخر
    ticking = setInterval(() => {
      left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      if (left === 0) { pause(); beep(); }
      show();
      if (left === 0) onEnd?.();
    }, 200);
    show();
  }
  function pause() {
    clearInterval(ticking);
    ticking = null;
    show();
  }
  show();
  return { element, start, pause };
}
function stopTalk() {
  talk?.pause();
  talk = null;
}
function setMinutes(n) {
  game.minutes = n;
  stopTalk();
  draw();
}

// ---------- الرسم ----------
// بعد أي تغيير نستدعي draw: تحفظ، وتعرض الشاشة الصح.
function draw() {
  save();
  document.body.dataset.screen = game.screen;
  document.body.dataset.phase = ['board', 'night'].includes(game.screen) ? game.phase : '';
  for (const id of ['names', 'roles', 'deal', 'night', 'board', 'vote', 'result']) $(id).hidden = id !== game.screen;
  if (game.screen === 'names') drawNames();
  if (game.screen === 'roles') drawRoles();
  if (game.screen === 'deal') drawDeal();
  if (game.screen === 'night') drawNight();
  if (game.screen === 'board') drawBoard();
  if (game.screen === 'vote') {
    drawVote ??= window.voting({ game: () => game, make, makeButton, isAlive, save, draw, defend, stay });
    drawVote();
  }
  if (game.screen === 'result') drawResult();
}

function drawNames() {
  $('name-error').textContent = '';
  $('name-list').replaceChildren(...game.players.map((p, i) => {
    const row = make('div', '', 'name-row');
    const input = make('input');
    input.id = 'name-' + i;
    input.value = p.name;
    input.placeholder = `لاعب ${i + 1}`;
    input.setAttribute('aria-label', `اسم لاعب ${i + 1}`);
    input.maxLength = 20;
    input.oninput = () => { p.name = input.value; save(); };
    // Enter ينقلك للي بعده
    input.onkeydown = (e) => { if (e.key === 'Enter') ($('name-' + (i + 1)) || $('to-roles')).focus(); };
    row.append(input);
    if (game.players.length > MIN_PLAYERS) {
      const remove = makeButton('×', () => { game.players.splice(i, 1); draw(); });
      remove.setAttribute('aria-label', `حذف لاعب ${i + 1}`);
      row.append(remove);
    }
    return row;
  }));
  $('add-name').hidden = game.players.length >= MAX_PLAYERS;
}

// أزرار تختار منها واحد
function makeOptions(id, choices, current, onPick) {
  $(id).replaceChildren(...Object.entries(choices).map(([key, text]) => {
    const b = makeButton(text, () => { onPick(key); draw(); });
    b.setAttribute('aria-pressed', String(key) === String(current));
    return b;
  }));
}

// ---------- ورقة الحكيم اللي تنقلب ----------
const SAGE_SIDES = { town: 'معكم 😇', mafia: 'مافيا 🤫', random: 'عشوائي 🎲' };
let shownSide = null; // وش كانت الورقة تعرض قبل، عشان نقلبها قدامهم

// الورقة لها وجهين فوق بعض: الحكيم، وخلفه مافيا التسكيت. CSS يلفها
function makeSageSlot(card) {
  const side = game.on.sage ? game.sageSide : 'town';
  const face = (role, name, about) => {
    const el = make('span', '', `face ${role}`);
    el.append(makeImage(role), make('b', name), make('small', about));
    return el;
  };
  const isRandom = side === 'random';
  const front = face('sage', isRandom ? 'حكيم.. ولا مافيا؟' : ROLES.sage.name,
    isRandom ? 'ممكن معكم، وممكن مع المافيا. ما يدري إلا هو!' : ROLES.sage.about);
  const half = makeImage('silencer'); // نص وجهه الشرير، يطلع مع العشوائي
  half.className = 'half-evil';
  front.append(half);
  const flip = make('span', '', `flip ${shownSide || side}`);
  flip.append(front, face('silencer', ROLES.silencer.name, 'مع المافيا وينحسب منهم. هم يذبحون وهو يسكّت'));
  card.append(flip);
  card.classList.toggle('evil', side === 'mafia');

  const slot = make('div', '', 'slot');
  slot.append(card);
  if (game.on.sage && noJudge()) {
    const sides = make('div', '', 'sides');
    sides.append(...Object.entries(SAGE_SIDES).map(([key, text]) => {
      const b = makeButton(text, () => { game.sageSide = key; draw(); });
      b.setAttribute('aria-pressed', key === side);
      b.disabled = key !== 'town' && !sageCanTurn();
      return b;
    }));
    slot.append(sides);
    if (!sageCanTurn()) slot.append(make('p', 'الباقي يحتاج 2 مافيا', 'need'));
  }

  // نرسمها على وضعها القديم، ثم نغيّر الكلاس بعد لحظة، فالمتصفح يحرّكها بدال ما تتغيّر فجأة
  if (shownSide && shownSide !== side) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      flip.className = `flip moving ${side}`;
    }));
  }
  shownSide = side;
  return slot;
}

function drawRoles() {
  fixRoles();
  save();
  const left = citizensLeft();
  $('count').textContent = `العدد ${game.players.length}: المافيا ${game.mafia}، الشخصيات ${chosenRoles().length}، المواطنين ${left}`;

  // عدد المافيا
  const box = make('div');
  const numbers = make('div', '', 'options');
  for (let m = 1; m <= MAX_MAFIA; m++) {
    const b = makeButton(m, () => { game.mafia = m; draw(); });
    b.setAttribute('aria-pressed', game.mafia === m);
    b.setAttribute('aria-label', `${m} مافيا`);
    b.disabled = m > maxMafia();
    numbers.append(b);
  }
  box.append(make('h2', 'كم مافيا؟'), make('p', ROLES.mafia.about), numbers);
  $('mafia-count').replaceChildren(makeImage('mafia'), box);

  // باقي الشخصيات: تفعّل أو تقفل
  $('role-list').replaceChildren(...FIXED.map((role) => {
    const b = makeButton('', null, 'role fixed');
    b.disabled = true;
    b.append(makeImage(role), make('b', ROLES[role].name), make('small', ROLES[role].about), make('i', 'أساسي'));
    return b;
  }), ...OPTIONAL.map((role) => {
    const b = makeButton('', () => { game.on[role] = !game.on[role]; draw(); }, 'role');
    b.setAttribute('aria-pressed', !!game.on[role]);
    b.disabled = !game.on[role] && left === 0; // ما بقى لاعبين لها
    if (role === 'sage') return makeSageSlot(b);
    b.append(makeImage(role), make('b', ROLES[role].name), make('small', ROLES[role].about));
    return b;
  }));

  $('slogan').hidden = JUDGE_OPTION;
  $('judge-panel').hidden = !JUDGE_OPTION;
  makeOptions('judge', JUDGE, game.judge, (key) => { game.judge = key; });
  $('judge-about').textContent = game.judge === 'no' ? 'كلكم تلعبون، والجوال يدور عليكم بالليل' : 'واحد يمسك الجوال ويدير اللعبة، وما يلعب معكم';
  makeOptions('win-mode', WIN_MODES, game.winMode, (key) => { game.winMode = Number(key); });
  makeOptions('reveal', REVEAL, game.reveal, (key) => { game.reveal = key; });
  makeOptions('calm', CALM, game.calm, (key) => { game.calm = key; });
}

function drawDeal() {
  const total = game.players.length;
  const seen = game.seen.length;

  if (dealStep === 'me') {
    const back = makeButton('', showMyCard, 'card back');
    const coin = make('img');
    coin.src = '../images/bronze.png';
    coin.alt = '';
    back.append(coin, make('div', 'مين أنا؟', 'big'), make('div', 'اضغط الكرت، وانتبه لا أحد يشوف'));
    return $('deal').replaceChildren(
      make('h2', game.players[holder].name),
      back,
      makeButton('مو أنا، رجوع للأسماء', () => setDeal('pick'), 'quiet'),
    );
  }
  if (dealStep === 'card') {
    const player = game.players[holder];
    const friends = game.players.filter((p) => p !== player && isMafiaRole(p.role)).map((p) => p.name);
    const about = isMafiaRole(player.role) && friends.length ? `${player.role === 'silencer' ? `${ROLES.silencer.about} ` : ''}${friends.length > 1 ? 'أخوياك' : 'خويك'}: ${friends.join(' و')}` : undefined;
    return $('deal').replaceChildren(
      make('h2', `${player.name}، أنت`),
      makeCard(player.role, undefined, about),
      makeButton('حفظته، أخفيه', () => setDeal('pick')),
    );
  }
  if (seen >= total && noJudge()) {
    return $('deal').replaceChildren(
      make('p', 'كلكم عرفتوا أدواركم'),
      make('div', 'جاهزين لليل؟', 'big who'),
      makeButton('وقت النوم 🌙', startNight),
    );
  }
  if (seen >= total) { // خلصوا كلهم
    return $('deal').replaceChildren(
      make('p', 'كلهم عرفوا أدوارهم'),
      make('div', 'عط الجوال للحكم', 'big who'),
      makeButton('أنا الحكم', startNight),
    );
  }
  // الأسماء اللي ما شافت كروتها
  const names = make('div', '', 'waiting');
  game.players.forEach((p, i) => {
    if (!game.seen.includes(i)) names.append(makeButton(p.name, () => pickMe(i)));
  });
  $('deal').replaceChildren(
    make('div', seen ? 'عط الجوال للي جنبك' : 'مين يبدأ؟', 'big who'),
    make('p', 'اضغط اسمك أنت بس'),
    names,
    make('p', `باقي ${total - seen} من ${total}`, 'step'),
  );
}

function drawBoard() {
  const isNight = game.phase === 'night';
  const guided = !!window.nightGuide; // ملف تمشية الليل مضاف في index.html؟
  const count = game.players.filter(isAlive).length;
  $('phase').textContent = isNight ? `الليلة ${game.round}` : `النهار ${game.round}`;
  $('alive').textContent = `الباقين ${count} من ${game.players.length}`;
  $('hint').textContent = isNight ? guided ? 'كمّل الليل، ولو غلطت اضغط الاسم وعدّل' : isCalmNight() ? 'ليلة هادية: بدون قتل' : 'اضغط الاسم وسجّل اللي صار، وبعدها وقت الصباح' : noJudge() ? '' : 'صوّتوا على أحد؟ اضغط اسمه';

  // كلام الحكم بالليل، للشخصيات المفعّلة بس
  $('night-help').hidden = !isNight || guided;
  $('night-list').replaceChildren(
    make('li', 'الكل يغمض عيونه'),
    ...nightRoles().map(({ role, note }) => make('li', note ? `${ROLES[role].name}: ${note}` : ROLES[role].night)),
    make('li', 'الكل يفتح عيونه'),
  );

  // تايمر المناقشة
  $('talk').hidden = isNight;
  if (!isNight) {
    talk ??= makeTimer(game.minutes * 60, noJudge() ? startVote : null);
    const minutes = make('div', '', 'minutes');
    for (let n = 1; n <= 5; n++) {
      const b = makeButton(n, () => setMinutes(n));
      b.setAttribute('aria-pressed', game.minutes === n);
      b.setAttribute('aria-label', `${n} دقايق`);
      minutes.append(b);
    }
    $('talk').replaceChildren(make('p', 'وقت المناقشة بالدقايق'), minutes, talk.element);
  }

  $('tiles').replaceChildren(...game.players.map((p, i) => makeTile(p, i)));

  const allShown = shown.size === game.players.length;
  $('board-actions').replaceChildren();
  // بدون حكم ما أحد يكشف الأدوار، لأن اللوحة قدام الكل
  if (!noJudge()) $('board-actions').append(makeButton(allShown ? 'أخفِ كل الأدوار' : 'اكشف كل الأدوار للحكم', () => {
    shown = new Set(allShown ? [] : game.players.keys());
    draw();
  }, 'quiet'));
  $('board-actions').append(
    noJudge() ? makeButton('وقت التصويت', startVote) // بعد التصويت يبدأ الليل لحاله
      : !isNight ? makeButton('الليلة الجاية', () => { remember(); nextNight(); })
      : guided ? makeButton('كمّل الليل 🌙', startGuide)
      : makeButton('وقت الصباح', morning),
  );
  if (past.length) $('board-actions').append(makeButton('تراجع', undo, 'quiet'));
}

// نعطي ملف تمشية الليل الأدوات اللي يحتاجها بس
function startGuide() {
  window.nightGuide({
    game: () => game, make, makeButton, makeImage, openBox, closeBox, isAlive,
    nightRoles, chosen, choose, morning, save, remember,
  });
}

// اللي طلع بالنهار (تصويت أو مع المنتقم) شخطة سوداء، واللي مات بالليل خط دم
const markOf = (p) => (['voted', 'unanimous', 'avenged'].includes(p.out) ? 'by-vote' : 'by-blood');
// بدون حكم اللوحة قدام الكل، فما نقول مين قتله، عشان ما ينفضح القناص. الحقيقة تطلع بشاشة الفوز
const outText = (p) => (noJudge() && markOf(p) === 'by-blood' ? 'تم اغتياله' : OUT[p.out]);

// مربع اللاعب: اسمه، ووضعه، ودوره المخفي
function makeTile(p, i) {
  const notes = [];
  if (p.out) notes.push(outText(p));
  else {
    if (game.night.killed === i) notes.push('مقتول');
    if (game.night.saved === i) notes.push('أسعفه الدكتور');
    if (game.night.sniped === i) notes.push('قنصه القناص');
    if (game.silenced === i) notes.push('مسكّت 🤐');
  }
  const tile = make('div', '', 'tile' + (p.out ? ' out ' + markOf(p) : '') + (game.silenced === i && !p.out ? ' quiet-now' : ''));
  const name = makeButton(p.name, () => openPlayer(i), 'name');
  if (notes.length) name.append(make('small', notes.join('، ')));

  tile.append(name);
  if (noJudge()) { // التصويت له شاشة لحاله، فالاسم هنا للعرض بس
    name.disabled = true;
    return tile;
  }

  const isShown = shown.has(i);
  const secret = makeButton(isShown ? ROLES[p.role].name : 'اكشف الدور', () => {
    if (isShown) shown.delete(i); else shown.add(i);
    draw();
  }, 'secret' + (isShown && isMafiaRole(p.role) ? ' is-mafia' : ''));
  tile.append(secret);
  return tile;
}

// \u200E = علامة مخفية تخلي السالب يطلع قبل الرقم بالعربي
const signed = (n) => `\u200E${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;

// تفاصيل نقاط لاعب: ذبح ×2 = +60
function showScore(p, { total, lines }) {
  const list = make('div', '', 'score');
  list.append(...lines.map(({ text, times, points }) => {
    const row = make('div', '', points < 0 ? 'minus' : '');
    row.append(make('span', times > 1 ? `${text} ×${times}` : text), make('b', signed(points)));
    return row;
  }));
  openBox(
    makeImage(p.role),
    make('h2', `${ROLES[p.role].name} ${p.name}`),
    lines.length ? list : make('p', 'ما سوى شي يجيب نقاط أو ينقصها'),
    make('div', `المجموع ${signed(total)}`, 'big'),
    makeButton('تمام', () => $('box').close()),
  );
}

function drawResult() {
  const names = (role) => game.players.filter((p) => p.role === role).map((p) => p.name).join(' و');
  const card = {
    mafia: () => makeCard('mafia', 'فازت المافيا!', game.players.filter((p) => isMafiaRole(p.role)).map((p) => p.name).join(' و')),
    citizens: () => makeCard('citizen', 'فاز المواطنين!', 'طلّعوا كل المافيا'),
    joker: () => makeCard('joker', `الجوكر: ${names('joker')}\n🤡😂`, 'ضحك عليكم وفاز لحاله'),
  }[game.winner]();

  // ثلاث مجموعات: المافيا، ثم الشخصيات، والمواطنين مرصوصين تحت
  const isJokerWin = (p) => game.winner === 'joker' && p.role === 'joker'; // طلع بالتصويت، بس هو الفايز
  const status = (p) => make('small', isJokerWin(p) ? 'طلعوه وفاز!' : p.out ? OUT[p.out] : 'باقي للنهاية');
  const group = (title, className, inside, people, makeOne) => {
    const box = make('div', '', 'group ' + className);
    const grid = make('div', '', inside);
    grid.append(...people.map(makeOne));
    box.append(make('h2', title), grid);
    return people.length ? box : '';
  };
  const withPicture = (p) => {
    const el = make('div', '', 'person' + (isJokerWin(p) ? ' champion' : p.out ? ' dead ' + markOf(p) : ''));
    const text = make('div', p.name);
    if (p.role !== 'mafia') text.append(make('small', ROLES[p.role].name));
    text.append(status(p));
    el.append(makeImage(p.role), text);
    return el;
  };
  const nameOnly = (p) => {
    const el = make('div', p.name, p.out ? 'dead ' + markOf(p) : '');
    el.append(status(p));
    return el;
  };
  const of = (check) => game.players.filter((p) => check(p.role));
  const list = make('div');
  list.append(
    group('المافيا', 'mafia', 'people', of(isMafiaRole), withPicture),
    group('الشخصيات', '', 'people', of((role) => !isMafiaRole(role) && role !== 'citizen'), withPicture),
    group('المواطنين', '', 'crowd', of((role) => role === 'citizen'), nameOnly),
  );
  // الصدارة يسار: مرتبة بالنقاط، ولون كل واحد يدل على شخصيته. تضغط الاسم تطلع التفاصيل
  const rank = make('aside', '', 'rank');
  if (noJudge()) {
    const scores = scoreGame(game.players, game.log, game.winner);
    const order = [...game.players.keys()].sort((a, b) => scores[b].total - scores[a].total);
    rank.append(make('h2', 'الصدارة ☝🏻'), ...order.map((i) => {
      const p = game.players[i];
      const row = makeButton('', () => showScore(p, scores[i]), `row as-${p.role}`);
      const text = make('span', '', 'who');
      text.append(make('small', ROLES[p.role].name), p.name);
      row.append(makeImage(p.role), text, make('b', signed(scores[i].total)));
      return row;
    }));
  }
  const pair = make('div', '', noJudge() ? 'with-rank' : '');
  pair.append(list, ...(noJudge() ? [rank] : []));

  $('result').replaceChildren(
    make('h1', 'فوووووز!'),
    card,
    pair,
    makeButton('لعبة جديدة بنفس الأسماء', () => go('roles')),
    ...(past.length ? [makeButton('تراجع عن آخر حركة', undo, 'quiet')] : []),
  );
}

// الرجوع للصفحة الرئيسية. .. يعني المجلد اللي فوق
// المباراة تبقى محفوظة، ويرجع لها لو فتح اللعبة ثاني.
function goHome() {
  if (game.screen === 'result') game.screen = 'names';
  save();
  location.href = '../index.html';
}

// ---------- التشغيل ----------
$('add-name').onclick = () => {
  game.players.push(newPlayer());
  draw();
  $('name-' + (game.players.length - 1)).focus();
};
$('to-roles').onclick = toRoles;
$('to-home').onclick = goHome;
$('to-names').onclick = () => go('names');
$('end-game').onclick = askEnd;
$('start').onclick = start;
$('box').oncancel = (e) => e.preventDefault(); // زر Esc ما يقفل النافذة
draw();
if (game.screen === 'board' && game.phase === 'night' && window.nightGuide) startGuide(); // تحدّثت الصفحة بالليل؟ نكمل
if (game.screen === 'board' && game.avenging !== null) askRevenge(game.avenging);

// نخلي شاشة الجوال ما تطفي وقت اللعب (إذا الجوال يدعمها)
async function keepAwake() {
  try { await navigator.wakeLock?.request('screen'); } catch {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });
document.addEventListener('click', keepAwake, { once: true });
}
