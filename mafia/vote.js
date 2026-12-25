// التصويت بدون حكم: كل لاعب يصوّت قدام الكل، وأكثر واحد عليه أصوات يبرر.
// tools = الأدوات اللي تعطينا ياها game.js
window.voting = (tools) => {
  const { game, make, makeButton, isAlive, save, draw } = tools;
  const box = document.getElementById('vote');
  const name = (i) => game().players[i].name;

  // votes = اختيار كل واحد بالترتيب (null = ولا أحد)، وamong = المتعادلين إذا نعيد بينهم
  const voters = () => [...game().players.keys()].filter((i) => isAlive(game().players[i]));
  const count = (i) => game().voting.votes.filter((v) => v === i).length;

  function vote(target) {
    game().voting.votes.push(target);
    draw();
    scrollTo(0, 0);
  }
  function back() {
    game().voting.votes.pop();
    draw();
  }

  function ask(voter) {
    const { votes, among } = game().voting;
    const grid = make('div', '', 'waiting');
    const nobody = makeButton('ولا أحد', () => vote(null), 'nobody');
    if (count(null)) nobody.append(make('span', count(null), 'votes'));
    for (const i of among ?? voters()) {
      if (i === voter) continue;
      const b = makeButton(name(i), () => vote(i));
      if (count(i)) b.append(make('span', count(i), 'votes')); // الأصوات قدام الكل
      grid.append(b);
    }
    box.replaceChildren(
      make('h1', name(voter)),
      make('p', 'تصوّت على مين؟', 'ask'),
      grid,
      nobody,
    );
    if (votes.length) box.append(makeButton('رجوع للي قبله', back, 'quiet'));
  }

  function finish() {
    const { among } = game().voting;
    const most = Math.max(...voters().map(count));
    const top = most ? voters().filter((i) => count(i) === most) : [];
    const nobodyWins = count(null) > most;
    if (top.length === 1 && !nobodyWins) return tools.defend(top[0], most, back);

    // "ولا أحد" أكثر من أي شخص، أو تعادلوا مرتين؟ ما يطلع أحد، والليل يبدأ
    if (nobodyWins || top.length > 1 && among) {
      const all = [...game().voting.votes];
      game().voting.votes.pop(); // عشان زر التراجع يرجّعهم لآخر واحد صوّت
      return tools.stay('ما طلع أحد', all);
    }
    box.replaceChildren(
      make('h1', 'تعادل!'),
      make('p', top.map(name).join(' و'), 'ask'),
      makeButton('نعيد التصويت بينهم', () => { game().voting = { votes: [], among: top }; draw(); }),
      makeButton('رجوع للي قبله', back, 'quiet'),
    );
  }

  return () => {
    const voter = voters()[game().voting.votes.length];
    save();
    if (voter === undefined) finish(); else ask(voter);
  };
};
