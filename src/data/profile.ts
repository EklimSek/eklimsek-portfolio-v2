// Data shown on the portfolio page, in English and Khmer (first person – it's my site).
// Keep this in sync with content/*.md (which feeds the chatbot).
// Optional fields set to null / empty are hidden on the page until real info is added.
// `id` values are language-independent anchors used by chat source links.

import type { Lang } from "@/i18n";

type T = Record<Lang, string>;

type Project = {
  id: string; // must be the start of the slugified "## " heading in content/projects/*.md
  year: string | null;
  name: T;
  summary: T;
  stack: string[];
  code: string | null;
  demo: string | null;
};

type Job = {
  id: string;
  match: string; // org name as written in content/experience.md (for source links)
  org: string;
  role: T;
  period: T;
  points: Record<Lang, string[]>;
};

export const profile = {
  name: "Eklim Sek",
  handle: "eklimsek",
  links: {
    email: "eklimsek@gmail.com",
    github: "https://github.com/EklimSek",
    linkedin: "https://www.linkedin.com/in/eklim-sek-4565b2379/",
    cv: "#", // TODO: put your CV in /public (e.g. eklim-sek-cv.pdf) and set this to "/eklim-sek-cv.pdf"
  },

  tagline: {
    en: "I'm a Software Development student in Phnom Penh. I build clean, fast interfaces and full-stack products, currently focused on backend integration and architectural design systems.",
    km: "ខ្ញុំជានិស្សិតផ្នែកអភិវឌ្ឍន៍សូហ្វវែរនៅភ្នំពេញ។ ខ្ញុំបង្កើតចំណុចប្រទាក់ដែលស្អាត និងលឿន ព្រមទាំងផលិតផល full-stack ហើយបច្ចុប្បន្នខ្ញុំផ្តោតលើការភ្ជាប់ backend និងការរចនាស្ថាបត្យកម្មប្រព័ន្ធរចនា (design system)។",
  } as T,
  location: { en: "Phnom Penh, Cambodia", km: "ភ្នំពេញ កម្ពុជា" } as T,
  status: {
    en: "Looking for a frontend developer internship",
    km: "កំពុងស្វែងរកកម្មសិក្សាជាអ្នកអភិវឌ្ឍន៍ Frontend",
  } as T,

  projects: [
    {
      id: "portfolio-rag-chatbot",
      year: "2026",
      name: { en: "Portfolio RAG chatbot", km: "ជំនួយការ RAG សម្រាប់ផលប័ត្រ" },
      summary: {
        en: "The assistant at the top of this page. It searches my resume with vector search and answers only from what it finds, with sources, in English or Khmer.",
        km: "ជំនួយការនៅផ្នែកខាងលើនៃទំព័រនេះ។ វាស្វែងរកប្រវត្តិរូបរបស់ខ្ញុំដោយប្រើ vector search ហើយឆ្លើយតែពីអ្វីដែលវារកឃើញ ព្រមទាំងបង្ហាញប្រភព ជាភាសាអង់គ្លេស ឬខ្មែរ។",
      },
      stack: ["Next.js", "TypeScript", "Gemini", "pgvector", "Upstash"],
      code: "https://github.com/EklimSek/eklimsek-portfolio-v2",
      demo: null,
    },
    {
      id: "e-commerce-platform",
      year: null,
      name: { en: "E-commerce platform", km: "វេទិកាពាណិជ្ជកម្មអេឡិចត្រូនិក" },
      summary: {
        en: "A full-stack store with JWT authentication, Redis caching, Cloudinary image uploads, and Bakong KHQR payments with live order polling.",
        km: "ហាងអនឡាញ full-stack ដែលមាន JWT authentication, Redis caching, ការផ្ទុករូបភាពតាម Cloudinary និងការទូទាត់តាម Bakong KHQR ជាមួយការតាមដានការបញ្ជាទិញផ្ទាល់។",
      },
      stack: ["React", "Node.js", "Express", "MongoDB", "Redis", "Bakong KHQR"],
      code: "https://github.com/EklimSek/e-commerce-project",
      demo: null,
    },
    {
      id: "smart-clinic-management-system",
      year: null,
      name: { en: "Smart clinic management system", km: "ប្រព័ន្ធគ្រប់គ្រងគ្លីនិកឆ្លាតវៃ" },
      summary: {
        en: "A Spring Boot system for Admin, Doctor and Patient roles to manage appointments and prescriptions, using MySQL for relational data and MongoDB for prescription records. In progress.",
        km: "ប្រព័ន្ធ Spring Boot សម្រាប់តួនាទី Admin, Doctor និង Patient ដើម្បីគ្រប់គ្រងការណាត់ជួប និងវេជ្ជបញ្ជា ដោយប្រើ MySQL សម្រាប់ទិន្នន័យទំនាក់ទំនង និង MongoDB សម្រាប់កំណត់ត្រាវេជ្ជបញ្ជា។ កំពុងអភិវឌ្ឍ។",
      },
      stack: ["Java", "Spring Boot", "MySQL", "MongoDB", "JWT", "Docker"],
      code: "https://github.com/EklimSek/java-database-capstone",
      demo: null,
    },
    {
      id: "personal-portfolio",
      year: null,
      name: { en: "Personal portfolio (React + Vite)", km: "ផលប័ត្រផ្ទាល់ខ្លួន (React + Vite)" },
      summary: {
        en: "My earlier portfolio with a custom CSS design system, scroll-tracking pill navigation, a cursor-tilt profile photo and a Formspree contact form.",
        km: "ផលប័ត្រមុនរបស់ខ្ញុំ ដែលមាន design system CSS ផ្ទាល់ខ្លួន ម៉ឺនុយរុករកដែលតាមដានការរំកិល រូបថតដែលទ្រេតតាមទស្សន៍ទ្រនិច និងទម្រង់ទំនាក់ទំនងតាម Formspree។",
      },
      stack: ["React", "Vite", "CSS", "Formspree"],
      code: "https://github.com/EklimSek/eklimsek-portfolio",
      demo: null,
    },
  ] satisfies Project[] as Project[],

  // Most recent first. Empty = the Experience section is hidden.
  experience: [] as Job[],

  // Shown as a code file – kept in English in both languages.
  skills: {
    frontend: ["HTML5", "CSS3", "JavaScript", "React", "Vite"],
    backend: ["Node.js", "Express", "Java", "Spring Boot", "REST APIs", "JWT"],
    databases: ["MongoDB", "MySQL", "Redis"],
    tools: ["Git", "GitHub", "Figma", "Cloudinary", "Docker"],
  },

  education: {
    degree: { en: "Bachelor's in Software Development", km: "បរិញ្ញាបត្រផ្នែកអភិវឌ្ឍន៍សូហ្វវែរ" } as T,
    school: { en: "American University of Phnom Penh", km: "សាកលវិទ្យាល័យអាមេរិកាំងភ្នំពេញ" } as T,
    period: { en: "Expected graduation 2028", km: "រំពឹងថានឹងបញ្ចប់ការសិក្សានៅឆ្នាំ ២០២៨" } as T,
    details: {
      en: ["Relevant coursework: Software Engineering, Web Development, UX Design, Component-Level Design, Database Systems"],
      km: ["មុខវិជ្ជាពាក់ព័ន្ធ៖ Software Engineering, Web Development, UX Design, Component-Level Design, Database Systems"],
    },
  },

  // Spoken languages. null = the section is hidden.
  languages: null as T | null,
};
