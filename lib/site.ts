export const site = {
  name: "Techwired Solutions",
  domain: "techwiredsolutions.com.np",
  email: "hello@techwiredsolutions.com.np",
  github: "https://github.com/techwired-solutions",
  founder: "Sudip Parajuli",
  tagline: "We build and run our own products.",
};

export type Product = {
  name: string;
  tag: string;
  blurb: string;
  forWhom: string;
  why: string;
  href: string;
  hrefLabel: string;
  shot: string;
  aura: string;
  status?: string;
  cta?: string;
};

export const products: Product[] = [
  {
    name: "Linkypot",
    tag: "Digital business cards",
    blurb:
      "One QR code that replaces every link a business hands a customer — menu, reviews, contact, socials, Wi-Fi. Works on any phone, no app to install.",
    forWhom:
      "Cafés, salons, clinics, shops — any small business with a counter and a wall covered in QR codes.",
    why: "Owners were printing five different codes and taping them up. Linkypot is one code, one page, editable from your phone — so the code on the wall never goes stale.",
    href: "https://linkypot.com",
    hrefLabel: "linkypot.com",
    shot: "/images/work/linkypot.jpg",
    aura: "/journey/auras/linkypot.jpg",
  },
  {
    name: "Krisearch",
    tag: "Agriculture community",
    blurb:
      "A knowledge and community platform for Nepali farmers — crop information, practical tools, market data and conversations about farming.",
    forWhom:
      "Smallholder farmers across Nepal, and the extension workers and agronomists who support them.",
    why: "Good crop advice was trapped in Facebook groups and paid consultants. Krisearch puts it in one place, in Nepali, answered by people who work the land.",
    href: "https://krisearch.vercel.app",
    hrefLabel: "krisearch.vercel.app",
    shot: "/images/work/krisearch.jpg",
    aura: "/journey/auras/krisearch.jpg",
  },
  {
    name: "Gharbari",
    tag: "Real estate, without the noise",
    blurb:
      "A neighborly way to connect buyers, renters, and owners — post what you're looking for, or the place you have, without the noise of listing portals.",
    forWhom:
      "Anyone renting, buying, or letting a home — especially people priced out of the big listing sites.",
    why: "Listing portals reward whoever pays for placement. Gharbari just connects the person looking with the person who has it, and stays out of the way.",
    href: "https://gharbarnepal.vercel.app",
    hrefLabel: "gharbarnepal.vercel.app",
    shot: "/images/work/gharbari.jpg",
    aura: "/journey/auras/gharbari.jpg",
  },
  {
    name: "Gym Engine",
    tag: "Fitness & gym operations",
    blurb: "Explore food, movement and personal plans in one place. A connected workspace helps independent gyms manage members, attendance and payments.",
    forWhom: "People building everyday fitness habits, and the gyms that support them.",
    why: "Personal progress and gym operations deserve tools that fit everyday life in Nepal.",
    href: "https://gym-engine.vercel.app/",
    hrefLabel: "gym-engine.vercel.app",
    shot: "/images/work/gym-engine.png",
    aura: "/journey/auras/krisearch.jpg",
    status: "Web app available",
    cta: "Explore Gym Engine",
  },
  {
    name: "Dashain Cards",
    tag: "Nepali games, together",
    blurb: "Seven Nepali card games, offline bot tables, friends rooms and scorekeepers. Bring a little of the Dashain table to your browser.",
    forWhom: "Friends and families who love Nepali card games, wherever they are.",
    why: "The familiar games and house rules of a Nepali card table should travel with you.",
    href: "https://www.techwiredsolutions.com.np/dashaincards",
    hrefLabel: "techwiredsolutions.com.np/dashaincards",
    shot: "/images/work/dashain-cards.png",
    aura: "/journey/auras/linkypot.jpg",
    status: "Web app available · Android coming soon",
    cta: "Play the web app",
  },
  {
    name: "Staywired",
    tag: "Hospitality, connected",
    blurb: "A hospitality workspace that brings reservations, front desk, rooms, housekeeping and billing together. Explore the public demo with sample data.",
    forWhom: "Independent hotels, resorts and hospitality teams.",
    why: "Less time switching between spreadsheets means more time looking after guests.",
    href: "https://staywired.vercel.app/",
    hrefLabel: "staywired.vercel.app",
    shot: "/images/work/staywired.png",
    aura: "/journey/auras/gharbari.jpg",
    status: "Interactive demo available",
    cta: "Explore Staywired",
  },
];

export type WorkItem = { name: string; tag: string; href: string };

export const work: WorkItem[] = [
  { name: "KhelHub Nepal", tag: "Nepali sports news portal", href: "https://www.khelhubnepal.com/" },
  { name: "EasyMoto", tag: "Motorbike rental platform", href: "https://easymoto.com.np" },
  {
    name: "ChillPill Gaming Cafe",
    tag: "PlayStation cafe site & owner console",
    href: "https://chillpill.com.np",
  },
  { name: "Amicus Institute of Law", tag: "Law school website", href: "https://amicus.com.np" },
  { name: "Aryal Farm", tag: "Farm-to-business dairy supply", href: "https://aryalfarm.com.np" },
];
