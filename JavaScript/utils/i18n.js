// Lightweight English / Hindi UI Translation Helper for ScholarGuide AI
// Preserves Supabase values & official scheme names while translating navigation, headings, and guidance.

const STORAGE_KEY = 'sg_ui_lang';

export const TRANSLATIONS = {
  en: {
    workspace: 'Workspace',
    nav_dashboard: 'Dashboard',
    nav_scholarships: 'Scholarship Discovery',
    nav_eligibility: 'Eligibility Checker',
    nav_assistant: 'AI Assistant',
    nav_applications: 'Application Tracker',
    nav_documents: 'Document Checklist',
    nav_saved: 'Saved Scholarships',
    nav_profile: 'Student Profile',
    nav_settings: 'Settings',
    help_title: 'Need a little help?',
    help_desc: 'Get quick guidance for your scholarship journey.',
    help_cta: 'Ask AI Assistant',
    student_account: 'Student account',
    guest_account: 'Not signed in',
    sign_out: 'Sign out',
    sign_in_cta: 'Log in / Sign up',
    eyebrow_workspace: 'Student workspace',
    lang_label: 'हिं',
    lang_title: 'Switch to Hindi (हिंदी)',
    // Landing
    l_nav_how: 'How it works',
    l_nav_find: 'Find Scholarships',
    l_nav_types: 'Pathways',
    l_nav_ai: 'AI Assistant',
    l_login: 'Log in',
    l_start: 'Start exploring',
    l_badge: 'A clearer path to financial support',
    l_hero_h1: 'Scholarship opportunities for Indian students, in one place.',
    l_hero_p: 'Discover relevant scholarships and government schemes, check eligibility transparently, organize documents privately, and track every application deadline from one calm student workspace.',
    l_cta_explore: 'Explore scholarships',
    l_cta_check: 'Check eligibility',
    l_hero_note: 'English & हिंदी supported · Always verify final rules on official provider portals.',
    l_stat1_k: 'Discover',
    l_stat1_v: 'Unified government, private & global schemes',
    l_stat2_k: 'Understand',
    l_stat2_v: 'Plain-language eligibility & criteria check',
    l_stat3_k: 'Organise',
    l_stat3_v: 'Private document vault & deadline tracker',
    l_trust1: 'Official source links',
    l_trust2: 'Private RLS document vault',
    l_trust3: 'English & हिंदी interface',
    l_trust4: 'Transparent demo badges',
    l_path_eyebrow: 'Explore opportunities',
    l_path_h2: 'Three major scholarship pathways, unified.',
    l_path_p: 'Filter opportunities by provider type, study level, and eligibility criteria, then keep the ones that matter close at hand.',
    l_gov_t: 'Government Scholarships',
    l_gov_d: 'Central and state-supported schemes for eligible students across India.',
    l_pri_t: 'Private Scholarships',
    l_pri_d: 'Foundation, trust, and corporate scholarship programmes supporting merit and need.',
    l_int_t: 'International Scholarships',
    l_int_d: 'Curated global funding opportunities for postgraduate and higher studies.',
    l_explore_cat: 'Explore category',
    l_how_eyebrow: 'Guided student journey',
    l_how_h2: 'From discovery to submission in four clear steps.',
    l_how_p: 'Every screen connects seamlessly so students never lose track of a rule, certificate, or deadline.',
    l_s1_t: '1. Build your profile',
    l_s1_d: 'Enter education level, marks, family income, state, and category once.',
    l_s2_t: '2. Discover matches',
    l_s2_d: 'Filter scholarships and highlight schemes aligned with your profile.',
    l_s3_t: '3. Verify & prepare docs',
    l_s3_d: 'Review criteria side-by-side and upload certificates privately.',
    l_s4_t: '4. Track every deadline',
    l_s4_d: 'Save notes, monitor application stages, and verify on official portals.',
    l_feat_eyebrow: 'Inside the workspace',
    l_feat_h2: 'Built to make complex scheme rules simple.',
    l_feat_p: 'A structured toolkit designed for clarity, privacy, and zero guesswork.',
    l_cta_eyebrow: 'Get started',
    l_cta_h2: 'Make your next step clearer.',
    l_cta_p: 'Create your student profile to unlock personalized matching, private document checklists, and application tracking.',
    l_cta_btn: 'Create your student profile',
    l_faq_eyebrow: 'Good to know',
    l_faq_h2: 'Transparency & verification first.',
    l_footer_note: 'Demo interface. Always verify scheme names, eligibility criteria, award amounts, and deadlines directly with official providers before applying.'
  },
  hi: {
    workspace: 'कार्यस्थल',
    nav_dashboard: 'डैशबोर्ड',
    nav_scholarships: 'छात्रवृत्ति खोज',
    nav_eligibility: 'पात्रता जांच',
    nav_assistant: 'AI सहायक',
    nav_applications: 'आवेदन ट्रैकर',
    nav_documents: 'दस्तावेज़ सूची',
    nav_saved: 'सहेजी गई छात्रवृत्तियाँ',
    nav_profile: 'छात्र प्रोफ़ाइल',
    nav_settings: 'सेटिंग्स',
    help_title: 'मदद चाहिए?',
    help_desc: 'छात्रवृत्ति प्रक्रिया के लिए तुरंत मार्गदर्शन पाएं।',
    help_cta: 'AI सहायक से पूछें',
    student_account: 'छात्र खाता',
    guest_account: 'साइन इन नहीं है',
    sign_out: 'साइन आउट',
    sign_in_cta: 'लॉग इन / साइन अप',
    eyebrow_workspace: 'छात्र कार्यस्थल',
    lang_label: 'EN',
    lang_title: 'Switch to English',
    // Landing
    l_nav_how: 'यह कैसे काम करता है',
    l_nav_find: 'छात्रवृत्तियाँ खोजें',
    l_nav_types: 'श्रेणियाँ',
    l_nav_ai: 'AI सहायक',
    l_login: 'लॉग इन',
    l_start: 'शुरू करें',
    l_badge: 'वित्तीय सहायता का सरल और स्पष्ट मार्ग',
    l_hero_h1: 'भारतीय छात्रों के लिए छात्रवृत्ति और सरकारी योजनाएँ, एक ही स्थान पर।',
    l_hero_p: 'संबंधित छात्रवृत्तियाँ खोजें, अपनी पात्रता स्पष्ट रूप से जांचें, दस्तावेज़ सुरक्षित रखें, और एक ही सरल डैशबोर्ड से हर आवेदन की समय-सीमा ट्रैक करें।',
    l_cta_explore: 'छात्रवृत्तियाँ देखें',
    l_cta_check: 'पात्रता जांचें',
    l_hero_note: 'English और हिंदी उपलब्ध · आवेदन से पहले आधिकारिक पोर्टल पर विवरण अवश्य सत्यापित करें।',
    l_stat1_k: 'खोजें',
    l_stat1_v: 'सरकारी, निजी और अंतर्राष्ट्रीय योजनाएँ',
    l_stat2_k: 'समझें',
    l_stat2_v: 'आसान भाषा में पात्रता मानदंड जांच',
    l_stat3_k: 'सहेजें',
    l_stat3_v: 'निजी दस्तावेज़ और समय-सीमा ट्रैकर',
    l_trust1: 'आधिकारिक स्रोत लिंक',
    l_trust2: 'सुरक्षित RLS दस्तावेज़ वॉल्ट',
    l_trust3: 'English व हिंदी इंटरफ़ेस',
    l_trust4: 'स्पष्ट डेमो सत्यापन बैज',
    l_path_eyebrow: 'अवसर खोजें',
    l_path_h2: 'तीन प्रमुख छात्रवृत्ति मार्ग, एक मंच पर।',
    l_path_p: 'प्रदाता प्रकार, शिक्षा स्तर और पात्रता के आधार पर अवसर फ़िल्टर करें और महत्वपूर्ण योजनाओं को सहेजें।',
    l_gov_t: 'सरकारी छात्रवृत्तियाँ',
    l_gov_d: 'पात्र छात्रों के लिए केंद्र और राज्य सरकार की योजनाएँ।',
    l_pri_t: 'निजी छात्रवृत्तियाँ',
    l_pri_d: 'योग्यता और आवश्यकता आधारित फाउंडेशन एवं कॉर्पोरेट कार्यक्रम।',
    l_int_t: 'अंतर्राष्ट्रीय छात्रवृत्तियाँ',
    l_int_d: 'उच्च शिक्षा के लिए चयनित वैश्विक छात्रवृत्ति अवसर।',
    l_explore_cat: 'श्रेणी देखें',
    l_how_eyebrow: 'आसान प्रक्रिया',
    l_how_h2: 'खोज से आवेदन तक चार सरल चरण।',
    l_how_p: 'हर चरण आपस में जुड़ा है ताकि कोई नियम, दस्तावेज़ या अंतिम तिथि न छूटे।',
    l_s1_t: '1. प्रोफ़ाइल बनाएं',
    l_s1_d: 'शिक्षा स्तर, अंक, पारिवारिक आय, राज्य और श्रेणी एक बार भरें।',
    l_s2_t: '2. उपयुक्त योजनाएँ पाएं',
    l_s2_d: 'अपनी प्रोफ़ाइल से मेल खाने वाली छात्रवृत्तियाँ तुरंत खोजें।',
    l_s3_t: '3. पात्रता व दस्तावेज़ जांचें',
    l_s3_d: 'मानदंड की तुलना करें और दस्तावेज़ निजी रूप से अपलोड करें।',
    l_s4_t: '4. समय-सीमा ट्रैक करें',
    l_s4_d: 'नोट्स सहेजें, आवेदन स्थिति अपडेट करें और आधिकारिक पोर्टल पर आवेदन करें।',
    l_feat_eyebrow: 'कार्यस्थल की झलक',
    l_feat_h2: 'जटिल योजना नियमों को सरल बनाने के लिए निर्मित।',
    l_feat_p: 'स्पष्टता, गोपनीयता और सटीक मार्गदर्शन के लिए डिज़ाइन किया गया टूलकिट।',
    l_cta_eyebrow: 'शुरुआत करें',
    l_cta_h2: 'अपना अगला कदम और स्पष्ट बनाएं।',
    l_cta_p: 'व्यक्तिगत मिलान, निजी दस्तावेज़ सूची और आवेदन ट्रैकर के लिए अपनी छात्र प्रोफ़ाइल बनाएं।',
    l_cta_btn: 'छात्र प्रोफ़ाइल बनाएं',
    l_faq_eyebrow: 'जानकारी',
    l_faq_h2: 'पारदर्शिता और सत्यापन सर्वोपरि।',
    l_footer_note: 'डेमो इंटरफ़ेस। आवेदन से पहले आधिकारिक वेबसाइट पर योजना का नाम, पात्रता, राशि और अंतिम तिथि अवश्य जांचें।'
  }
};

export function getLang() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === 'hi' ? 'hi' : 'en';
}

export function setLang(lang) {
  const next = lang === 'hi' ? 'hi' : 'en';
  localStorage.setItem(STORAGE_KEY, next);
  document.documentElement.lang = next;
  applyStaticTranslations(next);
  return next;
}

export function t(key, fallback = '') {
  const lang = getLang();
  return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? fallback;
}

const NAV_MAP = {
  'dashboard.html': 'nav_dashboard',
  'scholarships.html': 'nav_scholarships',
  'eligibility.html': 'nav_eligibility',
  'ai-assistant.html': 'nav_assistant',
  'applications.html': 'nav_applications',
  'documents.html': 'nav_documents',
  'saved-scholarships.html': 'nav_saved',
  'profile.html': 'nav_profile',
  'settings.html': 'nav_settings'
};

export function applyStaticTranslations(lang = getLang()) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  document.documentElement.lang = lang;

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });

  // Translate sidebar nav labels cleanly
  const navLabel = document.querySelector('.nav-label');
  if (navLabel) navLabel.textContent = dict.workspace;

  document.querySelectorAll('.side-nav a').forEach(a => {
    const href = (a.getAttribute('href') || '').split('?')[0];
    const key = NAV_MAP[href];
    const labelSpan = a.querySelector('span:last-child');
    if (key && labelSpan && dict[key]) {
      labelSpan.textContent = dict[key];
    }
  });

  // Sidebar help card
  const helpB = document.querySelector('.help-card b');
  const helpP = document.querySelector('.help-card p');
  const helpA = document.querySelector('.help-card a');
  if (helpB) helpB.textContent = dict.help_title;
  if (helpP) helpP.textContent = dict.help_desc;
  if (helpA) {
    const arrow = helpA.querySelector('.svg-icon');
    helpA.textContent = dict.help_cta + ' ';
    if (arrow) helpA.appendChild(arrow);
  }

  // Update language toggle button text
  document.querySelectorAll('#lang-toggle, .lang-toggle').forEach(btn => {
    const txt = btn.querySelector('.lang-code') || btn;
    txt.textContent = dict.lang_label;
    btn.title = dict.lang_title;
    btn.setAttribute('aria-label', dict.lang_title);
  });
}
