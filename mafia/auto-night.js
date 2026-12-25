// ليلة بدون حكم: الجوال يدور على الكل، وكل واحد له نفس الوقت، فما ينكشف أحد.
// tools = الأدوات اللي تعطينا ياها game.js. هنا الشاشات بس، والقتل والإسعاف ينحسبون هناك.
window.autoNight = (tools) => {
  const TURN_SECONDS = 20;  // وقت كل لاعب
  const NEXT_AFTER = 10;    // زر التالي ينفتح بعد كم ثانية
  const ANSWER_SECONDS = 4; // أقل وقت يشوف فيه الشايب الجواب، لو سأل بآخر لحظة

  const { game, make, makeButton, makeImage, isAlive, save, randomBelow } = tools;
  const box = document.getElementById('night');
  const player = (i) => game().players[i];

  let step = null;    // sleep (ناموا) ثم who (أنت مين؟) ثم sure ثم turn (دورك) ثم wake (الصباح)
  let me = null;      // رقم اللي ماسك الجوال
  let ticking = null;

  // مين باقي ما جاه الدور؟ الميت نتخطاه
  const waiting = () => [...game().players.keys()].filter((i) => isAlive(player(i)) && !game().turns.done.includes(i));

  function show(next) {
    step = next;
    ({ sleep, who, sure, turn, wake })[step]();
    scrollTo(0, 0);
  }

  function sleep() {
    box.replaceChildren(
      ...(game().news ? [make('h2', game().news, 'news')] : []), // وش صار بالتصويت
      make('div', '🌙', 'moon'),
      make('h1', 'وقت النوم'),
      make('p', 'الكل يغمض عيونه'),
      makeButton('نمنا، ابدأ', () => { tools.forget(); show('who'); }),
      ...(tools.canUndo() ? [makeButton('تراجع', tools.undo, 'quiet')] : []),
    );
  }

  function who() {
    const names = make('div', '', 'waiting');
    names.append(...waiting().map((i) => makeButton(player(i).name, () => { me = i; show('sure'); })));
    const first = !game().turns.done.length;
    box.replaceChildren(
      make('h1', 'أنت مين؟'),
      ...(first ? [make('p', 'اللي ماسك الجوال يبدأ')] : []),
      names,
    );
  }

  function sure() {
    box.replaceChildren(
      make('h1', `متأكد إنك ${player(me).name}؟`),
      make('p', `عندك ${TURN_SECONDS} ثانية، وما تقدر ترجع بعدها`),
      makeButton(`إيه، أنا ${player(me).name}`, () => {
        game().turns.done.push(me); // من الحين اسمه مقفول لين الصباح
        save();
        show('turn');
      }),
      makeButton('لا، رجوع للأسماء', () => show('who'), 'quiet'),
    );
  }

  // ---------- وش يسوي كل دور ----------
  // targets = مين يقدر يختار، وdone = وش يصير إذا اختار، وfast = أول ضغطة تقفل بدون زر ثبّت
  function jobOf(i) {
    const { role } = player(i);
    const { turns, night, lastSaved, lastSilenced } = game();
    const others = (check = () => true) => [...game().players.keys()].filter((n) => n !== i && isAlive(player(n)) && check(player(n)));

    if (role === 'mafia') {
      const friends = [...game().players.keys()].filter((n) => n !== i && player(n).role === 'mafia' && isAlive(player(n)));
      const votes = friends.filter((n) => n in turns.votes);
      const notes = friends.map((n) => (n in turns.votes ? `🔴 خويك ${player(n).name} اختار ${player(turns.votes[n]).name}` : `خويك بالمافيا: ${player(n).name}`));
      if (tools.isCalmNight()) return { text: 'ليلة هادية، ما فيها قتل', notes };
      return {
        text: 'صوّت: مين تقتلون؟', notes,
        targets: others((p) => p.role !== 'mafia'),
        marked: votes.map((n) => turns.votes[n]),
        done: (n) => { turns.votes[i] = n; },
        must: true, // ما اختار؟ الجوال يختار عنه
      };
    }
    if (role === 'doctor') {
      return {
        text: 'مين تسعف؟', notes: [], targets: [i, ...others()],
        fast: true, blocked: lastSaved, done: (n) => { night.saved = n; },
      };
    }
    if (role === 'elder') return { text: 'مين تشك فيه؟ لك سؤال واحد', notes: [], targets: others(), fast: true, answer: true, done: () => {} };
    if (role === 'sniper') {
      if (tools.isCalmNight()) return { text: 'ليلة هادية، ما تطلق الليلة', notes: [] };
      if (game().shotUsed) return { text: 'طلقتك راحت، نام وارتاح', notes: [] };
      return { text: 'تطلق على مين؟', about: true, notes: [], canSkip: true, fast: true, targets: others(), done: (n) => { night.sniped = n; } };
    }
    if (role === 'sage') {
      return {
        text: 'مين تسكّت بكرة؟', notes: [], targets: others(),
        fast: true, blocked: lastSilenced, done: (n) => { game().silenced = n; },
      };
    }
    if (role === 'joker') return { text: 'خلهم يشكون إنك مافيا 🃏', notes: [] };
    return { text: 'نام وارتاح، دورك بالنهار 😴', notes: [] };
  }

  // ---------- الدور ----------
  function turn() {
    const job = jobOf(me);
    const { role } = player(me);
    let picked = null;
    let locked = false;
    let skipped = false; // القناص ضغط تأجيل
    const startedAt = Date.now();
    let endsAt = Date.now() + TURN_SECONDS * 1000;

    const clock = make('div', '', 'clock big');
    const next = makeButton('التالي', finish, 'next'); // مقفل بالبداية، عشان ما ينكشف اللي يخلص بسرعة
    const body = make('div'); // نعيد رسمه لحاله بدون ما نلمس التايمر

    function lock() {
      locked = true;
      job.done(picked);
      save();
      if (job.answer) endsAt = Math.max(endsAt, Date.now() + ANSWER_SECONDS * 1000);
      drawBody();
    }

    function drawBody() {
      const parts = [];
      if (job.answer && locked) { // جواب الشايب: مافيا أو مواطن، حتى لو كان شخصية ثانية
        const seen = player(picked).role === 'mafia' ? 'mafia' : 'citizen';
        const face = makeImage(seen);
        face.className = 'face';
        parts.push(face, make('h1', `${player(picked).name}: ${ROLES[seen].name}`));
      } else {
        parts.push(makeImage(role), make('h2', `أنت ${ROLES[role].name}`), make('p', job.text));
        // أول ليلة هي أول مرة يشوف كرته، فنشرح له دوره
        if (job.about || (game().round === 1 && !tools.isCalmNight() && role !== 'mafia')) parts.push(make('p', ROLES[role].about, 'about'));
        parts.push(...job.notes.map((note) => make('p', note, 'note')));
      }
      if (job.targets) {
        const confirm = makeButton(locked ? 'تم ✔' : picked === null ? 'اختار اسم' : `ثبّت: ${player(picked).name}`, lock);
        confirm.disabled = locked || picked === null;
        const grid = make('div', '', 'picks');
        grid.append(...job.targets.map((n) => {
          const isBlocked = n === job.blocked;
          const b = makeButton(player(n).name + (n === me ? ' (أنت)' : ''), () => {
            picked = n;
            if (job.fast) lock();
            else drawBody();
          });
          b.disabled = isBlocked || (locked && n !== picked);
          b.setAttribute('aria-pressed', n === picked);
          if (job.marked?.includes(n)) b.classList.add('marked'); // نقطة حمراء: خويك صوّت عليه
          return b;
        }));
        if (!job.fast) parts.push(confirm);
        // تأجيل الطلقة بسطر لحالها، وتنفع حتى بعد ما يختار اسم. ما ضغط شي؟ تتأجل لحالها
        if (job.canSkip) {
          const skip = makeButton(skipped ? 'تأجلت ✔' : 'تأجيل', () => {
            picked = null;
            locked = skipped = true; // خلاص قفل، ما يرجع يختار
            job.done(null);
            save();
            drawBody();
          }, 'skip');
          skip.disabled = skipped;
          parts.push(skip);
        }
        parts.push(grid);
      }
      body.replaceChildren(...parts);
    }

    function tick() {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      clock.textContent = left; // بدون صوت، عشان النايمين ما ينتبهون
      clock.classList.toggle('low', left <= 5);
      // المافيا لازم يختار أول، غيره يقدر يكمل بدون اختيار
      next.disabled = Date.now() - startedAt < NEXT_AFTER * 1000 || (job.must && picked === null);
      if (left === 0) finish();
    }

    function finish() {
      stop();
      if (!locked && job.targets && !job.answer) {
        if (picked === null && job.must) picked = job.targets[randomBelow(job.targets.length)];
        if (picked !== null) job.done(picked);
      }
      save();
      show(waiting().length ? 'who' : 'wake');
    }

    drawBody();
    box.replaceChildren(clock, body, next);
    tick();
    ticking = setInterval(tick, 200);
  }
  function stop() {
    clearInterval(ticking);
    ticking = null;
  }

  // ---------- الصباح ----------
  function wake() {
    box.replaceChildren(
      make('div', '☀️', 'moon'),
      make('h1', 'وقت الصباح'),
      make('p', 'خلصوا كلهم! قل بصوت عالي: اصحوا'),
      makeButton('كلنا صحينا', () => { countVotes(); step = null; tools.morning(); }),
    );
  }

  // الأكثر أصوات ينقتل، والتعادل عشوائي بينهم
  function countVotes() {
    if (tools.isCalmNight()) return;
    const { turns, night, players } = game();
    const votes = Object.values(turns.votes);
    const count = (n) => votes.filter((v) => v === n).length;
    const most = Math.max(0, ...votes.map(count));
    let top = [...new Set(votes)].filter((n) => count(n) === most);
    // الصفحة تحدّثت بنص دور المافيا وضاع الصوت؟ نختار عشوائي
    if (!top.length) top = [...players.keys()].filter((n) => isAlive(players[n]) && players[n].role !== 'mafia');
    night.killed = top[randomBelow(top.length)];
  }

  return {
    // game.js يناديها كل ما رسم الشاشة. لو فيه دور شغال ما نلمسه
    draw() {
      if (step === 'turn' && ticking) return;
      if (!step) step = !game().turns.done.length ? 'sleep' : waiting().length ? 'who' : 'wake';
      show(step);
    },
    stop() { stop(); step = null; },
  };
};
