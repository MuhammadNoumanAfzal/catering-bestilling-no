import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  Mail,
  MapPin,
  Utensils,
} from "lucide-react";
import { COMPANY_EMAIL } from "../../../constants/companyContact";

const copy = {
  nb: {
    title: "Go Catering for bedrifter",
    eyebrow: "GODE MÅLTIDER. GODE MØTER.",
    intro:
      "Fra en liten møtelunsj til den store markeringen. Finn catering fra lokale leverandører, og samle alle rundt noe godt.",
    browse: "Utforsk catering",
    contact: "Snakk med oss",
    how: "Slik fungerer det",
    faq: "Spørsmål og svar",
    heroAlt: "Et utvalg retter og salater til et felles måltid",
    strip: [
      "Lokale leverandører",
      "Mat til små og store anledninger",
      "Velg dato og levering",
    ],
    reasons: "Mer tid til menneskene rundt bordet.",
    reasonsIntro:
      "Maten er en viktig del av dagen. Bestill den fra ett sted, enten dere samles på kontoret eller utenfor.",
    features: [
      [
        "01",
        "Velg mat",
        "Et godt møte starter med god mat.",
        "Utforsk buffeter, kaker, fingermat og cateringpakker laget for møter, feiringer og arrangementer.",
        "Se utvalget",
      ],
      [
        "02",
        "Hold oversikten",
        "Mindre administrasjon. Mer oversikt.",
        "Se bestillingene dine og finn fakturaene i kundeportalen. Har dere spesielle behov? Ta kontakt før bestilling.",
        "Opprett konto",
      ],
      [
        "03",
        "Få levert",
        "Planlegg måltidet. Vi hjelper deg videre.",
        "Velg leveringsdato, tidspunkt og antall gjester. Se tilgjengelige alternativer hos leverandøren, og finn maten som passer deres anledning.",
        "Finn leverandør",
      ],
    ],
    stepsTitle: "Fra plan til mat på bordet.",
    steps: [
      ["Finn din leverandør", "Søk etter catering der maten skal leveres."],
      [
        "Velg meny og gjester",
        "Finn rettene, sett datoen og legg inn antall personer.",
      ],
      [
        "Bestill og følg opp",
        "Send bestillingen og følg statusen i kundeportalen.",
      ],
    ],
    occasions: "En anledning til å samles.",
    occasionsIntro:
      "Gjør litt ekstra ut av hverdagen, eller finn maten til årets store øyeblikk.",
    cards: [
      ["Møter og konferanser", "Mat til en god arbeidsdag."],
      ["Feiringer og arrangementer", "Gi gjestene noe å glede seg til."],
      ["Buffet og fingermat", "Noe godt å dele rundt bordet."],
    ],
    faqTitle: "Greit å vite før du bestiller.",
    faqs: [
      [
        "Hvor tidlig bør jeg bestille?",
        "Bestillingsfristen varierer mellom leverandørene. Velg dato og leverandør for å se tilgjengelige leveringstider. Kontakt oss hvis dere planlegger et større arrangement.",
      ],
      [
        "Hvor mange personer kan jeg bestille til?",
        "Minimum antall gjester står på den enkelte menyen eller produktet. Sett inn ønsket antall når du bestiller.",
      ],
      [
        "Kan jeg endre antall gjester eller leveringsadresse?",
        "Åpne bestillingen i kundeportalen for å se tilgjengelige endringsvalg. Endringer kan kreve godkjenning fra leverandøren. Kontakt oss ved spørsmål eller hvis levering nærmer seg.",
      ],
      [
        "Hvordan finner jeg informasjon om allergener?",
        "Se allergeninformasjonen på menyen eller produktet. Avklar allergier og spesielle kostbehov med leverandøren før du bestiller.",
      ],
      [
        "Hvor finner jeg fakturaen min?",
        "Logg inn i kundeportalen og åpne Fakturaer. Ta kontakt hvis du trenger hjelp med faktura eller bedriftsopplysninger.",
      ],
      [
        "Hva gjør jeg hvis noe er galt med leveringen?",
        "Kontakt leverandøren eller Go Catering så snart som mulig med bestillingsnummeret og en beskrivelse av problemet.",
      ],
    ],
    closing: "Hva skal dere samles rundt?",
    closingText:
      "Finn neste møtelunsj, buffet eller festmåltid hos Go Catering.",
    footerLink: "Catering til bedrifter",
  },
  en: {
    title: "Go Catering for business",
    eyebrow: "GOOD FOOD. GREAT COMPANY.",
    intro:
      "From a small team lunch to your biggest celebration. Discover local caterers and bring everyone together over something delicious.",
    browse: "Explore catering",
    contact: "Talk to us",
    how: "How it works",
    faq: "Questions & answers",
    heroAlt: "A selection of dishes and salads for a shared meal",
    strip: [
      "Local caterers",
      "Food for every occasion",
      "Choose your delivery date",
    ],
    reasons: "More time for the people around your table.",
    reasonsIntro:
      "Food is an important part of the day. Order in one place, whether you are gathering at the office or somewhere new.",
    features: [
      [
        "01",
        "Choose your food",
        "Great meetings start with great food.",
        "Explore buffets, cakes, finger food and catering packages for meetings, celebrations and events.",
        "Browse the selection",
      ],
      [
        "02",
        "Stay organised",
        "Less administration. More clarity.",
        "View orders and find invoices in your customer portal. Have special requirements? Get in touch before ordering.",
        "Create an account",
      ],
      [
        "03",
        "Get it delivered",
        "Plan the meal. Make room for the moment.",
        "Choose a delivery date, time and guest count. Check your caterer's available options and find food that fits your occasion.",
        "Find a caterer",
      ],
    ],
    stepsTitle: "From the first plan to the first bite.",
    steps: [
      ["Find your caterer", "Browse catering where you need it delivered."],
      [
        "Choose food and guests",
        "Pick your menu, date and number of people.",
      ],
      [
        "Order and follow up",
        "Submit your order and follow its status in the customer portal.",
      ],
    ],
    occasions: "A reason to come together.",
    occasionsIntro:
      "Make more of the everyday, or find the food for your biggest moments.",
    cards: [
      ["Meetings & conferences", "Food for a productive working day."],
      [
        "Celebrations & events",
        "Give your guests something to look forward to.",
      ],
      ["Buffets & finger food", "Something delicious to share."],
    ],
    faqTitle: "A few things worth knowing.",
    faqs: [
      [
        "How far ahead should I order?",
        "Lead times vary by caterer. Select a date and caterer to see available delivery times. Contact us when planning a larger event.",
      ],
      [
        "How many people can I order for?",
        "Each menu or product lists its minimum guest count. Enter your preferred number of guests when ordering.",
      ],
      [
        "Can I change the guest count or delivery address?",
        "Open your order in the customer portal to see available change options. Changes may require the caterer's approval. Contact us with questions or when delivery is approaching.",
      ],
      [
        "Where can I find allergen information?",
        "Check the menu or product's allergen information. Confirm allergies and special dietary requirements with the caterer before ordering.",
      ],
      [
        "Where can I find my invoice?",
        "Sign in to the customer portal and open Invoices. Contact us for help with invoices or business details.",
      ],
      [
        "What if something is wrong with my delivery?",
        "Contact the caterer or Go Catering as soon as possible with your order number and a description of the issue.",
      ],
    ],
    closing: "What will bring your team together?",
    closingText:
      "Find your next team lunch, buffet or celebration with Go Catering.",
    footerLink: "Business catering",
  },
};

const ease = [0.22, 1, 0.36, 1];

const reveal = {
  hidden: { opacity: 0, y: 26 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, delay, ease },
  }),
};

export default function BusinessCateringPage() {
  const { i18n } = useTranslation();
  const c = copy[i18n.resolvedLanguage?.startsWith("en") ? "en" : "nb"];

  const [activeFeature, setActiveFeature] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);

  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const mainPhotoY = useTransform(scrollYProgress, [0, 1], [0, 44]);
  const insetPhotoY = useTransform(scrollYProgress, [0, 1], [0, -32]);

  useEffect(() => {
    const previous = document.title;
    document.title = c.title;
    return () => {
      document.title = previous;
    };
  }, [c.title]);

  const browse = "/browse/food-type";
  const featureIcons = [Utensils, ClipboardList, CalendarDays];
  const featureLinks = [browse, "/signup", "/vendors/featured"];

  return (
    <div className="min-w-0 overflow-x-clip bg-white text-[#1e1510] antialiased selection:bg-[#ffe3cf] selection:text-[#8f3812]">
      {/* Minimal Sticky Top Bar */}
      <nav
        aria-label={c.title}
        className="sticky top-0 z-40 border-b border-[#f0e6de] bg-white/90 backdrop-blur-lg"
      >
        <div className="mx-auto flex h-[74px] max-w-[1220px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            to="/"
            aria-label="Go Catering"
            className="relative block h-[46px] w-[118px] shrink-0 overflow-hidden cursor-pointer sm:h-[50px] sm:w-[130px]"
          >
            <img
              src="/home/logo%20(2).png"
              alt="Go Catering"
              width="180"
              height="160"
              className="absolute -left-[24px] -top-[48px] h-[156px] w-[176px] max-w-none object-contain"
            />
          </Link>

          <div className="hidden items-center gap-8 md:flex">
            <a
              href="#business-features"
              className="text-[13px] font-semibold text-[#5b4d45] transition hover:text-[#cf6e38] cursor-pointer"
            >
              {c.features[0][1]}
            </a>
            <a
              href="#business-how"
              className="text-[13px] font-semibold text-[#5b4d45] transition hover:text-[#cf6e38] cursor-pointer"
            >
              {c.how}
            </a>
            <a
              href="#business-occasions"
              className="text-[13px] font-semibold text-[#5b4d45] transition hover:text-[#cf6e38] cursor-pointer"
            >
              {c.occasions.split(".")[0]}
            </a>
            <a
              href="#business-faq"
              className="text-[13px] font-semibold text-[#5b4d45] transition hover:text-[#cf6e38] cursor-pointer"
            >
              {c.faq}
            </a>
          </div>

          <Link
            to="/contact"
            className="group inline-flex items-center gap-2 rounded-full bg-[#cf6e38] px-5 py-2.5 text-[13px] font-bold text-white shadow-[0_6px_18px_rgba(207,110,56,0.25)] transition hover:-translate-y-0.5 hover:bg-[#bc5c29] cursor-pointer"
          >
            <span>{c.contact}</span>
            <ArrowUpRight
              size={15}
              className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>
        </div>
      </nav>

      {/* Asymmetric Split Editorial Hero (Compact & Balanced) */}
      <section
        ref={heroRef}
        className="relative overflow-hidden bg-gradient-to-b from-[#fffaf6] via-[#fffdfb] to-white py-12 lg:py-16"
      >
        <div className="mx-auto grid max-w-[1220px] items-center gap-8 px-5 sm:px-8 lg:grid-cols-[1.12fr_0.88fr] lg:gap-12">
          {/* Left Copy */}
          <div>
            <motion.div
              variants={reveal}
              initial="hidden"
              animate="visible"
              custom={0}
              className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#edd8c8] bg-white px-3.5 py-1 shadow-2xs"
            >
              <span className="h-2 w-2 rounded-full bg-[#cf6e38]" />
              <span className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-[#b45322]">
                {c.eyebrow}
              </span>
            </motion.div>

            <motion.h1
              variants={reveal}
              initial="hidden"
              animate="visible"
              custom={0.08}
              className="text-balance text-[34px] font-black leading-[1.06] tracking-[-0.035em] text-[#1e1510] sm:text-[46px] lg:text-[52px]"
            >
              {c.title}
            </motion.h1>

            <motion.p
              variants={reveal}
              initial="hidden"
              animate="visible"
              custom={0.16}
              className="mt-4 max-w-[500px] text-[15px] leading-[1.7] text-[#66574f] sm:text-[16px]"
            >
              {c.intro}
            </motion.p>

            <motion.div
              variants={reveal}
              initial="hidden"
              animate="visible"
              custom={0.24}
              className="mt-6 flex flex-wrap items-center gap-3.5"
            >
              <Link
                to={browse}
                className="group inline-flex min-h-[46px] items-center justify-center gap-2.5 rounded-full bg-[#cf6e38] px-6 py-2.5 text-[13px] font-bold text-white shadow-[0_10px_24px_rgba(207,110,56,0.28)] transition hover:-translate-y-0.5 hover:bg-[#bc5c29] cursor-pointer"
              >
                <span>{c.browse}</span>
                <ArrowRight
                  size={16}
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </Link>

              <Link
                to="/contact"
                className="group inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[#e5d5c8] bg-white px-5 py-2.5 text-[13px] font-bold text-[#3d2d24] transition hover:border-[#cf6e38] hover:text-[#cf6e38] cursor-pointer"
              >
                <span>{c.contact}</span>
                <ArrowUpRight
                  size={15}
                  className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </Link>
            </motion.div>

            {/* Clean Typographic Promises Row */}
            <motion.div
              variants={reveal}
              initial="hidden"
              animate="visible"
              custom={0.32}
              className="mt-7 flex flex-wrap gap-x-6 gap-y-2.5 border-t border-[#efe4db] pt-5"
            >
              {c.strip.map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 text-[12px] font-semibold text-[#4a3b33]"
                >
                  <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#fff0e5] text-[#cf6e38]">
                    <Check size={11} strokeWidth={3} />
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Right Layered Parallax Photo Collage (Compact) */}
          <div className="relative mx-auto w-full max-w-[460px] lg:mx-0">
            <motion.div
              style={{ y: mainPhotoY }}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.9, ease }}
              className="relative h-[280px] overflow-hidden rounded-[24px] border border-[#eddcd0] bg-[#fff5ed] shadow-[0_20px_48px_rgba(48,30,18,0.1)] sm:h-[340px]"
            >
              <img
                src="/home/bg-image.webp"
                alt={c.heroAlt}
                fetchPriority="high"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1e1510]/30 via-transparent to-transparent" />
            </motion.div>

            {/* Top-right floating location pill */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7, delay: 0.35, ease }}
              className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/95 px-3.5 py-1.5 text-[11px] font-bold text-[#2b1f18] shadow-[0_8px_20px_rgba(0,0,0,0.1)] backdrop-blur-md sm:-right-3 sm:top-4"
            >
              <MapPin size={13} className="text-[#cf6e38]" />
              <span>Norge · Norway</span>
            </motion.div>

            {/* Bottom-left floating secondary photo card */}
            <motion.div
              style={{ y: insetPhotoY }}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4, ease }}
              className="absolute -bottom-4 -left-3 hidden w-[165px] overflow-hidden rounded-[16px] border-3 border-white bg-white shadow-[0_14px_32px_rgba(48,30,18,0.14)] sm:block"
            >
              <img
                src="/home/hero3.webp"
                alt={c.cards[1][0]}
                className="h-[88px] w-full object-cover"
              />
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-[11px] font-bold text-[#2b1f18]">
                  {c.features[0][1]}
                </span>
                <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#fff0e5] text-[#cf6e38]">
                  <Utensils size={10} />
                </span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Interactive Feature Tabs + Visual Stage */}
      <section
        id="business-features"
        className="mx-auto max-w-[1220px] px-5 py-12 sm:px-8 lg:py-16"
      >
        <motion.header
          variants={reveal}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          className="mb-8 flex flex-col justify-between gap-4 lg:mb-10 lg:flex-row lg:items-end"
        >
          <div className="max-w-[560px]">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf6e38]">
              GO CATERING
            </p>
            <h2 className="mt-2 text-balance text-[28px] font-black leading-[1.14] tracking-[-0.03em] text-[#1e1510] sm:text-[36px]">
              {c.reasons}
            </h2>
          </div>
          <p className="max-w-[400px] text-[14px] leading-[1.7] text-[#66574f]">
            {c.reasonsIntro}
          </p>
        </motion.header>

        <div className="grid items-stretch gap-5 rounded-[24px] border border-[#efe3da] bg-[#faf7f4] p-4 sm:p-5 lg:grid-cols-[0.95fr_1.05fr] lg:gap-6 lg:p-6">
          {/* Left Interactive Selector List */}
          <div className="flex flex-col justify-center gap-3">
            {c.features.map(([number, label, title, text, action], index) => {
              const Icon = featureIcons[index];
              const isActive = activeFeature === index;
              return (
                <button
                  key={number}
                  type="button"
                  onClick={() => setActiveFeature(index)}
                  className={`relative w-full rounded-[20px] p-5 text-left transition-all duration-300 cursor-pointer sm:p-6 ${
                    isActive
                      ? "bg-white shadow-[0_14px_34px_rgba(48,30,18,0.08)]"
                      : "bg-transparent hover:bg-white/60"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeFeatureBar"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute bottom-5 left-0 top-5 w-1 rounded-r-full bg-[#cf6e38]"
                    />
                  )}

                  <div className="flex items-start gap-4">
                    <span
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 ${
                        isActive
                          ? "bg-[#cf6e38] text-white"
                          : "bg-[#fff0e5] text-[#cf6e38]"
                      }`}
                    >
                      <Icon size={18} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#cf6e38]">
                        <span>{number}</span>
                        <span>·</span>
                        <span>{label}</span>
                      </div>
                      <h3 className="mt-1.5 text-[19px] font-extrabold leading-snug text-[#1e1510]">
                        {title}
                      </h3>

                      <AnimatePresence initial={false}>
                        {isActive && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.3, ease }}
                            className="overflow-hidden"
                          >
                            <p className="mt-2.5 text-[14px] leading-[1.75] text-[#66574f]">
                              {text}
                            </p>
                            <Link
                              to={featureLinks[index]}
                              onClick={(e) => e.stopPropagation()}
                              className="group/link mt-4 inline-flex items-center gap-2 text-[13px] font-extrabold text-[#cf6e38] hover:text-[#b45322] cursor-pointer"
                            >
                              <span>{action}</span>
                              <ArrowRight
                                size={15}
                                className="transition-transform group-hover/link:translate-x-1"
                              />
                            </Link>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Animated Visual Stage (Compact) */}
          <div className="relative h-[280px] overflow-hidden rounded-[18px] border border-[#ebd9cc] bg-white shadow-[0_10px_28px_rgba(48,30,18,0.05)] sm:h-[330px] lg:h-[340px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeFeature}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.38, ease }}
                className="h-full w-full"
              >
                {activeFeature !== 1 ? (
                  <div className="relative h-full w-full">
                    <img
                      src={
                        activeFeature === 0
                          ? "/home/bg-image.webp"
                          : "/home/hero3.webp"
                      }
                      alt={c.features[activeFeature][1]}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1e1510]/65 via-transparent to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 rounded-[14px] border border-white/25 bg-white/92 px-4 py-3 backdrop-blur-md">
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#cf6e38]">
                          {c.features[activeFeature][0]} ·{" "}
                          {c.features[activeFeature][1]}
                        </p>
                        <p className="text-[13px] font-bold text-[#1e1510]">
                          {c.features[activeFeature][2]}
                        </p>
                      </div>
                      <Link
                        to={featureLinks[activeFeature]}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#cf6e38] text-white transition hover:bg-[#b85624] cursor-pointer"
                        aria-label={c.features[activeFeature][4]}
                      >
                        <ArrowUpRight size={16} />
                      </Link>
                    </div>
                  </div>
                ) : (
                  /* Clean Portal & Invoice Preview Stage */
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#fff5ed] via-[#fffbf7] to-[#ffece0] p-5 sm:p-7">
                    <div className="w-full max-w-[360px] rounded-[18px] border border-[#ebd7c8] bg-white p-5 shadow-[0_18px_40px_rgba(199,95,46,0.12)]">
                      <div className="flex items-center justify-between border-b border-[#f3e6dc] pb-4">
                        <span className="relative block h-[34px] w-[96px] overflow-hidden">
                          <img
                            src="/home/logo%20(2).png"
                            alt=""
                            className="absolute -left-[18px] -top-[36px] h-[116px] w-[132px] max-w-none object-contain"
                          />
                        </span>
                        <span className="rounded-full bg-[#eef8f1] px-3 py-1 text-[11px] font-bold text-[#287946]">
                          Portal
                        </span>
                      </div>

                      <div className="mt-5 space-y-3">
                        <div className="flex items-center gap-3 rounded-[14px] border border-[#f2e4d9] bg-[#fffaf6] px-4 py-3.5 text-[13px] font-bold text-[#2c201b]">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff0e4] text-[#cf6e38]">
                            <Utensils size={15} />
                          </span>
                          <span className="flex-1 truncate">
                            {c.steps[1][0]}
                          </span>
                          <Check size={16} className="text-[#287946]" />
                        </div>

                        <div className="flex items-center gap-3 rounded-[14px] border border-[#f2e4d9] bg-[#fffaf6] px-4 py-3.5 text-[13px] font-bold text-[#2c201b]">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff0e4] text-[#cf6e38]">
                            <CalendarDays size={15} />
                          </span>
                          <span className="flex-1 truncate">
                            {c.features[2][1]}
                          </span>
                          <Check size={16} className="text-[#287946]" />
                        </div>
                      </div>

                      <Link
                        to="/signup"
                        className="mt-5 flex items-center justify-between rounded-[12px] bg-[#fff4ec] px-4 py-3 text-[12px] font-extrabold text-[#cf6e38] transition hover:bg-[#ffe8d7] cursor-pointer"
                      >
                        <span>{c.steps[2][0]}</span>
                        <ArrowUpRight size={16} />
                      </Link>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* Architectural Horizontal "How It Works" Section */}
      <section
        id="business-how"
        className="border-y border-[#f0e2d6] bg-[#fffaf5] py-12 lg:py-16"
      >
        <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
          <motion.header
            variants={reveal}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            className="mx-auto mb-8 max-w-[560px] text-center lg:mb-10"
          >
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf6e38]">
              {c.how}
            </p>
            <h2 className="mt-2 text-balance text-[28px] font-black leading-[1.14] tracking-[-0.03em] text-[#1e1510] sm:text-[36px]">
              {c.stepsTitle}
            </h2>
          </motion.header>

          <div className="relative">
            {/* Subtle connecting line on desktop */}
            <div className="pointer-events-none absolute left-[16%] right-[16%] top-10 hidden h-[2px] bg-gradient-to-r from-[#efc5b1] via-[#cf6e38] to-[#efc5b1] md:block" />

            <ol className="grid gap-5 md:grid-cols-3 lg:gap-6">
              {c.steps.map(([title, text], index) => (
                <motion.li
                  key={title}
                  variants={reveal}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.2 }}
                  custom={index * 0.12}
                  className="group relative rounded-[20px] border border-[#ecdacb] bg-white p-6 shadow-[0_6px_20px_rgba(48,30,18,0.04)] transition duration-300 hover:-translate-y-1 hover:border-[#cf6e38]"
                >
                  <span className="relative z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#efc5b1] bg-[#fff5ed] text-[13px] font-black text-[#cf6e38] transition duration-300 group-hover:border-[#cf6e38] group-hover:bg-[#cf6e38] group-hover:text-white">
                    0{index + 1}
                  </span>
                  <h3 className="mt-4 text-[18px] font-extrabold text-[#1e1510]">
                    {title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-[1.7] text-[#66574f]">
                    {text}
                  </p>
                </motion.li>
              ))}
            </ol>
          </div>

          <div className="mt-8 text-center">
            <Link
              to={browse}
              className="group inline-flex min-h-[46px] items-center justify-center gap-2.5 rounded-full bg-[#cf6e38] px-6 py-2.5 text-[13px] font-bold text-white shadow-[0_8px_20px_rgba(207,110,56,0.24)] transition hover:-translate-y-0.5 hover:bg-[#bc5c29] cursor-pointer"
            >
              <span>{c.browse}</span>
              <ArrowRight
                size={16}
                className="transition-transform duration-200 group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* Asymmetric Bento Occasions Grid */}
      <section
        id="business-occasions"
        className="mx-auto max-w-[1220px] px-5 py-12 sm:px-8 lg:py-16"
      >
        <motion.header
          variants={reveal}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          className="mb-8 flex flex-col justify-between gap-4 lg:mb-10 lg:flex-row lg:items-end"
        >
          <div className="max-w-[520px]">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf6e38]">
              GO CATERING
            </p>
            <h2 className="mt-2 text-balance text-[28px] font-black leading-[1.14] tracking-[-0.03em] text-[#1e1510] sm:text-[36px]">
              {c.occasions}
            </h2>
          </div>
          <p className="max-w-[380px] text-[14px] leading-[1.7] text-[#66574f]">
            {c.occasionsIntro}
          </p>
        </motion.header>

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Primary Large Bento Card (Compact) */}
          <motion.div
            variants={reveal}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            className="lg:col-span-7"
          >
            <Link
              to="/browse/occasion"
              className="group relative flex h-[240px] flex-col justify-end overflow-hidden rounded-[20px] border border-[#ecdacb] bg-[#2a1912] p-6 cursor-pointer sm:h-[336px]"
            >
              <img
                src="/home/bg-image.webp"
                alt={c.cards[0][0]}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1a0f0a]/90 via-[#1a0f0a]/30 to-transparent" />
              <div className="relative z-10 flex items-end justify-between gap-4 text-white">
                <div>
                  <span className="inline-block rounded-full bg-[#cf6e38] px-2.5 py-0.5 text-[10px] font-extrabold">
                    01
                  </span>
                  <h3 className="mt-2 text-[22px] font-extrabold leading-tight sm:text-[26px]">
                    {c.cards[0][0]}
                  </h3>
                  <p className="mt-1.5 max-w-[340px] text-[13px] text-white/85">
                    {c.cards[0][1]}
                  </p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/15 backdrop-blur-md transition duration-300 group-hover:border-[#cf6e38] group-hover:bg-[#cf6e38]">
                  <ArrowUpRight size={18} />
                </span>
              </div>
            </Link>
          </motion.div>

          {/* Right 2 Stacked Bento Cards (Compact) */}
          <div className="grid gap-4 lg:col-span-5">
            {c.cards.slice(1).map(([title, text], idx) => {
              const cardIndex = idx + 1;
              return (
                <motion.div
                  key={title}
                  variants={reveal}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.2 }}
                  custom={(idx + 1) * 0.1}
                >
                  <Link
                    to={cardIndex === 2 ? browse : "/browse/occasion"}
                    className="group relative flex h-[160px] flex-col justify-end overflow-hidden rounded-[20px] border border-[#ecdacb] bg-[#2a1912] p-5 cursor-pointer"
                  >
                    <img
                      src={
                        cardIndex === 1
                          ? "/home/hero3.webp"
                          : "/home/bg-image.webp"
                      }
                      alt={title}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1a0f0a]/90 via-[#1a0f0a]/35 to-transparent" />
                    <div className="relative z-10 flex items-end justify-between gap-3 text-white">
                      <div>
                        <span className="inline-block rounded-full bg-[#cf6e38] px-2 py-0.5 text-[10px] font-extrabold">
                          0{cardIndex + 1}
                        </span>
                        <h3 className="mt-1.5 text-[18px] font-extrabold leading-tight">
                          {title}
                        </h3>
                        <p className="mt-1 text-[12px] text-white/85">{text}</p>
                      </div>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/15 backdrop-blur-md transition duration-300 group-hover:border-[#cf6e38] group-hover:bg-[#cf6e38]">
                        <ArrowUpRight size={16} />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Clean Hairline FAQ Accordion */}
      <section
        id="business-faq"
        className="border-t border-[#f0e4da] bg-[#faf7f4] py-12 lg:py-16"
      >
        <div className="mx-auto grid max-w-[1220px] items-start gap-10 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <motion.header
            variants={reveal}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            className="lg:sticky lg:top-[96px]"
          >
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf6e38]">
              {c.faq}
            </p>
            <h2 className="mt-2 text-balance text-[28px] font-black leading-[1.14] tracking-[-0.03em] text-[#1e1510] sm:text-[34px]">
              {c.faqTitle}
            </h2>
            <a
              href={`mailto:${COMPANY_EMAIL}`}
              className="group mt-5 inline-flex items-center gap-2 rounded-full border border-[#e5d5c8] bg-white px-4.5 py-2.5 text-[13px] font-bold text-[#cf6e38] transition hover:border-[#cf6e38] hover:bg-[#fff9f5] cursor-pointer"
            >
              <Mail size={15} />
              <span>{COMPANY_EMAIL}</span>
              <ArrowUpRight
                size={15}
                className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </a>
          </motion.header>

          <div className="divide-y divide-[#e8dcd2] border-y border-[#e8dcd2]">
            {c.faqs.map(([question, answer], idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={question}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left text-[14px] font-bold text-[#1e1510] transition hover:text-[#cf6e38] cursor-pointer sm:text-[15px]"
                  >
                    <span>{question}</span>
                    <ChevronDown
                      size={17}
                      className={`shrink-0 text-[#cf6e38] transition-transform duration-300 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease }}
                        className="overflow-hidden"
                      >
                        <p className="pb-4 pr-6 text-[13px] leading-[1.75] text-[#66574f]">
                          {answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bold GoCatering Terracotta Closing CTA */}
      <section className="bg-white px-5 py-12 sm:px-8 lg:py-16">
        <motion.div
          variants={reveal}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          className="relative mx-auto max-w-[1220px] overflow-hidden rounded-[24px] bg-gradient-to-br from-[#cf6e38] via-[#c75f2e] to-[#b24d21] px-6 py-10 text-white shadow-[0_20px_48px_rgba(199,95,46,0.24)] sm:px-12 lg:py-12"
        >
          <div className="relative z-10 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-[540px]">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#ffd9bf]">
                GO CATERING
              </p>
              <h2 className="mt-2 text-balance text-[28px] font-black leading-[1.14] tracking-[-0.03em] text-white sm:text-[36px]">
                {c.closing}
              </h2>
              <p className="mt-2 text-[14px] leading-[1.7] text-white/90 sm:text-[15px]">
                {c.closingText}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={browse}
                className="group inline-flex min-h-[46px] items-center justify-center gap-2.5 rounded-full bg-white px-6 py-2.5 text-[13px] font-extrabold text-[#b85223] shadow-md transition hover:-translate-y-0.5 hover:bg-[#fff8f3] cursor-pointer"
              >
                <span>{c.browse}</span>
                <ArrowRight
                  size={16}
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </Link>

              <a
                href={`mailto:${COMPANY_EMAIL}`}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-white/35 bg-white/10 px-5 py-2.5 text-[13px] font-bold text-white backdrop-blur-sm transition hover:bg-white/20 cursor-pointer"
              >
                <Mail size={15} />
                <span>{COMPANY_EMAIL}</span>
              </a>
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
