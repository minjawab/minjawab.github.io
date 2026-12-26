// شخصيات المافيا: الاسم والوصف والصورة. تعدّل هنا بدون ما تلمس كود اللعبة.

// شكل الشخصيات. غيّر الكلمة وتتغيّر باللعبة كلها:
//   hidden   = شخصيات بدون وجوه (images/hidden)
//   drawings = الرسمات القديمة بوجوهها (images)
//   emoji    = كروت ملوّنة فيها إيموجي
const PICTURES = 'hidden';

const ROLES = {
  mafia: {
    name: 'مافيا',
    about: 'اقتلوا واحد كل ليلة، ولا تنكشفون بالنهار.',
    night: 'المافيا يفتحون عيونهم ويختارون واحد يقتلونه',
    emoji: '🔪',
    color: '#a3271c',
  },
  citizen: {
    name: 'مواطن',
    about: 'ناقش وركّز، وصوّت على اللي تشك إنه مافيا.',
    emoji: '🏠',
    color: '#56744c',
  },
  elder: {
    name: 'شايب',
    about: 'كل ليلة تسأل عن واحد: مافيا ولا لا؟',
    night: 'الشايب يأشر على واحد، والحكم يجاوبه: مافيا ولا لا',
    emoji: '🔍',
    color: '#94682a',
  },
  doctor: {
    name: 'دكتور',
    about: 'كل ليلة أسعف واحد ممكن ينطعن، وتقدر تسعف نفسك.',
    night: 'الدكتور يختار واحد يسعفه',
    emoji: '🩺',
    color: '#1c847f',
  },
  sniper: {
    name: 'قناص',
    about: 'عندك طلقة وحدة طول اللعبة. تصيب مافيا يطلع، وتصيب مواطن تموت معه!',
    night: 'القناص يطلق على واحد، أو يأجل طلقته',
    emoji: '🎯',
    color: '#5d633d',
  },
  sage: {
    name: 'حكيم',
    about: 'كل ليلة سكّت واحد تحسه مافيا، وما يتكلم طول النهار، بس يقدر يصوّت.',
    night: 'الحكيم يختار واحد يسكّته',
    emoji: '📜',
    color: '#365ca3',
  },
  // الحكيم لما ينقلب مع المافيا
  silencer: {
    name: 'مافيا التسكيت',
    about: 'أنت مع المافيا! هم يذبحون، وأنت تسكّت واحد كل ليلة. ماتوا كلهم؟ السكين لك.',
    emoji: '🔇',
    color: '#74163a',
  },
  joker: {
    name: 'جوكر',
    about: 'خلهم يشكون فيك! إذا طلعوك بالتصويت تفوز لحالك.',
    emoji: '🎪',
    color: '#7f3aa2',
  },
  avenger: {
    name: 'منتقم',
    about: 'إذا طلعوك بالتصويت، تختار واحد يطلع معك!',
    emoji: '💥',
    color: '#c25a14',
  },
};

// رابط صورة الشخصية. اسم الملف هو اسم الشخصية نفسه
function pictureOf(role) {
  if (PICTURES === 'hidden') return `images/hidden/${role}.svg`;
  if (PICTURES === 'drawings' && role !== 'avenger') return `images/${role}.svg`; // المنتقم ما له رسمة قديمة
  const { emoji, color } = ROLES[role]; // نصنع الكرت هنا: SVG مكتوب داخل الرابط
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 380" width="300" height="380">
    <radialGradient id="g" cy=".45" r=".75"><stop stop-color="${color}"/><stop offset="1" stop-color="#0f0d0b"/></radialGradient>
    <rect width="300" height="380" fill="url(#g)"/>
    <text x="150" y="226" font-size="140" text-anchor="middle">${emoji}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// مين يعتبر من فريق المافيا؟ نسأل من هنا بدال ما نكتب الأسماء بكل مكان
const isMafiaRole = (role) => role === 'mafia' || role === 'silencer';

// موجودين دايم في كل لعبة
const FIXED = ['elder', 'doctor'];
// الشخصيات اللي الحكم يفعّلها أو يقفلها (كل وحدة لاعب واحد)
const OPTIONAL = ['sniper', 'sage', 'joker', 'avenger'];

// ترتيب المناداة بالليل
const NIGHT_ORDER = ['mafia', 'doctor', 'elder', 'sniper', 'sage'];
