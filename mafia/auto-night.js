// ليلة بدون حكم: الجوال يدور على الكل، وكل واحد له نفس الوقت، فما ينكشف أحد.
// tools = الأدوات اللي تعطينا ياها game.js. هنا الشاشات بس، والقتل والإسعاف ينحسبون هناك.
window.autoNight = (tools) => {
  const TURN_SECONDS = 20;  // وقت كل لاعب
  const NEXT_AFTER = 10;    // زر التالي ينفتح بعد كم ثانية
  const ANSWER_SECONDS = 4; // أقل وقت يشوف فيه الشايب الجواب، لو كشف بآخر لحظة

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
      ...(game().news ? [newsLine('h2', game().news, 'news')] : []), // وش صار بالتصويت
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
  // targets = مين يقدر يختار، وdone = وش يصير إذا اعتمد اختياره
  function jobOf(i) {
    const { role } = player(i);
    const { turns, night, lastSaved, lastSilenced } = game();
    const others = (check = () => true) => [...game().players.keys()].filter((n) => n !== i && isAlive(player(n)) && check(player(n)));

    if (isMafiaRole(role)) {
      const friends = [...game().players.keys()].filter((n) => n !== i && isMafiaRole(player(n).role) && isAlive(player(n)));
      const votes = friends.filter((n) => n in turns.votes);
      const notes = friends.map((n) => (n in turns.votes ? `🔴 خويك ${player(n).name} اختار ${player(turns.votes[n]).name}` : `خويك بالمافيا: ${player(n).name}${player(n).role === 'silencer' ? ' 🤐' : ''}`));
      // المسكّت: يشوف مين انذبح (🔪) ويقدر يختاره احتياط، لأن الدكتور ممكن يسعفه
      const killersLeft = friends.some((n) => player(n).role === 'mafia');
      if (role === 'silencer' && killersLeft) {
        return {
          text: 'مين تسكّت بكرة؟ 🤐', notes, targets: others((p) => !isMafiaRole(p.role)),
          tags: Object.fromEntries(votes.map((n) => [turns.votes[n], '🔪🩸 مقتول'])),
          blocked: lastSilenced, done: (n) => { game().silenced = n; turns.silence = n; },
        };
      }
      if (tools.isCalmNight()) return { text: 'ليلة هادية، ما فيها قتل', notes };
      return {
        text: role === 'silencer' ? 'ماتوا أخوياك، والسكين صارت معك 🔪 مين تذبح؟' : 'صوّت: مين تقتلون؟', notes,
        tags: turns.silence === undefined ? {} : { [turns.silence]: '🤐 مسكّت' },
        targets: others((p) => !isMafiaRole(p.role)),
        marked: votes.map((n) => turns.votes[n]),
        done: (n) => { turns.votes[i] = n; },
        must: true, // ما اختار؟ الجوال يختار عنه
      };
    }
    if (role === 'doctor') {
      return {
        text: 'مين تسعف؟', notes: [], targets: [i, ...others()],
        blocked: lastSaved, done: (n) => { night.saved = n; },
      };
    }
    if (role === 'elder') return { text: 'مين تشك فيه؟ لك سؤال واحد', notes: [], targets: others(), answer: true, done: () => {} };
    if (role === 'sniper') {
      if (tools.isCalmNight()) return { text: 'ليلة هادية، ما تطلق الليلة', notes: [] };
      if (game().shotUsed) return { text: 'طلقتك راحت، نام وارتاح', notes: [] };
      return { text: 'تطلق على مين؟', about: true, notes: [], canSkip: true, targets: others(), done: (n) => { night.sniped = n; } };
    }
    if (role === 'sage') {
      return {
        text: 'مين تسكّت بكرة؟', notes: [], targets: others(),
        blocked: lastSilenced, done: (n) => { game().silenced = n; },
      };
    }
    if (role === 'avenger') return { text: 'نام وارتاح. ولو طلعوك بالتصويت، تاخذ واحد معك 💥', notes: [] };
    if (role === 'joker') return { text: 'خلهم يشكون إنك مافيا 🃏', notes: [] };
    return { text: 'نام وارتاح، دورك بالنهار 😴', notes: [] };
  }

  // ---------- الدور ----------
  function turn() {
    const job = jobOf(me);
    const { role } = player(me);
    let picked = null;    // يقدر يغيّره لين يضغط التالي أو يخلص الوقت
    let skipped = false;  // القناص ضغط تأجيل
    let revealed = false; // الشايب كشف الشخصية، وهذي ما فيها رجوع
    const startedAt = Date.now();
    let endsAt = Date.now() + TURN_SECONDS * 1000;

    const clock = make('div', '', 'clock big');
    const next = makeButton('التالي', finish, 'next'); // مقفل بالبداية، عشان ما ينكشف اللي يخلص بسرعة
    const body = make('div'); // نعيد رسمه لحاله بدون ما نلمس التايمر

    function reveal() {
      revealed = true;
      tools.log({ type: 'seen', target: picked });
      endsAt = Math.max(endsAt, Date.now() + ANSWER_SECONDS * 1000);
      drawBody();
    }

    function drawBody() {
      const parts = [];
      if (revealed) { // جواب الشايب: مافيا أو مواطن، حتى لو كان شخصية ثانية
        const seen = isMafiaRole(player(picked).role) ? 'mafia' : 'citizen';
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
        const grid = make('div', '', 'picks');
        grid.append(...job.targets.map((n) => {
          const isBlocked = n === job.blocked;
          const b = makeButton(player(n).name + (n === me ? ' (أنت)' : ''), () => {
            picked = n;
            skipped = false;
            drawBody();
          });
          b.disabled = isBlocked || (revealed && n !== picked);
          b.setAttribute('aria-pressed', n === picked);
          if (job.tags && job.tags[n]) b.append(make('small', job.tags[n])); // وش سوى فيه خويك
          if (job.marked?.includes(n)) b.classList.add('marked'); // نقطة حمراء: خويك صوّت عليه
          return b;
        }));
        // تأجيل الطلقة بسطر لحالها. ما ضغط شي؟ تتأجل لحالها
        if (job.canSkip) {
          const skip = makeButton('تأجيل', () => { picked = null; skipped = true; drawBody(); }, 'skip');
          skip.setAttribute('aria-pressed', skipped);
          parts.push(skip);
        }
        if (job.answer && !revealed) {
          const look = makeButton('اكشف شخصيته', reveal, 'skip');
          look.disabled = picked === null;
          parts.push(look);
        }
        parts.push(grid);
      }
      body.replaceChildren(...parts);
      updateNext();
    }

    function updateNext() {
      // المافيا لازم يختار أول، والشايب إذا اختار لازم يكشف. غيرهم يقدر يكمل بدون اختيار
      const notReady = (job.must && picked === null) || (job.answer && picked !== null && !revealed);
      const wait = Math.max(0, Math.ceil(NEXT_AFTER - (Date.now() - startedAt) / 1000));
      next.textContent = wait ? `التالي (${wait})` : 'التالي'; // العد ظاهر على الزر
      next.disabled = notReady || wait > 0;
    }

    function tick() {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      clock.textContent = left; // بدون صوت، عشان النايمين ما ينتبهون
      clock.classList.toggle('low', left <= 5);
      updateNext();
      if (left === 0) finish();
    }

    // التالي، أو خلص الوقت: نعتمد آخر اختيار
    function finish() {
      stop();
      if (job.targets) {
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
    if (!top.length) top = [...players.keys()].filter((n) => isAlive(players[n]) && !isMafiaRole(players[n].role));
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
