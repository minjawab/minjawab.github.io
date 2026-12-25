// شخصيات المافيا: الاسم والوصف والصورة. تعدّل هنا بدون ما تلمس كود اللعبة.
// تغيّر صورة؟ حط صورتك في مجلد images واكتب اسمها هنا.

const ROLES = {
  mafia: {
    name: 'مافيا',
    about: 'اقتلوا واحد كل ليلة، ولا تنكشفون بالنهار.',
    night: 'المافيا يفتحون عيونهم ويختارون واحد يقتلونه',
    image: 'images/mafia.svg',
  },
  citizen: {
    name: 'مواطن',
    about: 'ناقش وركّز، وصوّت على اللي تشك إنه مافيا.',
    image: 'images/citizen.svg',
  },
  elder: {
    name: 'شايب',
    about: 'كل ليلة تسأل عن واحد: مافيا ولا لا؟',
    night: 'الشايب يأشر على واحد، والحكم يجاوبه: مافيا ولا لا',
    image: 'images/elder.svg',
  },
  doctor: {
    name: 'دكتور',
    about: 'كل ليلة أسعف واحد ممكن ينطعن، وتقدر تسعف نفسك.',
    night: 'الدكتور يختار واحد يسعفه',
    image: 'images/doctor.svg',
  },
  sniper: {
    name: 'قناص',
    about: 'عندك طلقة وحدة طول اللعبة. تصيب مافيا يطلع، وتصيب مواطن تموت معه!',
    night: 'القناص يطلق على واحد، أو يأجل طلقته',
    image: 'images/sniper.svg',
  },
  sage: {
    name: 'حكيم',
    about: 'كل ليلة سكّت واحد تحسه مافيا، وما يتكلم طول النهار، بس يقدر يصوّت.',
    night: 'الحكيم يختار واحد يسكّته',
    image: 'images/sage.svg',
  },
  // الحكيم لما ينقلب مع المافيا
  silencer: {
    name: 'مافيا التسكيت',
    about: 'أنت مع المافيا! هم يذبحون، وأنت تسكّت واحد كل ليلة. ماتوا كلهم؟ السكين لك.',
    image: 'images/silencer.svg',
  },
  joker: {
    name: 'جوكر',
    about: 'خلهم يشكون فيك! إذا طلعوك بالتصويت تفوز لحالك.',
    image: 'images/joker.svg',
  },
};

// مين يعتبر من فريق المافيا؟ نسأل من هنا بدال ما نكتب الأسماء بكل مكان
const isMafiaRole = (role) => role === 'mafia' || role === 'silencer';

// موجودين دايم في كل لعبة
const FIXED = ['elder', 'doctor'];
// الشخصيات اللي الحكم يفعّلها أو يقفلها (كل وحدة لاعب واحد)
const OPTIONAL = ['sniper', 'sage', 'joker'];

// ترتيب المناداة بالليل
const NIGHT_ORDER = ['mafia', 'doctor', 'elder', 'sniper', 'sage'];
