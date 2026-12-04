// UI text for both languages. Profile content (projects, skills…) lives in the frontmatter of
// content/*.md and reaches the page through src/data/profile.ts.
// Khmer text should be reviewed by a native speaker before going live.

export type Lang = "en" | "km";

export const LANG_PATH: Record<Lang, string> = { en: "/", km: "/km" };

/** A number written with the language's digits (Khmer uses ០–៩). */
export function localNumber(n: number, lang: Lang): string {
  const text = String(n);
  return lang === "km" ? text.replace(/\d/g, (d) => String.fromCharCode(0x17e0 + Number(d))) : text;
}

export const ui = {
  en: {
    nav: {
      projects: "projects",
      experience: "experience",
      skills: "skills",
      education: "education",
      how: "how-it-works",
      contact: "contact",
    },
    emailMe: "Email me",
    menu: "Menu",
    close: "Close",
    switchLang: "ខ្មែរ",
    switchLangLabel: "View this page in Khmer",
    themeToDark: "Dark",
    themeToLight: "Light",
    themeLabel: "Switch colour theme",
    downloadCv: "Download CV",
    viewCode: "View code",
    liveDemo: "Live demo",
    at: "at",
    expectedGraduation: "Expected graduation {year}",
    coursework: "Relevant coursework: ",
    languagesISpeak: "Languages I speak",
    skillsHint: "Want detail on any of these? Ask the assistant, for example “Where has Eklim used MongoDB?”",
    howIntro:
      "The assistant doesn't guess. It looks up my own notes first and answers only from what it finds, so you can check every answer against this page.",
    pipeline: [
      { title: "Write", plain: "I keep my resume in simple text files.", tech: "Markdown in content/" },
      { title: "Split", plain: "Each topic becomes its own small note.", tech: "One chunk per heading" },
      { title: "Index", plain: "Each note is saved with a fingerprint of its meaning.", tech: "Gemini embeddings, 768 dimensions" },
      { title: "Find", plain: "Your question is matched to the most relevant notes.", tech: "Cosine search in Postgres pgvector" },
      { title: "Answer", plain: "The AI replies using only those notes and links them.", tech: "Grounded prompt with citations" },
    ],
    contactText: "I'm currently looking for a frontend developer internship. If you'd like to work together or just say hi, reach out.",
    footerNote: "Built by Eklim Sek with Next.js.",
    chat: {
      label: "Chat with Eklim's assistant",
      subtitle: "answers from Eklim's resume",
      boot: "loading resume index… ok",
      greeting: "Hi! Ask about Eklim's projects, skills, education, or the kind of role Eklim is looking for.",
      privacy: "Questions are saved for 90 days to improve answers. Please don't share personal information.",
      suggestions: [
        "What projects has Eklim built?",
        "How does Eklim's e-commerce platform handle payments?",
        "What kind of role is Eklim looking for?",
      ],
      searching: "searching resume",
      inputLabel: "Your question",
      placeholder: "type a question…",
      ask: "Ask",
      stop: "Stop",
      sources: "sources:",
      errLimit: "Message limit reached. Wait a minute, then ask again.",
      errGeneric: "The assistant couldn't answer. Check your connection and ask again.",
      disclaimer: "Answers are AI-generated and can be wrong. Confirm important details with me by email.",
    },
  },

  km: {
    nav: {
      projects: "គម្រោង",
      experience: "បទពិសោធន៍",
      skills: "ជំនាញ",
      education: "ការសិក្សា",
      how: "របៀបដំណើរការ",
      contact: "ទំនាក់ទំនង",
    },
    emailMe: "ផ្ញើអ៊ីមែល",
    menu: "ម៉ឺនុយ",
    close: "បិទ",
    switchLang: "EN",
    switchLangLabel: "View this page in English",
    themeToDark: "ងងឹត",
    themeToLight: "ភ្លឺ",
    themeLabel: "ប្តូរពណ៌ផ្ទៃ",
    downloadCv: "ទាញយក CV",
    viewCode: "មើលកូដ",
    liveDemo: "សាកល្បងផ្ទាល់",
    at: "នៅ",
    expectedGraduation: "រំពឹងថានឹងបញ្ចប់ការសិក្សានៅឆ្នាំ {year}",
    coursework: "មុខវិជ្ជាពាក់ព័ន្ធ៖ ",
    languagesISpeak: "ភាសាដែលខ្ញុំនិយាយ",
    skillsHint: "ចង់ដឹងលម្អិត? សួរជំនួយការ AI ឧទាហរណ៍ «តើ Eklim បានប្រើ MongoDB នៅឯណាខ្លះ?»",
    howIntro:
      "ជំនួយការនេះមិនទាយទេ។ វាស្វែងរកកំណត់ចំណាំរបស់ខ្ញុំជាមុនសិន ហើយឆ្លើយតែពីអ្វីដែលវារកឃើញ ដូច្នេះអ្នកអាចផ្ទៀងផ្ទាត់ចម្លើយនីមួយៗជាមួយទំព័រនេះបាន។",
    pipeline: [
      { title: "សរសេរ", plain: "ខ្ញុំរក្សាទុកប្រវត្តិរូបរបស់ខ្ញុំជាឯកសារអត្ថបទសាមញ្ញ។", tech: "Markdown in content/" },
      { title: "បំបែក", plain: "ប្រធានបទនីមួយៗក្លាយជាកំណត់ចំណាំតូចមួយ។", tech: "One chunk per heading" },
      { title: "រក្សាទុក", plain: "កំណត់ចំណាំនីមួយៗត្រូវបានរក្សាទុកជាមួយ «ស្នាមម្រាមដៃ» នៃអត្ថន័យរបស់វា។", tech: "Gemini embeddings, 768 dimensions" },
      { title: "ស្វែងរក", plain: "សំណួររបស់អ្នកត្រូវបានផ្គូផ្គងជាមួយកំណត់ចំណាំដែលពាក់ព័ន្ធបំផុត។", tech: "Cosine search in Postgres pgvector" },
      { title: "ឆ្លើយ", plain: "AI ឆ្លើយដោយប្រើតែកំណត់ចំណាំទាំងនោះ ហើយភ្ជាប់តំណទៅកាន់វា។", tech: "Grounded prompt with citations" },
    ],
    contactText: "បច្ចុប្បន្នខ្ញុំកំពុងស្វែងរកកម្មសិក្សាជាអ្នកអភិវឌ្ឍន៍ Frontend។ ប្រសិនបើអ្នកចង់ធ្វើការជាមួយគ្នា ឬគ្រាន់តែចង់និយាយសួស្តី សូមទាក់ទងមកខ្ញុំ។",
    footerNote: "បង្កើតដោយ Eklim Sek ជាមួយ Next.js។",
    chat: {
      label: "ជជែកជាមួយជំនួយការរបស់ Eklim",
      subtitle: "ឆ្លើយពីប្រវត្តិរូបរបស់ Eklim",
      boot: "កំពុងផ្ទុកប្រវត្តិរូប… រួចរាល់",
      greeting: "សួស្តី! សួរអំពីគម្រោង ជំនាញ ការសិក្សា ឬប្រភេទការងារដែល Eklim កំពុងស្វែងរក។",
      privacy: "សំណួររបស់អ្នកត្រូវបានរក្សាទុករយៈពេល ៩០ ថ្ងៃ ដើម្បីកែលម្អចម្លើយ។ សូមកុំចែករំលែកព័ត៌មានផ្ទាល់ខ្លួន។",
      suggestions: [
        "តើ Eklim បានបង្កើតគម្រោងអ្វីខ្លះ?",
        "តើវេទិកាពាណិជ្ជកម្មអេឡិចត្រូនិករបស់ Eklim ទទួលការទូទាត់ដោយរបៀបណា?",
        "តើ Eklim កំពុងស្វែងរកការងារប្រភេទណា?",
      ],
      searching: "កំពុងស្វែងរកក្នុងប្រវត្តិរូប",
      inputLabel: "សំណួររបស់អ្នក",
      placeholder: "វាយសំណួររបស់អ្នក…",
      ask: "សួរ",
      stop: "ឈប់",
      sources: "ប្រភព៖",
      errLimit: "អ្នកបានផ្ញើសារច្រើនពេក។ សូមរង់ចាំមួយនាទី រួចសួរម្តងទៀត។",
      errGeneric: "ជំនួយការមិនអាចឆ្លើយបានទេ។ សូមពិនិត្យការតភ្ជាប់ ហើយសួរម្តងទៀត។",
      disclaimer: "ចម្លើយត្រូវបានបង្កើតដោយ AI ហើយអាចមានកំហុស។ សូមបញ្ជាក់ព័ត៌មានសំខាន់ៗជាមួយខ្ញុំតាមអ៊ីមែល។",
    },
  },
} as const;

export type UIText = (typeof ui)[Lang];
