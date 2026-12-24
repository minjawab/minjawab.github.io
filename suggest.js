// زر "اقتراحاتكم" ونافذته. ملف واحد تستخدمه الصفحة الرئيسية وكل الألعاب.
{
const $ = (id) => document.getElementById(id);

// نضيف الزر والنافذة للصفحة
document.body.insertAdjacentHTML('beforeend', `
<button id="suggest-open">اقتراحاتكم</button>
<dialog id="suggest">
  <h2>اقتراحاتكم</h2>
  <p>وش ودكم نضيف؟</p>
  <textarea id="suggest-text" maxlength="800" aria-label="اكتب اقتراحك" placeholder="فئة جديدة؟ سؤال؟ فكرة للعبة؟"></textarea>
  <p id="suggest-note" role="status"></p>
  <a id="suggest-link" target="_blank" rel="noopener" hidden>افتح النموذج واقتراحك مكتوب فيه</a>
  <button id="suggest-send">إرسال</button>
  <button id="suggest-close" class="quiet">إغلاق</button>
</dialog>
`);

// نرسل النص لنموذج قوقل من ورا الكواليس. FIELD هو رقم خانة السؤال في النموذج.
// لو حذفت السؤال وسويت غيره، يتغيّر الرقم ولازم تحدّثه هنا.
const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSdPdCjx_1FdzTIf2iFVnNMJKVZh5jchemG34whr8NQIJxBI7w';
const FIELD = 'entry.419723344';

async function sendSuggestion() {
  const text = $('suggest-text').value.trim();
  $('suggest-link').hidden = true;
  if (!text) {
    $('suggest-note').textContent = 'اكتب اقتراحك أول';
    return;
  }
  $('suggest-send').disabled = true; // عشان ما ينرسل مرتين
  $('suggest-note').textContent = 'جاري الإرسال...';
  try {
    // no-cors: قوقل يستقبل الاقتراح، بس ما يخلينا نقرأ رده
    await fetch(FORM + '/formResponse', {
      method: 'POST',
      mode: 'no-cors',
      body: new URLSearchParams({ [FIELD]: text }),
    });
    $('suggest-text').value = '';
    $('suggest-note').textContent = 'انرسل، شكرًا لك!';
  } catch {
    // ما فيه نت، أو المكان اللي فيه اللعبة يمنع الإرسال: نفتح النموذج والنص جاهز
    $('suggest-note').textContent = 'ما قدرنا نرسله من هنا. اضغط الرابط ثم Submit';
    $('suggest-link').href = `${FORM}/viewform?${FIELD}=${encodeURIComponent(text)}`;
    $('suggest-link').hidden = false;
  }
  $('suggest-send').disabled = false;
}

$('suggest-open').onclick = () => {
  $('suggest-note').textContent = '';
  $('suggest-link').hidden = true;
  $('suggest').showModal();
};
$('suggest-close').onclick = () => $('suggest').close();
$('suggest-send').onclick = sendSuggestion;
}
