import ChatTerminal from "@/components/ChatTerminal";
import MobileNav from "@/components/MobileNav";
import ThemeToggle from "@/components/ThemeToggle";
import { profile } from "@/data/profile";
import { LANG_PATH, localNumber, ui, type Lang } from "@/i18n";

function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="font-display text-3xl text-fg sm:text-4xl">
      <span aria-hidden className="text-accent">~/</span>
      {children}
    </h2>
  );
}

function Bullet() {
  return <span aria-hidden className="mt-2.5 size-1.5 shrink-0 bg-accent" />;
}

export default function Portfolio({ lang }: { lang: Lang }) {
  const t = ui[lang];
  const other: Lang = lang === "en" ? "km" : "en";
  const nav = [
    { href: "#projects", label: t.nav.projects },
    ...(profile.experience.length ? [{ href: "#experience", label: t.nav.experience }] : []),
    { href: "#skills", label: t.nav.skills },
    { href: "#education", label: t.nav.education },
    { href: "#how-it-works", label: t.nav.how },
    { href: "#contact", label: t.nav.contact },
  ];

  return (
    <div lang={lang} className="flex min-h-full flex-col">
      {/* ---------- Nav ---------- */}
      <header className="sticky top-0 z-40 border-b-2 border-line bg-bg/90 backdrop-blur">
        <nav className="relative mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <a href="#top" className="mr-auto font-display text-lg text-fg">
            {profile.handle}
            <span aria-hidden className="text-accent">_</span>
          </a>
          <ul className="hidden gap-5 font-mono text-sm text-muted lg:flex">
            {nav.map((n) => (
              <li key={n.href}>
                <a href={n.href} className="hover:text-fg">
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
          <a
            href={LANG_PATH[other]}
            hrefLang={other}
            aria-label={t.switchLangLabel}
            title={t.switchLangLabel}
            className="border-2 border-line px-2.5 py-1 font-mono text-sm text-fg hover:border-accent lg:ml-3"
          >
            {t.switchLang}
          </a>
          <ThemeToggle toDark={t.themeToDark} toLight={t.themeToLight} label={t.themeLabel} />
          <a
            href={`mailto:${profile.links.email}`}
            className="pixel-btn hidden border-2 border-accent bg-accent px-3 py-1 text-sm text-on-accent sm:inline-block"
          >
            {t.emailMe}
          </a>
          <div className="lg:hidden">
            <MobileNav items={nav} menu={t.menu} close={t.close} />
          </div>
        </nav>
      </header>

      <main id="top" className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        {/* ---------- Hero: intro + chat ---------- */}
        <section className="grid items-center gap-10 py-12 lg:grid-cols-[1fr_1.15fr] lg:gap-12 lg:py-20">
          <div className="min-w-0 space-y-6">
            <h1
              className="anim-pixel-wipe font-display text-6xl leading-none font-bold text-fg sm:text-7xl"
            >
              {profile.name}
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-fg">{profile.tagline[lang]}</p>
            <p className="flex items-center gap-3 text-sm text-fg">
              <span aria-hidden className="size-3 shrink-0 bg-accent" />
              {profile.status[lang]}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <a
                href={profile.links.cv}
                download="Eklim-Sek-Resume.pdf"
                className="pixel-btn border-2 border-accent bg-accent px-4 py-2 text-sm font-medium text-on-accent"
              >
                {t.downloadCv}
              </a>
              <a href={profile.links.github} className="font-mono text-sm text-link underline-offset-4 hover:underline">
                GitHub
              </a>
              <a href={profile.links.linkedin} className="font-mono text-sm text-link underline-offset-4 hover:underline">
                LinkedIn
              </a>
            </div>
            <p className="text-sm text-muted">{profile.location[lang]}</p>
          </div>

          <ChatTerminal t={t.chat} />
        </section>

        {/* ---------- Projects ---------- */}
        <section aria-labelledby="projects" className="border-t-2 border-line py-16">
          <SectionHeading id="projects">{t.nav.projects}</SectionHeading>
          <ul className="mt-8 divide-y-2 divide-line border-y-2 border-line">
            {profile.projects.map((p) => (
              <li
                key={p.id}
                id={`project-${p.id}`}
                className="grid gap-3 py-6 target:bg-panel md:grid-cols-[5rem_1fr_16rem] md:gap-6"
              >
                <p className="font-mono text-sm text-muted">{p.year ?? ""}</p>
                <div className="space-y-2">
                  <h3 className="text-xl font-semibold text-fg">{p.name[lang]}</h3>
                  <p className="max-w-prose leading-relaxed text-fg/85">{p.summary[lang]}</p>
                  <p className="flex gap-5 pt-1 font-mono text-sm">
                    {p.code && (
                      <a href={p.code} className="text-link underline underline-offset-4 hover:text-fg">
                        {t.viewCode}
                      </a>
                    )}
                    {p.demo && (
                      <a href={p.demo} className="text-link underline underline-offset-4 hover:text-fg">
                        {t.liveDemo}
                      </a>
                    )}
                  </p>
                </div>
                <ul className="flex flex-wrap content-start gap-2 md:justify-end">
                  {p.stack.map((s) => (
                    <li key={s} className="border-2 border-line bg-panel px-2 py-0.5 font-mono text-xs text-link">
                      {s}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------- Experience (timeline, most recent first) ---------- */}
        {profile.experience.length > 0 && (
        <section aria-labelledby="experience" className="border-t-2 border-line py-16">
          <SectionHeading id="experience">{t.nav.experience}</SectionHeading>
          <ol className="mt-8 space-y-10 border-l-2 border-line pl-8">
            {profile.experience.map((e) => (
              <li key={e.id} id={`job-${e.id}`} className="relative target:bg-panel">
                <span aria-hidden className="absolute top-1.5 -left-[39px] size-4 border-2 border-bg bg-accent" />
                <p className="font-mono text-sm text-muted">{e.period[lang]}</p>
                <h3 className="mt-1 text-xl font-semibold text-fg">
                  {e.role[lang]}{" "}
                  <span className="font-normal text-fg/70">
                    {t.at} {e.org}
                  </span>
                </h3>
                <ul className="mt-3 max-w-prose space-y-1.5 text-fg/85">
                  {e.points[lang].map((pt) => (
                    <li key={pt} className="flex gap-3">
                      <Bullet />
                      {pt}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
        )}

        {/* ---------- Skills (as a code file, always dark) ---------- */}
        <section aria-labelledby="skills" className="border-t-2 border-line py-16">
          <SectionHeading id="skills">{t.nav.skills}</SectionHeading>
          <div className="mt-8 grid gap-10">
            <figure data-theme="dark" className="pixel-shadow min-w-0">
              <div className="border-2 border-line bg-panel">
                <figcaption className="border-b-2 border-line px-4 py-2 font-mono text-xs text-muted">
                  skills.ts
                </figcaption>
                <pre lang="en" className="overflow-x-auto p-4 font-mono text-sm leading-7 text-fg">
                  <code>
                    <span className="text-accent">export const</span> <span className="text-fg">skills</span> ={" "}
                    {"{\n"}
                    {Object.entries(profile.skills).map(([group, items]) => (
                      <span key={group}>
                        {"  "}
                        <span className="text-fg">{group}</span>: [
                        {items.map((item, i) => (
                          <span key={item}>
                            <span className="text-link">&quot;{item}&quot;</span>
                            {i < items.length - 1 ? ", " : ""}
                          </span>
                        ))}
                        ],{"\n"}
                      </span>
                    ))}
                    {"};"}
                  </code>
                </pre>
              </div>
            </figure>
            <div className="max-w-prose space-y-4">
              {profile.languages && (
                <>
                  <h3 className="text-xl font-semibold text-fg">{t.languagesISpeak}</h3>
                  <p className="leading-relaxed text-fg/85">{profile.languages[lang]}</p>
                </>
              )}
              <p className="leading-relaxed text-muted">{t.skillsHint}</p>
            </div>
          </div>
        </section>

        {/* ---------- Education ---------- */}
        <section aria-labelledby="education" className="border-t-2 border-line py-16">
          <SectionHeading id="education">{t.nav.education}</SectionHeading>
          <div className="mt-8 max-w-prose">
            <p className="font-mono text-sm text-muted">
              {t.expectedGraduation.replace("{year}", localNumber(profile.education.graduationYear, lang))}
            </p>
            <h3 className="mt-1 text-xl font-semibold text-fg">
              {profile.education.degree[lang]}{" "}
              <span className="font-normal text-fg/70">
                {t.at} {profile.education.school[lang]}
              </span>
            </h3>
            {profile.education.coursework.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-fg/85">
                <li className="flex gap-3">
                  <Bullet />
                  {t.coursework}
                  {profile.education.coursework.join(", ")}
                </li>
              </ul>
            )}
          </div>
        </section>

        {/* ---------- How the assistant works ---------- */}
        <section aria-labelledby="how-it-works" className="border-t-2 border-line py-16">
          <SectionHeading id="how-it-works">{t.nav.how}</SectionHeading>
          <p className="mt-3 max-w-prose leading-relaxed text-fg/85">{t.howIntro}</p>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {t.pipeline.map((step, i) => (
              <li key={step.title} className="flex flex-col border-2 border-line bg-panel p-4">
                <p className="flex items-center gap-2 font-display text-lg text-fg">
                  <span className="bg-accent px-1.5 text-sm text-on-accent">{i + 1}</span>
                  {step.title}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-fg/85">{step.plain}</p>
                <p lang="en" className="mt-auto pt-3 font-mono text-xs text-muted">
                  {step.tech}
                </p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      {/* ---------- Contact ---------- */}
      <footer className="mt-8 border-t-2 border-line bg-panel">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-14 sm:px-6 md:flex-row md:items-end md:justify-between">
          <div className="space-y-3">
            <SectionHeading id="contact">{t.nav.contact}</SectionHeading>
            <p className="max-w-md leading-relaxed text-fg/85">{t.contactText}</p>
          </div>
          <div className="flex flex-wrap gap-4">
            <a
              href={`mailto:${profile.links.email}`}
              className="pixel-btn border-2 border-accent bg-accent px-4 py-2 font-mono text-sm text-on-accent"
            >
              {profile.links.email}
            </a>
            <a href={profile.links.github} className="pixel-btn border-2 border-accent bg-bg px-4 py-2 font-mono text-sm text-fg">
              GitHub
            </a>
            <a href={profile.links.linkedin} className="pixel-btn border-2 border-accent bg-bg px-4 py-2 font-mono text-sm text-fg">
              LinkedIn
            </a>
          </div>
        </div>
        <p className="border-t-2 border-line px-4 py-4 text-center font-mono text-xs text-muted">{t.footerNote}</p>
      </footer>
    </div>
  );
}
