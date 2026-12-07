// Builds the static landing page in docs/ (served by GitHub Pages), using the app's drawings and wording.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { Eye, Mail, MessageCircle, Play, Sun } from "lucide-react";
import { Art, HeroArt } from "../src/components/illustrations";
import { STEPS } from "../src/components/how-it-works";
import { CategoryIcon } from "../src/components/icons";
import { APP_NAME, COMPANY_NAME, COMPANY_URL, SUPPORT_EMAIL, TAGLINE } from "../src/lib/config";
import { format, translate } from "../src/lib/i18n";
import { CATEGORIES } from "../prisma/seed/data";

const SITE = "https://odumacorp.github.io/hamasoko/";
const DEMO = "https://hamasoko-demo.onrender.com/signin";

// Wording that only this page uses.
const EXTRA: Record<string, string> = {
  "Opening soon": "Inafunguliwa hivi karibuni",
  "Try the demo": "Jaribu onyesho",
  "The demo uses made-up people and items, so don't enter real details. It can take a minute to start.": "Onyesho linatumia watu na bidhaa za kubuni, kwa hivyo usiweke taarifa zako halisi. Huenda ikachukua dakika moja kuanza.",
  "Tell me when it opens": "Nijulishe itakapofunguliwa",
  "{app} is not open yet. Send us a message and we will tell you when it is.": "{app} bado haijafunguliwa. Tutumie ujumbe na tutakujulisha itakapofunguliwa.",
  "See how it works": "Ona jinsi inavyofanya kazi",
  "What you can sell": "Unachoweza kuuza",
};

const FAQ = [
  ["Does it cost anything?", "Posting and browsing are free. You pay the seller directly, in cash or by M-Pesa, when you collect."],
  ["Who can see my phone number?", "Nobody, until the seller chooses a buyer. Then only the two of you see each other's number."],
  ["Who can see where I live?", "Others see a circle of about 300 metres. The exact spot is shown only to the buyer you choose."],
  ["What if the buyer does not come?", "Tap \"Next buyer\" and the next person in line is told straight away."],
  ["I don't have a smartphone. Can I still sell?", "Yes. An Oduma Corp agent can post for you, and you get messages by SMS."],
];

const SAFETY = [
  [Sun, "Meet in daylight", "Collect during the day and bring a friend if you can."],
  [Eye, "Inspect before paying", "Check the item works. Never send a deposit to someone you haven't met."],
  [MessageCircle, "Keep chats in the app", "We can only help with a problem if we can see what was agreed."],
] as const;

function Page({ locale }: { locale: "en" | "sw" }) {
  const t = (key: string) => (locale === "sw" && EXTRA[key] ? format(EXTRA[key]) : translate(locale, key));
  const contact = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`${APP_NAME}: ${t("Tell me when it opens")}`)}`;
  return (
    <div lang={locale} data-lang={locale} hidden={locale !== "en"}>
      <main>
        <section className="hero">
          <div>
            <p className="badge">{t("Opening soon")}</p>
            <h1>{t(TAGLINE)}</h1>
            <p className="lead">{t("Find good second-hand items from neighbours who are moving.")}</p>
            <p className="actions">
              <a className="btn accent" href={DEMO}><Play aria-hidden /> {t("Try the demo")}</a>
              <a className="btn quiet" href={contact}><Mail aria-hidden /> {t("Tell me when it opens")}</a>
              <a className="btn quiet" href={`#how-${locale}`}>{t("See how it works")}</a>
            </p>
            <p className="muted small">{t("The demo uses made-up people and items, so don't enter real details. It can take a minute to start.")}</p>
            <p className="muted small">{t("{app} is not open yet. Send us a message and we will tell you when it is.")}</p>
          </div>
          <HeroArt label={t("A person with moving boxes hands a chair to a neighbour")} />
        </section>

        <section id={`how-${locale}`}>
          <h2>{t("How it works")}</h2>
          <div className="tabs">
            <input type="radio" name={`side-${locale}`} id={`seller-${locale}`} className="pick-seller" defaultChecked />
            <label htmlFor={`seller-${locale}`}>{t("I'm selling")}</label>
            <input type="radio" name={`side-${locale}`} id={`buyer-${locale}`} className="pick-buyer" />
            <label htmlFor={`buyer-${locale}`}>{t("I'm buying")}</label>
            {(["seller", "buyer"] as const).map((side) => (
              <ol key={side} className={`steps ${side}`}>
                {STEPS[side].map((s, i) => (
                  <li key={s.text} className="card">
                    <Art name={s.art} className="art" />
                    <p><span className="num">{i + 1}</span> {t(s.text)}</p>
                  </li>
                ))}
              </ol>
            ))}
          </div>
        </section>

        <section>
          <h2>{t("What you can sell")}</h2>
          <ul className="categories">
            {CATEGORIES.map(([slug, name, nameSw, icon, tint]) => (
              <li key={slug} style={{ background: tint }}><CategoryIcon name={icon} size={30} /> {locale === "sw" ? nameSw : name}</li>
            ))}
          </ul>
        </section>

        <section>
          <h2>{t("Stay safe")}</h2>
          <div className="three">
            {SAFETY.map(([Icon, title, text]) => (
              <div key={title} className="card pad"><Icon className="teal" aria-hidden /><h3>{t(title)}</h3><p className="muted">{t(text)}</p></div>
            ))}
          </div>
        </section>

        <section>
          <h2>{t("Questions people ask")}</h2>
          {FAQ.map(([q, a]) => (
            <details key={q} className="card"><summary>{t(q)}</summary><p className="muted">{t(a)}</p></details>
          ))}
        </section>
      </main>
      <footer>
        <p>{t("A product of")} <a href={COMPANY_URL}>{COMPANY_NAME}</a></p>
        <p><a href={contact}>{t("Contact")}: {SUPPORT_EMAIL}</a></p>
      </footer>
    </div>
  );
}

const CSS = `
*{box-sizing:border-box}[hidden]{display:none!important}
html{scroll-behavior:smooth}
body{margin:0;background:#FAFAF7;color:#1F2A2E;font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:#19625C}:focus-visible{outline:3px solid #1F7A72;outline-offset:2px}
header{background:#fff;border-bottom:1px solid #E3E6E1}
header div{max-width:68rem;margin:auto;padding:.5rem 1rem;display:flex;justify-content:space-between;align-items:center;gap:1rem}
.logo{display:flex;align-items:center;gap:.6rem;font-weight:700;font-size:1.15rem;line-height:1.1}.logo small{display:block;font-size:.7rem;font-weight:500;color:#55656B}
button{font:inherit;font-weight:600;min-height:48px;min-width:48px;padding:0 .9rem;border:1px solid #E3E6E1;border-radius:.75rem;background:#fff;color:inherit;cursor:pointer}
main{max-width:68rem;margin:auto;padding:1.5rem 1rem;display:grid;grid-template-columns:minmax(0,1fr);gap:3rem}
h1{font-size:clamp(2rem,6vw,3rem);line-height:1.15;margin:.5rem 0}h2{font-size:1.4rem;margin:0 0 .8rem}h3{margin:.5rem 0 .2rem;font-size:1.05rem}
.hero{display:grid;grid-template-columns:minmax(0,1fr);gap:1.5rem;align-items:center}.hero>svg{width:100%;height:auto}.btn svg{flex:none;width:20px;height:20px}
.lead{font-size:1.15rem;color:#55656B}.muted{color:#55656B}.small{font-size:.9rem}.teal{color:#19625C}
.badge{display:inline-block;margin:0;padding:.2rem .8rem;border-radius:99px;background:#FBE0D9;color:#A23921;font-weight:700;font-size:.85rem}
.actions{display:flex;flex-wrap:wrap;gap:.75rem}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;min-height:52px;padding:.5rem 1.25rem;border-radius:.75rem;font-weight:600;text-decoration:none;flex:1 1 auto}
.accent{background:#C2462B;color:#fff}.quiet{background:#fff;border:1px solid #E3E6E1;color:#1F2A2E}
.card{background:#fff;border:1px solid #E3E6E1;border-radius:1.125rem;box-shadow:0 6px 20px rgba(31,42,46,.07)}.pad{padding:1rem}
.tabs{display:flex;flex-wrap:wrap;gap:.5rem}.tabs>input{position:absolute;opacity:0}
.tabs>label{display:flex;align-items:center;min-height:48px;padding:0 1.2rem;border-radius:99px;border:2px solid #E3E6E1;background:#fff;font-weight:600;cursor:pointer}
.tabs>input:checked+label{border-color:#1F7A72;background:#D5EDEA}.tabs>input:focus-visible+label{outline:3px solid #1F7A72;outline-offset:2px}
.steps{display:none;grid-template-columns:minmax(0,1fr);gap:.75rem;list-style:none;margin:.5rem 0 0;padding:0;width:100%}
.pick-seller:checked~.steps.seller,.pick-buyer:checked~.steps.buyer{display:grid}
.steps li{display:flex;align-items:center;gap:1rem;padding:1rem}.steps .art{width:7rem;height:5rem;flex:none}.steps p{margin:0;font-weight:500}
.num{display:inline-flex;width:1.75rem;height:1.75rem;align-items:center;justify-content:center;border-radius:99px;background:#C2462B;color:#fff;font-size:.85rem;margin-right:.4rem}
.categories{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}
.categories li{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem;min-height:6rem;padding:.75rem;border-radius:1.125rem;text-align:center;font-weight:600}
.three{display:grid;grid-template-columns:minmax(0,1fr);gap:.75rem}
details{padding:0 1rem;margin-bottom:.75rem}summary{min-height:56px;display:flex;align-items:center;justify-content:space-between;gap:1rem;font-weight:600;cursor:pointer;list-style:none}
summary::after{content:"+";font-size:1.4rem;color:#19625C}details[open] summary::after{content:"–"}summary::-webkit-details-marker{display:none}
footer{background:#fff;border-top:1px solid #E3E6E1;padding:1.5rem 1rem;text-align:center;font-size:.9rem}footer a{display:inline-block;padding:.5rem}
@media(min-width:760px){.hero{grid-template-columns:repeat(2,minmax(0,1fr))}.btn{flex:0 0 auto}.steps,.three{grid-template-columns:repeat(3,minmax(0,1fr))}.steps li{flex-direction:column;text-align:center}.steps .art{width:100%;height:7rem}.categories{grid-template-columns:repeat(5,minmax(0,1fr))}}
`;

// Switches language and remembers the choice. Without scripts the page stays in English.
const SCRIPT = `
var button=document.getElementById("lang");
function show(l){document.querySelectorAll("[data-lang]").forEach(function(e){e.hidden=e.dataset.lang!==l});document.documentElement.lang=l;
button.textContent=l==="en"?"Kiswahili":"English";button.setAttribute("aria-label",l==="en"?"Badilisha kwa Kiswahili":"Switch to English");try{localStorage.setItem("hs_lang",l)}catch(e){}}
button.hidden=false;button.addEventListener("click",function(){show(document.documentElement.lang==="en"?"sw":"en")});
var saved;try{saved=localStorage.getItem("hs_lang")}catch(e){}show(saved==="sw"?"sw":"en");
`;

const description = `Sell what you won't carry when you move, and find good second-hand items from neighbours in Kenya. A product of ${COMPANY_NAME}.`;
const title = `${APP_NAME}: ${TAGLINE}`;

const html = "<!DOCTYPE html>" + renderToStaticMarkup(
  <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta name="theme-color" content="#1F7A72" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={SITE} />
      <meta property="og:image" content={`${SITE}icon-512.png`} />
      <link rel="icon" href="icon.svg" type="image/svg+xml" />
      <link rel="apple-touch-icon" href="apple-touch-icon.png" />
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
    </head>
    <body>
      <header>
        <div>
          <span className="logo">
            <img src="icon.svg" alt="" width={36} height={36} />
            <span>{APP_NAME}<small>{COMPANY_NAME}</small></span>
          </span>
          <button type="button" id="lang" hidden>Kiswahili</button>
        </div>
      </header>
      <Page locale="en" />
      <Page locale="sw" />
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </body>
  </html>,
);

mkdirSync("docs", { recursive: true });
writeFileSync("docs/index.html", html);
writeFileSync("docs/.nojekyll", "");
for (const file of ["icon.svg", "icon-512.png", "apple-touch-icon.png"]) copyFileSync(`public/icons/${file}`, `docs/${file}`);
console.log(`docs/index.html written (${Math.round(html.length / 1024)} KB)`);
