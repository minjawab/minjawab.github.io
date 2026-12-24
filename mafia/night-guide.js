// تمشية الليل خطوة خطوة: ميزة لحالها، ما تلمس قوانين اللعبة.
// تبي تلغيها؟ احذف سطر night-guide.js من index.html، وكل شي ثاني يشتغل مثل ما هو.

// tools = الأدوات اللي تعطينا ياها game.js: حالة اللعبة، والنوافذ، وتسجيل الاختيار
window.nightGuide = (tools) => {
  const { game, make, makeButton, makeImage, openBox, closeBox, isAlive } = tools;

  // وش يقول الحكم لكل دور، وأي اختيار نسجله
  const LINES = {
    mafia: { open: 'المافيا يفتحون عيونهم', close: 'المافيا يغمضون عيونهم', ask: 'مين تقتلون؟', action: 'killed' },
    doctor: { open: 'الدكتور يفتح عيونه', close: 'الدكتور يغمض عيونه', ask: 'مين تسعف؟', action: 'saved' },
    elder: { open: 'الشايب يفتح عيونه', close: 'الشايب يغمض عيونه', ask: 'مين تشك فيه؟' },
    sniper: { open: 'القناص يفتح عيونه', close: 'القناص يغمض عيونه', ask: 'تطلق على مين؟ أو تأجل؟', action: 'sniped' },
    sage: { open: 'الحكيم يفتح عيونه', close: 'الحكيم يغمض عيونه', ask: 'مين تسكّت؟', action: 'silenced' },
  };

  const steps = tools.nightRoles(); // الأدوار اللي ينادونها الليلة، بالترتيب
  let at = -1;                      // -1 = البداية: الكل يغمض
  let asked = null;                 // مين سأل عنه الشايب

  function move(by) {
    at += by;
    asked = null;
    show();
  }

  function show() {
    if (at < 0) {
      return openBox(
        make('p', 'قل بصوت عالي:'),
        make('h2', 'الكل يغمض عيونه', 'loud'),
        makeButton('التالي', () => move(1)),
        makeButton('رجوع للوحة', closeBox, 'quiet plain'),
      );
    }
    const last = steps[at - 1];
    const parts = last ? [make('p', LINES[last.role].close)] : [];

    if (at === steps.length) {
      return openBox(
        ...parts,
        make('h2', 'الكل يفتح عيونه', 'loud'),
        makeButton('وقت الصباح', tools.morning),
        makeButton('السابق', () => move(-1), 'quiet plain'),
      );
    }

    const { role, note } = steps[at];
    const line = LINES[role];
    const holders = game().players.filter((p) => p.role === role).map((p) => p.name).join(' و');
    parts.push(makeImage(role), make('h2', line.open, 'loud'), make('p', holders, 'holder'));

    if (note) parts.push(make('p', note, 'note')); // ميت أو ما له اختيار الليلة
    else parts.push(make('p', line.ask), makePicks(role, line.action));

    if (role === 'elder' && asked !== null) {
      const isMafia = game().players[asked].role === 'mafia';
      parts.push(make('p', isMafia ? 'الجواب: إيه، مافيا 👍' : 'الجواب: لا، مو مافيا 👎', 'note'));
    }
    parts.push(
      makeButton('التالي', () => move(1)),
      makeButton('السابق', () => move(-1), 'quiet plain'),
    );
    openBox(...parts);
  }

  // أسماء الباقين. تضغط الاسم يتسجل، وتضغطه مرة ثانية ينشال
  function makePicks(role, action) {
    const grid = make('div', '', 'picks');
    game().players.forEach((p, i) => {
      if (!isAlive(p) || (role === 'sniper' && p.role === 'sniper')) return;
      const chosen = action ? tools.chosen(action) === i : asked === i;
      const blocked = action === 'saved' && !chosen && game().lastSaved === i;
      const b = makeButton(blocked ? `${p.name} (أسعفه أمس)` : p.name, () => {
        if (action) tools.choose(action, i);
        else asked = asked === i ? null : i;
        show();
      });
      b.disabled = blocked;
      b.setAttribute('aria-pressed', chosen);
      grid.append(b);
    });
    return grid;
  }

  show();
};
