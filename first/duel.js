// مواجهة "مين أول؟": السؤال يطلع كلمة كلمة، واللي يضغط أول يجاوب.
//
// هذا الملف ما يعرف شي عن الفرق ولا مين طلع. يستلم لاعبين وسؤال، ويرجّع مين فاز وبس.
// أي لعبة سريعة جديدة تكتبها بنفس الشكل (start وstop)، وgame.js يشغّلها بدون ما يتغيّر.
// هذي اسمها Interface: اتفاق ثابت بين جزئين من الكود.
// سفاري الآيفون له حدث خاص للتكبير بإصبعين، نوقفه وقت المواجهة بس
document.addEventListener('gesturestart', (e) => {
  if (e.target.closest?.('#duel')) e.preventDefault();
});

window.firstDuel = (() => {
  const COUNTDOWN = 3;       // 3، 2، 1
  const WORD_MS = 800;       // الوقت بين كل كلمة والثانية
  const ANSWER_SECONDS = 5;  // وقت الجواب بعد الضغط

  let timers = []; // دوال توقف كل عد شغال
  let onKey = null;

  function stopTimers() {
    timers.forEach((stopIt) => stopIt());
    timers = [];
  }
  function stop() {
    stopTimers();
    if (onKey) removeEventListener('keydown', onKey);
    onKey = null;
  }

  // دائرة بالنص، وكلامها مكتوب مرتين بشكل قطري: وحدة لكل جهة.
  // نستخدمها لزر "اظهر الجواب"، وللجواب نفسه (بدون onClick)
  function makeRound(text, onClick) {
    const size = text.length > 14 ? 'long' : text.length > 8 ? 'medium' : 'short';
    const el = onClick ? makeButton('', onClick) : make('div');
    el.className = `round ${size}`;
    el.setAttribute('aria-label', text);
    el.append(make('span', text), make('span', text));
    return el;
  }

  // box = وين نرسم، names = اسم كل لاعب، question = { category, text, answer }
  // first = مين ضغط أول، لو نبي نفتح على الجواب مباشرة (التراجع)
  // onDone(رقم الفايز أو null، مين ضغط أول)، onExit = خروج بدون نتيجة
  function start({ box, names, question, first = null, onDone, onExit }) {
    stop();
    // المراحل بالترتيب: count ثم asking ثم answering ثم timeup ثم reveal.
    // كل مرحلة لها حركات مسموحة بس. هذي اسمها State Machine.
    let phase = 'count';

    // نصين متطابقين، والأول مقلوب عشان اللاعب اللي قدامك
    const halves = names.map((name, i) => {
      const el = make('div', '', `half team-${i}`);
      const words = question.text.split(' ').map((word) => make('span', word, 'word'));
      const text = make('p', '', 'question');
      words.forEach((word) => text.append(word, ' '));
      const note = make('div', '', 'note');
      const buzz = make('button', 'اضغط!', 'buzz');
      buzz.disabled = true;
      // pointerdown = لحظة لمس الشاشة. أسرع من click اللي ينتظر لين ترفع إصبعك
      buzz.onpointerdown = () => press(i);
      buzz.onclick = () => press(i); // لقارئ الشاشة وزر Enter
      // الفئة ورسمتها لكل لاعب من جهته
      const cat = make('div', '', 'cat');
      cat.append(makeIcon(question.category), make('b', question.category));
      const top = make('div', '', 'talk');
      top.append(cat, note, text);
      const who = make('div', name, 'who');
      el.append(top, who, buzz);
      return { el, words, note, who, buzz };
    });
    const bar = make('div', '', 'bar');
    box.replaceChildren(halves[0].el, bar, halves[1].el);

    const both = (action) => halves.forEach(action);
    const exit = () => makeButton('خروج', () => { stop(); onExit(); }, 'exit');
    const setBar = (...parts) => bar.replaceChildren(...parts);

    function ask() {
      phase = 'asking';
      both((half) => { half.buzz.disabled = false; half.note.textContent = ''; });
      setBar(exit());
      let shown = 0;
      const next = () => {
        both((half) => half.words[shown].classList.add('on'));
        shown++;
        if (shown < halves[0].words.length) return;
        clearInterval(id);
        setBar(exit(), makeButton('ما أحد يعرف', reveal)); // طلع السؤال كامل
      };
      const id = setInterval(next, WORD_MS);
      timers.push(() => clearInterval(id));
      next();
    }

    // ضغطوا الاثنين بنفس اللحظة؟ المتصفح ينفذ الضغطات وحدة وحدة،
    // فالأولى تغيّر phase، والثانية توصل وتلقاه تغيّر فتطلع.
    function press(i) {
      if (phase !== 'asking') return;
      phase = 'answering';
      first = i;
      stopTimers(); // السؤال يوقف مكانه
      beep(880);
      both((half, n) => {
        half.buzz.disabled = true;
        half.el.classList.add(n === i ? 'active' : 'waiting');
      });
      setBar(exit());
      halves[1 - i].note.textContent = `${names[i]} ضغط أول`;
      timers.push(countDown(ANSWER_SECONDS, (left) => {
        halves[i].note.textContent = `جاوب بصوت عالي: ${left}`;
      }, () => {
        phase = 'timeup';
        beep(330);
        halves[i].note.textContent = 'خلص الوقت';
        both((half) => half.buzz.remove()); // خلص دور الأزرار، نوسّع للدائرة
        setBar(makeRound('اظهر الجواب', reveal));
      }));
    }

    function reveal() {
      if (phase === 'reveal') return;
      phase = 'reveal';
      stop();
      if (first !== null) halves[first].el.classList.add('active');
      both((half) => {
        half.words.forEach((word) => word.classList.add('on'));
        half.note.textContent = '';
        half.el.classList.remove('waiting');
        half.buzz.remove();
        half.who.remove(); // يكفي "سعد جاوب"
      });
      const answer = makeRound(question.answer);
      answer.classList.add('answer');
      if (first === null) return setBar(exit(), answer, makeButton('سؤال جديد', () => onDone(null, null)));
      both((half) => { half.note.textContent = `${names[first]} جاوب`; });
      setBar(
        makeButton('صح ✔', () => onDone(first, first), 'right'),
        answer,
        makeButton('غلط ✖', () => onDone(1 - first, first), 'wrong'),
      );
    }

    // للتجربة من الكمبيوتر: سهم فوق للي فوق، وسهم تحت للي تحت
    onKey = (e) => {
      if (e.key === 'ArrowUp') press(0);
      if (e.key === 'ArrowDown') press(1);
    };
    addEventListener('keydown', onKey);

    if (first !== null) return reveal();
    setBar(exit());
    timers.push(countDown(COUNTDOWN, (left) => both((half) => { half.note.textContent = `استعد.. ${left}`; }), ask));
  }

  return { start, stop };
})();
