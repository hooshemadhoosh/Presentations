// bios.js — the «صاحب‌نظر» biography cards for the deck.
// Each definition slide has a small chip (closed by default); tapping it
// opens a modal card with the thinker's portrait, life and key source.
// The text is taken from Note 2's صاحب‌نظر blocks (assets/articles/note-2.mdx).
// Two cards have no portrait, faithfully to the note: the presential
// figures have no contemporary documented portrait, and no reliable
// documented photo of Wang was available.
(function () {
  'use strict';
  var BIOS = {
    nagel: {
      name: 'توماس نیگل', en: 'Thomas Nagel', dates: 'زادهٔ ۱۹۳۷ — زنده',
      photo: 'https://iutbox.iut.ac.ir/public.php/dav/files/Xce3FcBbS9AoP3j/nagel.jpg', mono: 'ن',
      url: 'https://doi.org/10.2307/2183914',
      bio: 'در خانواده‌ای یهودی و آلمانی‌زبان در بلگراد به دنیا آمد و در آستانهٔ جنگ جهانی دوم با خانواده‌اش به آمریکا مهاجرت کرد. در کرنل فلسفه خواند، در آکسفورد ادامه داد و دکترایش را در هاروارد، زیر نظر جان رالز، گرفت؛ از ۱۹۸۰ در دانشگاه نیویورک استاد فلسفه و حقوق است. محور همهٔ کارش کشمکش میان «دیدگاه اول‌شخص» و «دیدگاه عینیِ علم» است؛ واقع‌گرای اخلاقی است و با تقلیل‌گرایی در همهٔ حوزه‌ها مخالف است.',
      source: '«What Is It Like to Be a Bat?» — ۱۹۷۴، The Philosophical Review، جلد ۸۳، شمارهٔ ۴.'
    },
    block: {
      name: 'نِد بلاک', en: 'Ned Block', dates: 'زادهٔ ۱۹۴۲ — زنده',
      photo: 'https://iutbox.iut.ac.ir/public.php/dav/files/Xce3FcBbS9AoP3j/block.jpg', mono: 'ب',
      url: 'https://doi.org/10.1017/S0140525X00038188',
      bio: 'دورهٔ کارشناسی را در MIT گذراند و دکترایش را در هاروارد، زیر نظر هیلاری پاتنم، گرفت. از ۱۹۷۱ تا ۱۹۹۶ در MIT درس داد و مدتی رئیس بخش فلسفهٔ آن‌جا بود؛ از ۱۹۹۶ در دانشگاه نیویورک است و کرسی «سیلور» فلسفه، روان‌شناسی و علوم اعصاب را دارد. از سازندگان و هم‌زمان از تیزترین منتقدان کارکردگرایی است؛ ذهن او ذهنی تفکیک‌کننده است: کارش از هم باز کردن مفاهیمی است که میدان، قاطی به کار می‌برد.',
      source: '«On a Confusion about a Function of Consciousness» — ۱۹۹۵، Behavioral and Brain Sciences، جلد ۱۸، شمارهٔ ۲.'
    },
    chalmers: {
      name: 'دیوید چالمرز', en: 'David Chalmers', dates: 'زادهٔ ۱۹۶۶ — زنده',
      photo: 'https://iutbox.iut.ac.ir/public.php/dav/files/Xce3FcBbS9AoP3j/chalmers.jpg', mono: 'چ',
      url: 'https://consc.net/papers/facing.pdf',
      bio: 'در سیدنی به دنیا آمد و در آدلاید بزرگ شد. نخست ریاضیات خواند، سپس با بورسیهٔ رودز به آکسفورد رفت و در ۱۹۹۳ دکترای فلسفه گرفت؛ فقط ۲۹ سال داشت که اصطلاح «مسئلهٔ سخت» را در کنفرانس توسان جا انداخت. بعدها مدیر مرکز آگاهی دانشگاه ملی استرالیا شد و اکنون استاد دانشگاه نیویورک و هم‌مدیر مرکز ذهن، مغز و آگاهی همان دانشگاه است. «دوگانه‌انگار طبیعت‌گرا»ست: تجربه را واقعیتی بنیادین می‌داند، مانند جرم و بار در فیزیک.',
      source: '«Facing Up to the Problem of Consciousness» — ۱۹۹۵، Journal of Consciousness Studies، جلد ۲، شمارهٔ ۳ (بسط کامل: کتاب The Conscious Mind، ۱۹۹۶).'
    },
    tononi: {
      name: 'جولیو تونونی', en: 'Giulio Tononi', dates: 'زادهٔ ۱۹۶۰ — زنده',
      photo: 'https://iutbox.iut.ac.ir/public.php/dav/files/Xce3FcBbS9AoP3j/tononi.jpg', mono: 'ت',
      url: 'https://doi.org/10.1186/1471-2202-5-42',
      bio: 'در ترنتوی ایتالیا به دنیا آمد، پزشکی و روان‌پزشکی را در پیزا گذراند و در مؤسسهٔ علوم اعصاب سن‌دیگو با جرالد ادلمن، برندهٔ نوبل، روی پیچیدگی عصبی کار کرد. اکنون استاد دانشگاه ویسکانسین–مدیسن است و مرکز خواب و آگاهی آن‌جا را هدایت می‌کند. پیش از IIT از چهره‌های اصلی علم خواب بود؛ خودِ IIT نیز از مشاهدهٔ خواب عمیق و بیهوشی زاده شد: جایی که مغز هست، اما تجربه نیست.',
      source: '«An Information Integration Theory of Consciousness» — ۲۰۰۴، BMC Neuroscience، جلد ۵، مقالهٔ ۴۲ (IIT 3.0 در ۲۰۱۴؛ IIT 4.0 در ۲۰۲۳).'
    },
    baars: {
      name: 'برنارد بارس', en: 'Bernard Baars', dates: 'زادهٔ ۱۹۴۶ — زنده',
      photo: 'https://iutbox.iut.ac.ir/public.php/dav/files/Xce3FcBbS9AoP3j/baars.jpg', mono: 'ب',
      url: 'https://en.wikipedia.org/wiki/Bernard_Baars',
      bio: 'در آمستردام به دنیا آمد و در یازده‌سالگی با خانواده‌اش به کالیفرنیا مهاجرت کرد. در UCLA روان‌شناسی خواند و دکترای روان‌شناسی شناختی گرفت. فقط صاحب‌نظر نبود؛ از بنیان‌گذاران «انجمن مطالعهٔ علمی آگاهی» و نخستین رئیس آن و از بنیان‌گذاران مجلهٔ Consciousness and Cognition است — در دهه‌هایی که سخن گفتن از آگاهی در روان‌شناسی تقریباً تابو بود، برای برگرداندن آن به علم، نهاد و مجله ساخت.',
      source: 'کتاب A Cognitive Theory of Consciousness — انتشارات دانشگاه کمبریج، ۱۹۸۸ (صورت خواندنی‌تر استعارهٔ تئاتر: In the Theater of Consciousness، ۱۹۹۷).'
    },
    dehaene: {
      name: 'استانیسلاس دهین', en: 'Stanislas Dehaene', dates: 'زادهٔ ۱۹۶۵ — زنده',
      photo: 'https://iutbox.iut.ac.ir/public.php/dav/files/Xce3FcBbS9AoP3j/dehaene.jpg', mono: 'د',
      url: 'https://en.wikipedia.org/wiki/Stanislas_Dehaene',
      bio: 'در روبهٔ فرانسه به دنیا آمد و در مدرسهٔ عالی نرمال پاریس ریاضیات خواند؛ دکترای علوم شناختی را در ۱۹۸۹ گرفت. از ۲۰۰۵ کرسی روان‌شناسی شناختی تجربی در کولژ دو فرانس را دارد و واحد تصویربرداری عصبی شناختی در مرکز NeuroSpin را هدایت می‌کند؛ جایزهٔ Brain Prize را در ۲۰۱۴ گرفت. بر خلاف فیلسوفان این یادداشت، آزمایش‌گر است: ادعایش را به نشانه‌های قابل اندازه‌گیری گره می‌زند و با EEG و fMRI می‌آزماید.',
      source: '«A Neuronal Model of a Global Workspace in Effortful Cognitive Tasks» — ۱۹۹۸، PNAS، جلد ۹۵، شمارهٔ ۲۴؛ و «Towards a Cognitive Neuroscience of Consciousness» — ۲۰۰۱، Cognition، جلد ۷۹.'
    },
    presential: {
      name: 'سه چهرهٔ سنت حضوری', en: 'Avicenna · Suhrawardi · Mulla Sadra', dates: 'سده‌های ۱۰ تا ۱۷ میلادی',
      photo: null, mono: '۳',
      figures: [
        { name: 'ابن‌سینا', en: 'Avicenna', dates: '۹۸۰–۱۰۳۷', url: 'https://en.wikipedia.org/wiki/Avicenna', line: 'پزشک و فیلسوف؛ در کتاب الشفاء با آزمایش «انسان معلق در فضا» نشان داد نفس بی‌هیچ دادهٔ حسی، از وجود خودش آگاه است.' },
        { name: 'سهروردی', en: 'Suhrawardi', dates: '۱۱۵۴–۱۱۹۱', url: 'https://en.wikipedia.org/wiki/Suhrawardi', line: 'بنیان‌گذار «حکمت اشراق»؛ علم حقیقی را نه ساختن صورت در ذهن، بلکه حضور و اشراق معلوم نزد عالم دانست.' },
        { name: 'ملاصدرا', en: 'Mulla Sadra', dates: '۱۵۷۱–۱۶۴۰', url: 'https://en.wikipedia.org/wiki/Mulla_Sadra', line: 'نویسندهٔ الأسفار الأربعة؛ با «تشکیک وجود» و «حرکت جوهری» حضور را درجه‌پذیر کرد.' }
      ],
      note: 'برای این سه تن هیچ تصویر هم‌عصر و مستندی وجود ندارد و نگاره‌های رایج، ساختهٔ سده‌های بعدند، نه سند چهرهٔ آنان — به همین دلیل این کارت بی‌پرتره آمده است.',
      source: 'الشفاء (کتاب النفس)؛ حکمة الإشراق؛ الأسفار الأربعة. صورت‌بندی مشهور اصل: «العِلمُ عِبارةٌ عَن حُضورِ المَعلومِ لَدَى العالِم».'
    },
    wang: {
      name: 'شیاو-جینگ وانگ', en: 'Xiao-Jing Wang', dates: 'زنده',
      photo: null, mono: 'و',
      url: 'https://doi.org/10.1201/9781003459361',
      bio: 'در چین به دنیا آمد و بزرگ شد، در سال ۱۹۷۸ وارد دانشگاه پکن شد و فیزیک خواند، سپس در بلژیک در فیزیک نظری دکترا گرفت و از مسیر فیزیک سامانه‌های پیچیده و دینامیک غیرخطی وارد علوم اعصاب شد. استاد دانشگاه ییل و سپس دانشگاه نیویورک بود و آزمایشگاهش از سازندگان اصلی «علوم اعصاب نظریِ شناخت» است؛ از سال ۲۰۲۶ در دانشگاه هنگ‌کنگ است. امضایش این است: هر پدیدهٔ شناختی باید نخست به یک مسئلهٔ دینامیک تبدیل شود.',
      note: 'برای این کارت عکس مستند قابل اتکایی در دسترس نبود؛ به همین دلیل کارت بدون پرتره آمده است.',
      source: 'کتاب Theoretical Neuroscience: Understanding Cognition — CRC Press، ۲۰۲۵.'
    }
  };

  var modal = null, card = null;
  function ensure() {
    modal = document.getElementById('bio-modal');
    card = modal && modal.querySelector('.bio-card');
    return modal && card;
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function openBio(id) {
    var b = BIOS[id];
    if (!b || !ensure()) return;
    var photoInner = b.photo
      ? '<img src="' + esc(b.photo) + '" alt="' + esc(b.name) + '" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\'"><span class="bio-mono" style="display:none">' + esc(b.mono) + '</span>'
      : '<span class="bio-mono">' + esc(b.mono) + '</span>';
    var photo = '<div class="bio-photo">' + photoInner + '</div>';
    if (b.url) photo = '<a class="bio-photo-link" href="' + esc(b.url) + '" target="_blank" rel="noopener">' + photo + '</a>';
    var body = '';
    if (b.figures) {
      body = b.figures.map(function (f) {
        return '<div class="bio-figure"><div class="bio-figure-name">' + (f.url ? '<a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.name) + '</a>' : esc(f.name)) + ' <span class="ltr">' + esc(f.en) + '</span> <span class="bio-figure-dates">' + esc(f.dates) + '</span></div><p>' + esc(f.line) + '</p></div>';
      }).join('');
    } else {
      body = '<p class="bio-text">' + esc(b.bio) + '</p>';
    }
    if (b.note) body += '<p class="bio-note">' + esc(b.note) + '</p>';
    card.innerHTML =
      '<button class="bio-close" data-bio-close aria-label="بستن">×</button>' +
      '<div class="bio-head">' + photo +
      '<div class="bio-titles"><h3>' + (b.url ? '<a href="' + esc(b.url) + '" target="_blank" rel="noopener">' + esc(b.name) + '</a>' : esc(b.name)) + '</h3>' +
      '<div class="bio-en ltr">' + esc(b.en) + '</div>' +
      '<div class="bio-dates">' + esc(b.dates) + '</div></div></div>' +
      body +
      '<div class="bio-source"><span class="bio-source-label">منبع کلیدی</span><span>' + esc(b.source) + '</span></div>';
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    var btn = card.querySelector('.bio-close');
    if (btn) btn.focus();
  }
  function closeBio() {
    if (!ensure()) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }
  window.closeBioModal = closeBio;
  document.addEventListener('click', function (e) {
    var chip = e.target.closest ? e.target.closest('[data-bio]') : null;
    if (chip) { e.preventDefault(); openBio(chip.getAttribute('data-bio')); return; }
    if (e.target.closest && e.target.closest('[data-bio-close]')) closeBio();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal && modal.classList.contains('open')) { e.preventDefault(); closeBio(); }
  });
})();
