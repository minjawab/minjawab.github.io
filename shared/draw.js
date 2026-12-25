// "قرعة بالاسم": عنوان كبير، وتحته مربع الأسماء تدور فيه بسرعة، ثم تبطي وتوقف على واحد.
// تستخدمها أي لعبة:
//   nameDraw({ title: 'البداية عند', names: ['باقا', 'واو'], colors: ['#8fdcff', '#ffc657'], winner: 1, onDone })
// spin: false = نفس الشاشة بس بدون دوران، لما يكون الاسم معروف
//
// مهم: winner ينحدد قبل ما يبدأ الدوران. الحركة تعرض النتيجة بس، وما تأثر عليها.
window.nameDraw = ({ title, note = '', names, colors, winner, spin = true, onDone }) => {
  if (document.querySelector('.draw')) return; // وحدة شغالة، ما نفتح ثانية
  const STEPS = spin ? 33 : 1;  // كم اسم يمر قبل ما يوقف
  const SECONDS = 3.6;

  const make = (tag, className, text = '') => {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  };

  // شريط أسماء طويل فوق بعض، وآخر اسم فيه هو الفايز. نطلّعه لفوق لين يوصل له
  const strip = make('div', 'draw-strip');
  for (let i = 0; i < STEPS; i++) {
    const n = (winner + STEPS - 1 - i) % names.length;
    const item = make('div', 'draw-name', names[n]);
    item.style.background = colors[n];
    strip.append(item);
  }
  const reel = make('div', 'draw-reel');
  reel.append(strip);

  const go = make('button', 'draw-go', 'يلا نبدأ ⚡');
  go.onclick = () => { screen.remove(); onDone(); };

  const screen = make('div', 'draw');
  screen.setAttribute('role', 'dialog');
  screen.setAttribute('aria-label', title);
  screen.append(make('p', 'draw-note', note), make('div', 'draw-title', title), reel, go);
  document.body.append(screen);

  const stop = () => {
    screen.classList.add('landed');
    go.disabled = false;
    go.focus({ preventScroll: true });
  };
  go.disabled = true;
  if (!spin) return stop();

  // نحسب المكان مرة وحدة، والمتصفح يحرّك: سريع بالبداية ويبطي بالنهاية
  strip.getBoundingClientRect();
  strip.style.transition = `transform ${SECONDS}s cubic-bezier(.12,.75,.12,1)`;
  strip.style.transform = `translateY(-${((STEPS - 1) / STEPS) * 100}%)`;
  setTimeout(stop, SECONDS * 1000);
};
