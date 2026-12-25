// نقاط المافيا. ما تنحسب وقت اللعب: اللعبة تسجل الأحداث بس في game.log، وهنا نقراها بالنهاية.

// ---------- الأرقام: عدّلها على كيفك ----------
const POINTS = {
  // المافيا
  kill: 30,              // ذبحوا أحد
  citizenOut: 30,        // طلع مواطن بالتصويت
  bonus: { elder: 20, doctor: 20, sage: 10, joker: 10, sniper: 10 }, // زيادة إذا اللي راح شخصية
  mafiaLost: -50,        // مات واحد منهم، على كل المافيا
  // اللي مو مافيا
  voteMafia: 50,         // صوّت على مافيا وما طلع
  voteMafiaOut: 100,     // صوّت على مافيا وطلع
  voteCitizen: -10,      // صوّت على مواطن وما طلع
  voteCitizenOut: -30,   // صوّت على مواطن وطلع
  // الشخصيات
  elderSeen: 30,         // الشايب كشف مافيا (مرة لكل واحد)
  elderSeenOut: 70,      // وطلع بالتصويت بعد ما كشفه
  doctorSave: 100,
  sniperHit: 150,
  sniperMiss: -50,
  sageMafia: 20,         // سكّت مافيا
  silencerHit: 20,       // مافيا التسكيت سكّت شايب أو دكتور
  jokerOut: 500,
  // الفريق الفايز
  survivor: 30,          // اللي باقي حي منه
};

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
  function addBonus(i, victim) {
    const role = roleOf(victim);
    if (POINTS.bonus[role]) add(i, `بونص ${ROLES[role].name}`, POINTS.bonus[role]);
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
      }
      if (died) alive.delete(target);
      if (!isMafia(target)) alive.delete(sniper);
    },
    kill({ target }) {
      for (const i of mafiaAlive()) {
        add(i, 'ذبح', POINTS.kill);
        addBonus(i, target);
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
          addBonus(i, out);
        }
        if (roleOf(out) === 'joker') add(out, 'طلّعوه وفاز', POINTS.jokerOut);
      }
      alive.delete(out);
    },
  };
  for (const event of log) read[event.type](event);

  for (const i of alive) {
    const won = winner === 'mafia' ? isMafia(i) : winner === 'citizens' && !isMafia(i) && roleOf(i) !== 'joker';
    if (won) add(i, 'فاز وباقي للنهاية', POINTS.survivor);
  }
  return scores;
}
