// أدوات مشتركة بين "مين جاوب" و"مين أول": العناصر، العشوائية، العد، وشاشة الأسماء.
// نكتبها مرة وحدة هنا، ولو فيها غلط نصلحه بمكان واحد. القاعدة هذي اسمها DRY: لا تكرر نفسك.

const TEAMS = ['الفريق الأول', 'الفريق الثاني']; // إذا ما كتبوا اسم
const MAX_TEAM = 10; // أكثر عدد لاعبين في الفريق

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

// رسمة الفئة (SVG). مكتوبة في SECTIONS داخل xo/questions.js
function makeIcon(category) {
  const box = make('span', '', 'icon');
  const [, , drawing] = SECTIONS.flatMap(([, list]) => list).find(([name]) => name === category);
  box.innerHTML = drawing;
  return box;
}

// ---------- الحفظ ----------
function saveGame(key, game) {
  try { localStorage.setItem(key, JSON.stringify(game)); } catch (e) { /* بدون حفظ */ }
}
function loadGame(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
}

// ---------- العشوائية ----------
function randomBelow(n) {
  const limit = Math.floor(2 ** 32 / n) * n; // نرمي الأرقام الزايدة عشان الفرص تتساوى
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

// نسحب من قائمة مخلوطة مثل ورق اللعب، فما يتكرر شي لين تخلص كلها.
// decks = وين نحفظ الباقي، key = اسم القائمة، questions = كل الأسئلة [{ text, answer }]
// نحفظ نص السؤال مو رقمه، عشان لو زادت الأسئلة ما يخترب المحفوظ.
function drawFrom(decks, key, questions) {
  for (;;) {
    if (!decks[key] || !decks[key].length) decks[key] = shuffle(questions.map((q) => q.text));
    const text = decks[key].pop();
    const question = questions.find((q) => q.text === text);
    if (question) return question;
  }
}

// ---------- الوقت ----------
// يعد لين الصفر: onTick كل ثانية، ثم onEnd. ويرجّع دالة توقفه.
function countDown(seconds, onTick, onEnd) {
  const endsAt = Date.now() + seconds * 1000; // من ساعة الجهاز، عشان ما يتأخر
  let last = seconds;
  const id = setInterval(() => {
    const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    if (left === last) return;
    last = left;
    if (left) return onTick(left);
    clearInterval(id);
    onEnd();
  }, 50);
  onTick(seconds);
  return () => clearInterval(id);
}

let sound = null;
function beep(tone) {
  try {
    sound = sound || new AudioContext();
    const wave = sound.createOscillator();
    const volume = sound.createGain();
    volume.gain.value = 0.2;
    wave.frequency.value = tone;
    wave.connect(volume).connect(sound.destination);
    wave.start();
    wave.stop(sound.currentTime + 0.25);
  } catch (e) { /* الصوت مو مهم لو ما اشتغل */ }
}

// ---------- شاشة الأسماء ----------
// game.teams = [[{ name }, ...], [{ name }, ...]]
// game.titles = اسم كل فريق مثل ما كتبوه، وفاضي يعني الاسم الأساسي
// save = نحفظ بعد كل حرف، canRemove = هل نقدر نحذف هذا اللاعب؟
const teamTitle = (game, t) => game.titles[t].trim() || TEAMS[t];

function drawTeamsForm(box, game, save, canRemove = () => true) {
  const { teams, titles } = game;
  const redraw = () => { save(); drawTeamsForm(box, game, save, canRemove); };
  box.replaceChildren(...teams.map((team, t) => {
    const panel = make('div', '', `team team-${t}`);
    const title = make('input', '', 'team-title');
    title.value = titles[t];
    title.maxLength = 18;
    title.placeholder = TEAMS[t];
    title.setAttribute('aria-label', `اسم ${TEAMS[t]}`);
    title.oninput = () => { titles[t] = title.value; save(); };
    panel.append(title);
    team.forEach((p, i) => {
      const row = make('div', '', 'name-row');
      const input = make('input');
      input.value = p.name;
      input.maxLength = 20;
      input.placeholder = `لاعب ${i + 1}`;
      input.setAttribute('aria-label', `${TEAMS[t]}، لاعب ${i + 1}`);
      input.oninput = () => { p.name = input.value; save(); };
      row.append(input);
      if (team.length > 1 && canRemove(p)) {
        const remove = makeButton('×', () => { team.splice(i, 1); redraw(); });
        remove.setAttribute('aria-label', `حذف لاعب ${i + 1}`);
        row.append(remove);
      }
      panel.append(row);
    });
    if (team.length < MAX_TEAM) panel.append(makeButton('+ أضف لاعب', () => { team.push({ name: '' }); redraw(); }, 'quiet'));
    return panel;
  }));
}

// يرجّع { names, error }: الأسماء المكتوبة بس، ورسالة لو فيه غلط
function checkTeams(teams) {
  const names = teams.map((team) => team.map((p) => p.name.trim()).filter(Boolean));
  const all = names.flat();
  const twice = all.find((name, i) => all.indexOf(name) !== i);
  const error = names.some((team) => !team.length) ? 'اكتب اسم واحد على الأقل في كل فريق'
    : twice ? `اسم "${twice}" مكرر، ميّز بينهم` : '';
  return { names, error };
}
