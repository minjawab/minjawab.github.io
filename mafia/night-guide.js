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
  // محفوظ مع اللعبة، عشان لو رجع الحكم للوحة أو تحدّثت الصفحة يكمل من مكانه
  // at = الخطوة (-1 البداية: الكل يغمض)، وasked = مين سأل عنه الشايب
  const guide = () => (game().guide ??= { at: -1, asked: null });

  function move(by) {
    guide().at += by;
    tools.save();
    show();
  }

  function show() {
    const { at, asked } = guide();
    if (at < 0) {
      return openBox(
        ...(game().news ? [newsLine('p', game().news, 'note')] : []), // وش صار بالتصويت
        make('p', 'قل بصوت عالي:'),
        make('h2', 'الكل يغمض عيونه', 'loud'),
        makeButton('التالي', () => move(1)),
        makeButton('لوحة الحكم', closeBox, 'quiet plain'),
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
    // سأل الشايب؟ تطلع صورة الجواب بدال صورته: مافيا أو مواطن
    const answer = role === 'elder' && asked !== null ? (isMafiaRole(game().players[asked].role) ? 'mafia' : 'citizen') : null;
    parts.push(makeImage(answer ?? role), make('h2', answer ? `${game().players[asked].name}: ${ROLES[answer].name}` : line.open, 'loud'), make('p', holders, 'holder'));

    if (note) parts.push(make('p', note, 'note')); // ميت أو ما له اختيار الليلة
    else parts.push(make('p', line.ask), makePicks(role, line.action));

    if (answer) parts.push(make('p', answer === 'mafia' ? 'أشّر له: إيه، مافيا 👍🏻' : 'أشّر له: لا، مو مافيا 👎🏻', 'note'));
    parts.push(
      makeButton('التالي', () => move(1)),
      makeButton('السابق', () => move(-1), 'quiet plain'),
      makeButton('لوحة الحكم', closeBox, 'quiet plain'),
    );
    openBox(...parts);
  }

  // أسماء الباقين. تضغط الاسم يتسجل، وتضغطه مرة ثانية ينشال
  function makePicks(role, action) {
    const grid = make('div', '', 'picks');
    const { asked } = guide();
    game().players.forEach((p, i) => {
      if (!isAlive(p) || (role === 'sniper' && p.role === 'sniper')) return;
      const chosen = action ? tools.chosen(action) === i : asked === i;
      // الدكتور والحكيم ما يختارون نفس الشخص ليلتين ورا بعض
      const before = { saved: 'lastSaved', silenced: 'lastSilenced' }[action];
      const blocked = !!before && !chosen && game()[before] === i;
      const b = makeButton(p.name, () => {
        if (action) tools.choose(action, i);
        else if (asked === null) { // سؤال واحد كل ليلة: أول ضغطة تقفل الباقين
          tools.remember();     // غلط الحكم؟ زر التراجع في اللوحة يرجّعه
          guide().asked = i;
          tools.save();
        }
        show();
      });
      b.disabled = blocked || (!action && asked !== null && asked !== i);
      b.setAttribute('aria-pressed', chosen);
      grid.append(b);
    });
    return grid;
  }

  show();
};
