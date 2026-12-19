export type Lang = 'tr' | 'en';

export enum ViewState {
  LOADING = 'LOADING',
  HUB = 'HUB',
  PORTFOLIO = 'PORTFOLIO',
  ARCADE = 'ARCADE',
  GALLERY = 'GALLERY',
}

export const detectLangFromPath = (_pathname: string): Lang => 'en';

export const currentLang: Lang = 'en';

const BIRTH = { year: 2002, month: 11, day: 2 };

export const getAge = (now = new Date()): number => {
  const passed =
    now.getMonth() + 1 > BIRTH.month ||
    (now.getMonth() + 1 === BIRTH.month && now.getDate() >= BIRTH.day);
  return now.getFullYear() - BIRTH.year - (passed ? 0 : 1);
};

export const isLegacyLoader =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('yukleme') === 'eski';

export const villagePath = (_lang?: Lang) => '/';
export const proPath = (_lang?: Lang) => '/professional';

export const translations = {
  tr: {
    loadingSteps: [
      'Doku haritaları yükleniyor...',
      'Asset kütüphanesi optimize ediliyor...',
      'Oyun motoru hazırlanıyor...',
      'Dünya sınırları çiziliyor...',
      'Evren hazır!',
    ],
    loadingInitial: 'Sistemler başlatılıyor...',
    loadingTitle: "Özgür'ün",
    loadingBadge: 'PORTFOLYOSU',
    loadingBar: 'KÖY YÜKLENİYOR...',
    credit: 'Köy görselleri: Sprout Lands · Cup Nooble',
    footerSign: 'görüşmek üzere',
    loadingStages: [
      'Çimenler ekiliyor...',
      'Evler kuruluyor...',
      'Hayvanlar uyandırılıyor...',
      'Köy hazır!',
    ],
    loadingTips: [
      'İpucu: Bir binaya girmek için kapısına doğru yukarı yürü.',
      'İpucu: Ağaçların arkasından geçebilirsin, köklerine çarparsın.',
      'İpucu: Özgeçmiş ve projeler için sağ üstteki Profesyonel Görünüm.',
      'İpucu: Meydandaki sandığa yaklaşmayı dene.',
    ],
    musicOn: 'Sesi kapat (müzik ve hayvan sesleri)',
    musicOff: 'Sesi aç (müzik ve hayvan sesleri)',
    welcomeTitle: 'MERHABA!',
    welcomeLine1: 'Ben',
    welcomeLine1b: `, ${getAge()} yaşındayım.`,
    welcomeLine2: 'Dijital köyüme hoş geldin!',
    welcomeHint: 'Buradan karakteri hareket ettirerek benimle ilgili bilgilere ulaşabilirsin.',
    welcomeButton: 'KÖYÜ KEŞFET',
    welcomeName: `Özgür Güler · ${getAge()}`,
    welcomeIntro:
      "Ben Özgür, Mardin'de yaşıyorum. Oyun, uygulama ve web siteleri yapıyorum; bir de sosyal medya hesaplarıyla uğraşıyorum. Burası da benim sanal köyüm.",
    welcomePlacesTitle: 'Köyde neler var?',
    welcomePlaces: [
      { key: 'projeler', name: 'Projeler', desc: 'Yaptığım işler ve sonuçları' },
      { key: 'sosyal', name: 'Sosyal', desc: 'Hesaplarım, bana ulaş' },
      { key: 'galeri', name: 'Galeri', desc: 'Çektiğim fotoğraflar' },
    ],
    welcomeMoveKeys: 'ile yürü',
    welcomeMoveTouch: 'Ekrana dokunup sürükleyerek yürü',
    welcomeEnter: 'Binaya girmek için kapısına yukarı doğru yürü.',
    welcomeProHint: 'Acelen mi var?',
    welcomeProLink: 'Profesyonel Görünüm',
    welcomeClose: 'Kapat',
    walk: 'YÜRÜ',
    back: 'Geri Dön',
    backToVillage: 'Köye Dön',
    projectsTitle: 'Projelerim',
    projectsSub:
      'Yayında olan uygulamalarım, sitelerim ve araçlarım. Birine dokun, ayrıntıları aç.',
    projectsMarkWord: 'Projelerim',
    eyebrowProjects: 'YAPTIĞIM İŞLER',
    statProjects: 'proje',
    statStores: 'mağaza uygulaması',
    statDownloads: 'indirme (WTF Yapay Zekâ)',
    socialMarkWord: 'Hesaplarım',
    eyebrowContact: 'BANA ULAŞ',
    eyebrowWrite: 'BANA YAZ',
    eyebrowAccounts: 'İÇERİK HESAPLARI',
    socialNote: 'en hızlısı burası',
    accountLabel: 'HESAP',
    contentLead:
      'Altı hesap kurup büyüttüm. Biri Instagram’da geçmişte 1M+ takipçiye, bir diğeri YouTube’da 250K+ aboneye ulaştı.',
    sentStamp: 'gönderildi',
    filterMobile: 'Mobil',
    filterAi: 'AI & Araçlar',
    goal: 'Amaç',
    built: 'Ne geliştirdim',
    result: 'Sonuç',
    openInPro: 'Profesyonel görünümde aç',
    detailsCta: 'Ayrıntılar',
    close: 'Kapat',
    projectCount: (n: number) => `${n} proje`,
    socialSub:
      'En hızlı yol aşağıdan mesaj bırakmak ya da e-posta. İçerik tarafında kurduğum hesaplar da aşağıda.',
    workTitle: 'İletişim',
    contentTitle: 'İçerik hesaplarım',
    messageCardTitle: 'Buradan mesaj bırak',
    messageCardText: 'Mesajın doğrudan Telegram’ıma düşer.',
    cvLabel: 'CV (PDF)',
    filterAll: 'Tümü',
    filterWeb: 'Web',
    filterApps: 'Uygulama/Oyun',
    technologies: 'Teknolojiler',
    livePreview: 'CANLI ÖNİZLEME',
    comingSoon: 'Çok Yakında',
    socialTitle: 'Sosyal Hesaplarım',
    sendEmail: 'E-posta Gönder',
    socialPages: 'Sosyal Medya Sayfalarım',
    messageMe: 'Bana mesaj gönder!',
    contactTitle: 'İLETİŞİME GEÇ',
    nameLabel: 'İsim (Opsiyonel)',
    namePlaceholder: 'Adın Soyadın',
    instagramLabel: 'Instagram (Opsiyonel)',
    instagramPlaceholder: '@kullaniciadi',
    phoneLabel: 'Telefon (Opsiyonel)',
    messageLabel: 'Mesajın',
    messagePlaceholder: 'Mesajını yaz...',
    sent: 'Gönderildi',
    send: 'Gönder',
    error: 'Mesaj gönderilemedi, biraz sonra tekrar dener misin?',
    contactNote: 'Senle iletişime geçmemi istiyorsan iletişim bilgilerini yazmayı unutma.',
    galleryTitle: 'VSCO Galeri',
    proButton: 'Profesyonel Görünüm',
    proButtonShort: 'Profesyonel',
    proButtonAria: 'Profesyonel görünümü aç: CV, projeler ve iletişim',
    langSwitch: 'EN',
    langSwitchAria: 'Switch to English',
  },
  en: {
    loadingSteps: [
      'Loading texture maps...',
      'Optimising the asset library...',
      'Warming up the game engine...',
      'Drawing the edges of the world...',
      'The village is ready!',
    ],
    loadingInitial: 'Starting up...',
    loadingTitle: "Özgür's",
    loadingBadge: 'PORTFOLIO',
    loadingBar: 'LOADING VILLAGE...',
    credit: 'Village art: Sprout Lands by Cup Nooble',
    footerSign: 'see you around',
    loadingStages: [
      'Planting the grass...',
      'Building the houses...',
      'Waking up the animals...',
      'The village is ready!',
    ],
    loadingTips: [
      'Tip: walk up into a door to enter a building.',
      'Tip: you can walk behind trees; only their trunks block you.',
      'Tip: CV and projects are under Professional View, top right.',
      'Tip: try walking up to the chest in the square.',
    ],
    musicOn: 'Turn sound off (music and animals)',
    musicOff: 'Turn sound on (music and animals)',
    welcomeTitle: 'HELLO!',
    welcomeLine1: "I'm",
    welcomeLine1b: `, ${getAge()} years old.`,
    welcomeLine2: 'Welcome to my digital village!',
    welcomeHint: 'Walk the character around to find out more about me.',
    welcomeButton: 'EXPLORE',
    welcomeName: `Özgür Güler · ${getAge()}`,
    welcomeIntro:
      "I'm Özgür and I live in Mardin, Türkiye. I make games, apps and websites, and I run a few social media accounts. This is my little virtual village.",
    welcomePlacesTitle: "What's in the village?",
    welcomePlaces: [
      { key: 'projeler', name: 'Projects', desc: 'What I built and how it went' },
      { key: 'sosyal', name: 'Social', desc: 'My accounts, get in touch' },
      { key: 'galeri', name: 'Gallery', desc: 'Photos I took' },
    ],
    welcomeMoveKeys: 'to walk',
    welcomeMoveTouch: 'Touch and drag anywhere to walk',
    welcomeEnter: 'Walk up into a door to go inside.',
    welcomeProHint: 'In a hurry?',
    welcomeProLink: 'Professional View',
    welcomeClose: 'Close',
    walk: 'WALK',
    back: 'Back',
    backToVillage: 'Back to village',
    projectsTitle: 'My Projects',
    projectsSub: 'Apps, sites and tools I have shipped. Tap one to see the details.',
    projectsMarkWord: 'Projects',
    eyebrowProjects: 'WHAT I BUILT',
    statProjects: 'projects',
    statStores: 'apps in stores',
    statDownloads: 'downloads (WTF AI app)',
    socialMarkWord: 'Accounts',
    eyebrowContact: 'GET IN TOUCH',
    eyebrowWrite: 'WRITE TO ME',
    eyebrowAccounts: 'CONTENT ACCOUNTS',
    socialNote: 'this is the fastest',
    accountLabel: 'ACCOUNT',
    contentLead:
      'I started and grew six accounts. One reached 1M+ followers on Instagram in the past; another passed 250K+ subscribers on YouTube.',
    sentStamp: 'sent',
    filterMobile: 'Mobile',
    filterAi: 'AI & Tools',
    goal: 'Goal',
    built: 'What I built',
    result: 'Outcome',
    openInPro: 'Open in professional view',
    detailsCta: 'Details',
    close: 'Close',
    projectCount: (n: number) => `${n} projects`,
    socialSub:
      'The quickest way is the message box below, or email. The content accounts I started are below too.',
    workTitle: 'Contact',
    contentTitle: 'Content accounts',
    messageCardTitle: 'Leave a message here',
    messageCardText: 'It goes straight to my Telegram.',
    cvLabel: 'Résumé (PDF)',
    filterAll: 'All',
    filterWeb: 'Web',
    filterApps: 'Apps/Games',
    technologies: 'Technologies',
    livePreview: 'LIVE PREVIEW',
    comingSoon: 'Coming soon',
    socialTitle: 'My Social Accounts',
    sendEmail: 'Send an email',
    socialPages: 'My social media pages',
    messageMe: 'Send me a message!',
    contactTitle: 'GET IN TOUCH',
    nameLabel: 'Name (optional)',
    namePlaceholder: 'Your name',
    instagramLabel: 'Instagram (optional)',
    instagramPlaceholder: '@username',
    phoneLabel: 'Phone (optional)',
    messageLabel: 'Your message',
    messagePlaceholder: 'Write your message...',
    sent: 'Sent',
    send: 'Send',
    error: 'The message could not be sent. Please try again in a bit.',
    contactNote: 'If you want me to get back to you, leave your contact details.',
    galleryTitle: 'VSCO Gallery',
    proButton: 'Professional View',
    proButtonShort: 'Professional',
    proButtonAria: 'Open the professional view: CV, projects and contact',
    langSwitch: 'TR',
    langSwitchAria: 'Türkçeye geç',
  },
} as const;

const ASSET_VER = '7';
const v = (p: string) => `${p}?v=${ASSET_VER}`;

export const getAssetManifest = (lang: Lang) => ({
  spritesheets: {
    player: { url: v('/assets/characters/player-santa.png'), frameWidth: 64, frameHeight: 64 },
    chicken: {
      url: v('/assets/sprout-lands/Characters/Free Chicken Sprites.png'),
      frameWidth: 16,
      frameHeight: 16,
    },
    cow: {
      url: v('/assets/sprout-lands/Characters/Free Cow Sprites.png'),
      frameWidth: 32,
      frameHeight: 32,
    },
    water: {
      url: v('/assets/sprout-lands/Tilesets/Water.png'),
      frameWidth: 16,
      frameHeight: 16,
    },
  },
  images: {
    'tiles-grass': v('/assets/sprout-lands/Tilesets/Grass.png'),
    'tiles-dirt': v('/assets/sprout-lands/Tilesets/Tilled_Dirt_Wide_v2.png'),
    'tiles-hills': v('/assets/sprout-lands/Tilesets/Hills.png'),
    projeler: v(`/assets/buildings/projeler-${lang}.png`),
    sosyal: v(`/assets/buildings/sosyal-${lang}.png`),
    galeri: v(`/assets/buildings/galeri-${lang}.png`),
  },
  atlas: {
    key: 'village',
    image: v('/assets/village/atlas.png'),
    data: v('/assets/village/atlas.json'),
  },
  extra: [v('/assets/ben-256.png')],
});

const preloadImage = (src: string) =>
  new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      img.decode().catch(() => {}).finally(resolve);
    };
    img.onerror = () => resolve();
    img.src = src;
  });

const FONTS = ['16px PressStart2P', '600 16px Outfit', '700 16px Outfit'];

export const preloadAssets = (lang: Lang, onProgress: (pct: number) => void) => {
  const manifest = getAssetManifest(lang);
  const urls = [
    ...Object.values(manifest.spritesheets).map((s) => s.url),
    ...Object.values(manifest.images),
    manifest.atlas.image,
    manifest.atlas.data,
    ...manifest.extra,
  ];
  const total = urls.length + FONTS.length;
  let done = 0;
  const tick = () => onProgress(++done / total);
  const tasks = [
    ...urls.map((u) => (u.endsWith('.json') ? fetch(u).then(() => {}, () => {}) : preloadImage(u))),
    ...FONTS.map((f) =>
      document.fonts ? document.fonts.load(f).then(() => {}, () => {}) : Promise.resolve(),
    ),
  ];
  return Promise.all(tasks.map((p) => p.finally(tick))).then(() => {});
};
