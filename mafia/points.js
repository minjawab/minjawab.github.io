// نقاط المافيا. ما تنحسب وقت اللعب: اللعبة تسجل الأحداث بس في game.log، وهنا نقراها بالنهاية.

// ---------- الأرقام: عدّلها على كيفك ----------
const POINTS = {
  // المافيا
  kill: 3,              // ذبحوا أحد
  citizenOut: 3,        // طلع مواطن بالتصويت
  bonus: { elder: 2, doctor: 2, sage: 1, joker: 1, sniper: 1, avenger: 1 }, // زيادة إذا اللي راح شخصية
  mafiaLost: -3,        // مات واحد منهم، على كل المافيا
  // اللي مو مافيا
  voteMafia: 5,         // صوّت على مافيا وما طلع
  voteMafiaOut: 10,     // صوّت على مافيا وطلع
  voteCitizen: -1,      // صوّت على مواطن وما طلع
  voteCitizenOut: -3,   // صوّت على مواطن وطلع
  // الشخصيات
  elderSeen: 3,         // الشايب كشف مافيا (مرة لكل واحد)
  elderSeenOut: 2,      // وطلع بالتصويت بعد ما كشفه
  doctorSave: 10,
  doctorSavedMafia: -5, // أسعف مافيا من طلقة القناص
  sniperHit: 15,
  sniperHitSaved: 5,    // أصاب مافيا، بس الدكتور أسعفه
  sniperMiss: -5,
  avengerHit: 10,       // المنتقم أخذ معه مافيا
  avengerMiss: -3,      // أخذ معه مواطن
  sageMafia: 2,         // سكّت مافيا
  silencerHit: 2,       // مافيا التسكيت سكّت شايب أو دكتور
  jokerOut: 50,
  // الفريق الفايز
  survivor: 3,           // المواطنين فازوا وهو باقي حي
  mafiaSurvivor: 10,     // المافيا فازوا وهو باقي حي
};

// ترتيب السطور في التفاصيل: كل شي وتحته البونص حقه. والناقص دايم آخر شي
const ORDER = ['ذبح', 'بونص ذبح', 'طلع مواطن', 'بونص تصويت', 'سكّت', 'قنص', 'حمى', 'كشف', 'طلع اللي كشفه', 'طلّع مافيا', 'أخذ مافيا', 'صوّت على مافيا', 'طلّعوه', 'فاز'];
function sortLines(lines) {
  const place = (line) => (line.points < 0 ? ORDER.length : ORDER.findIndex((start) => line.text.startsWith(start)));
  return lines.sort((a, b) => place(a) - place(b));
}

// players = اللاعبين بأدوارهم، log = الأحداث بالترتيب، winner = مين فاز.
// يرجّع لكل لاعب: { total, lines: [{ text, times, points }] }
// دالة نقية (Pure Function): نفس المدخلات تعطي نفس الناتج دايم، وما تغيّر شي برا. فاختبارها سهل.
function scoreGame(players, log, winner) {
  const scores = players.map(() => ({ total: 0, lines: [] }));
  const alive = new Set(players.keys()); // نعيد اللعبة من بدايتها، فنعرف مين كان حي وقت كل حدث
  const seen = new Set();                // المافيا اللي كشفهم الشايب لين هاللحظة
  const roleOf = (i) => players[i].role;
  const isMafia = (i) => isMafiaRole(roleOf(i));
  const holder = (role) => players.findIndex((p) => p.role === role);
  const mafiaAlive = () => [...alive].filter(isMafia);

  function add(i, text, points) {
    if (i < 0) return;
    const line = scores[i].lines.find((l) => l.text === text);
    if (line) { line.times++; line.points += points; }
    else scores[i].lines.push({ text, times: 1, points });
    scores[i].total += points;
  }
  function addBonus(i, victim, how) {
    const role = roleOf(victim);
    if (POINTS.bonus[role]) add(i, `بونص ${how} ${ROLES[role].name}`, POINTS.bonus[role]);
  }
  // مات واحد من المافيا: كلهم ينقصون، وهو معهم
  function mafiaLost(dead, how) {
    for (const i of mafiaAlive()) add(i, i === dead ? how : `خويه ${how}`, POINTS.mafiaLost);
  }

  const read = {
    seen({ target }) {
      if (!isMafia(target) || seen.has(target)) return;
      seen.add(target);
      add(holder('elder'), 'كشف مافيا', POINTS.elderSeen);
    },
    // died = الهدف مات. الدكتور ممكن يكون أسعفه
    shot({ target, died }) {
      const sniper = holder('sniper');
      if (!isMafia(target)) add(sniper, 'ضيّع الهدف', POINTS.sniperMiss);
      else if (died) {
        add(sniper, 'قنص مافيا', POINTS.sniperHit);
        mafiaLost(target, 'مات بالقنص');
      } else {
        add(sniper, 'قنص مافيا وأسعفه الدكتور', POINTS.sniperHitSaved);
        add(holder('doctor'), 'أسعف مافيا من القنص', POINTS.doctorSavedMafia);
      }
      if (died) alive.delete(target);
      if (!isMafia(target)) alive.delete(sniper);
    },
    kill({ target }) {
      for (const i of mafiaAlive()) {
        add(i, 'ذبح', POINTS.kill);
        addBonus(i, target, 'ذبح');
      }
      alive.delete(target);
    },
    save() { add(holder('doctor'), 'حمى واحد من الذبح', POINTS.doctorSave); },
    silence({ target }) {
      if (isMafia(target)) add(holder('sage'), 'سكّت مافيا', POINTS.sageMafia);
      else if (['elder', 'doctor'].includes(roleOf(target))) {
        add(holder('silencer'), `سكّت ${ROLES[roleOf(target)].name}`, POINTS.silencerHit);
      }
    },
    // votes = [[مين صوّت، على مين], ...]، out = مين طلع (null = ولا أحد)
    vote({ votes, out }) {
      for (const [voter, target] of votes) {
        if (target === null || isMafia(voter)) continue; // المافيا لهم نقاطهم الخاصة
        if (isMafia(target)) {
          if (target === out) add(voter, 'طلّع مافيا بالتصويت', POINTS.voteMafiaOut);
          else add(voter, 'صوّت على مافيا', POINTS.voteMafia);
        } else if (target === out) add(voter, 'طلّع مواطن بالتصويت', POINTS.voteCitizenOut);
        else add(voter, 'صوّت على مواطن', POINTS.voteCitizen);
      }
      if (out === null) return;
      if (isMafia(out)) {
        if (seen.has(out)) add(holder('elder'), 'طلع اللي كشفه', POINTS.elderSeenOut);
        mafiaLost(out, 'طلع بالتصويت');
      } else {
        for (const i of mafiaAlive()) {
          add(i, 'طلع مواطن بالتصويت', POINTS.citizenOut);
          addBonus(i, out, 'تصويت');
        }
        if (roleOf(out) === 'joker') add(out, 'طلّعوه وفاز', POINTS.jokerOut);
      }
      alive.delete(out);
    },
    // المنتقم طلع بالتصويت وأخذ واحد معه
    revenge({ target }) {
      const avenger = holder('avenger');
      if (isMafia(target)) {
        add(avenger, 'أخذ مافيا معه', POINTS.avengerHit);
        mafiaLost(target, 'أخذه المنتقم');
      } else if (roleOf(target) !== 'joker') add(avenger, 'أخذ مواطن معه', POINTS.avengerMiss);
      alive.delete(target);
    },
  };
  for (const event of log) read[event.type](event);

  for (const i of alive) {
    const won = winner === 'mafia' ? isMafia(i) : winner === 'citizens' && !isMafia(i) && roleOf(i) !== 'joker';
    if (won) add(i, 'فاز وباقي للنهاية', winner === 'mafia' ? POINTS.mafiaSurvivor : POINTS.survivor);
  }
  for (const score of scores) sortLines(score.lines);
  return scores;
}
