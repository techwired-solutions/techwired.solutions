import { products, work, site } from "./site";

export type Language = "en" | "ne";
export type GuideReply = { text: string; links: { label: string; href: string }[] };

export function detectLanguage(message: string, preferred?: string): Language {
  if (preferred === "ne" || preferred === "en") return preferred;
  return /[\u0900-\u097f]|\b(namaste|namaskar|cha|chha|malai|hamro|tapai|kasari|kati|kun|banaunu|chahiyo|garne|nepali|chahanchu)\b/i.test(message) ? "ne" : "en";
}

const nepali = [
  "Linkypot मा डिजिटल बिजनेस कार्ड, लिंक-इन-बायो पेज र QR मार्फत व्यवसायका लिंकहरू एउटै ठाउँमा राख्न सकिन्छ।",
  "Krisearch नेपाली कृषकका लागि कृषि जानकारी, समुदाय र खेतीसम्बन्धी साधनहरू भएको वेब प्लेटफर्म हो।",
  "Gharbari मा नेपालका घरजग्गा बिक्री वा भाडाका सूचना राख्न र आफूलाई चाहिएको सम्पत्ति खोज्न सकिन्छ।",
  "Gym Engine मा खाना, व्यायाम, व्यक्तिगत योजना र प्रगति हेर्न सकिन्छ। जिमका लागि सदस्य, हाजिरी र भुक्तानी व्यवस्थापन गर्ने कार्यक्षेत्र पनि छ।",
  "Dashain Cards मा सात नेपाली तास खेल, अफलाइन बोटसँग खेल्ने सुविधा, साथीहरूको कोठा र स्कोरकिपर छन्। वेब एप अहिले उपलब्ध छ। Android एप Play Store मा छिट्टै आउने योजना छ; अहिले डाउनलोड लिंक उपलब्ध छैन।",
  "Staywired होटल र रिसोर्टका लागि बुकिङ, फ्रन्ट डेस्क, कोठा, हाउसकिपिङ र बिलिङ जोड्ने प्रणाली हो। नमुना डेटासहितको सार्वजनिक डेमो चलाएर हेर्न सकिन्छ।",
];

const aliases = [
  /linkypot|linky\s*pot|oneqr|लिङ्की|लिंकी/i,
  /krisearch|kri\s*search|agricultur|farm(?:er|ing)|कृषि|किसान|खेती/i,
  /gharbari|ghar\s*bari|property|real estate|घरबारी|घरजग्गा/i,
  /gym\s*engine|\bgym\b|fitness|workout|जिम|व्यायाम/i,
  /dashain|dasain|दशैं|दसैं|दशैँ|तास|card game|play\s*store|android/i,
  /staywired|stay\s*wired|hotel|hospitality|resort|होटल|रिसोर्ट/i,
];

export function guideReply(message: string, lang: Language): GuideReply | null {
  const ne = lang === "ne";
  const matches = aliases.map((pattern, i) => pattern.test(message) ? i : -1).filter(i => i >= 0);
  if (matches.length) return {
    text: matches.map(i => ne ? nepali[i] : `${products[i].name}: ${products[i].blurb}${i === 4 ? " The web app is available now. Android is planned for the Play Store; no download link is available yet." : ""}`).join("\n\n"),
    links: matches.flatMap(i => [{ label: products[i].name, href: products[i].href }, ...(i === 5 ? [{ label: ne ? "सार्वजनिक डेमो" : "Public demo", href: "https://staywired.vercel.app/demo/" }] : [])]),
  };
  if (/khelhub|खेलहब|news portal|समाचार/.test(message.toLowerCase())) return { text: ne ? "KhelHub Nepal नेपाली खेलकुद समाचार पोर्टल हो। यो हामीले ग्राहकका लागि बनाएका परियोजनामध्ये एक हो।" : "KhelHub Nepal is a Nepali sports news portal, one of our client projects.", links: [{ label: "KhelHub Nepal", href: "https://www.khelhubnepal.com/" }] };
  if (/price|cost|quote|budget|कति|शुल्क|मूल्य|kati|pricing/i.test(message)) return { text: ne ? "लागत कामको दायरा, आवश्यक सुविधा र समयअनुसार तय हुन्छ। यहाँ निश्चित दर राखिएको छैन। आफ्नो आवश्यकता पठाउनुहोस्, हामी छलफल गर्छौँ।" : "Pricing depends on scope, features and timeline. We don’t list a fixed quote here. Tell us what you need and we’ll discuss it with you.", links: [{ label: ne ? "आवश्यकता पठाउनुहोस्" : "Discuss your project", href: "#contact" }] };
  if (/contact|email|hire|website|build|service|automation|start a project|project idea|सम्पर्क|इमेल|वेबसाइट|बनाउन|सेवा|banaunu|chahiyo/i.test(message)) return { text: ne ? `हामी वेब उत्पादन, व्यवसायका सफ्टवेयर र चयन गरिएका ग्राहक परियोजनामा काम गर्छौँ। आफ्नो विचार, चाहिने सुविधा र अनुमानित समय ${site.email} मा पठाउनुहोस् वा सम्पर्क फारम प्रयोग गर्नुहोस्।` : `We build web products, business software and selected client projects. Send your idea, needed features and timeline to ${site.email}, or use the contact form.`, links: [{ label: ne ? "सम्पर्क फारम" : "Start a project", href: "#contact" }, { label: "Email", href: `mailto:${site.email}` }] };
  if (/product|apps?|portfolio|projects?|उत्पादन|परियोजना|एप|के बनाउ|ke bana|कामहरू/i.test(message)) return { text: ne ? "हाम्रा छ उत्पादन: Linkypot, Krisearch, Gharbari, Gym Engine, Dashain Cards र Staywired। तलको सूचीबाट हेर्नुहोस्।" : "Explore our six products: Linkypot, Krisearch, Gharbari, Gym Engine, Dashain Cards and Staywired. The catalog links to each app and demo.", links: [{ label: ne ? "सबै उत्पादन" : "Explore all products", href: "#products" }] };
  if (/^(hi|hello|hey|namaste|namaskar|नमस्ते|नमस्कार)[! .?]*$/i.test(message.trim())) return { text: ne ? "नमस्ते! म Techwired को साइट गाइड हुँ। उत्पादन, सेवा वा सम्पर्कबारे सोध्नुहोस्। नेपाली, Romanized Nepali वा English मा लेख्न सक्नुहुन्छ।" : "Hi! I’m the Techwired site guide. Ask about our products, services or how to contact us. You can write in English, नेपाली or Romanized Nepali.", links: [{ label: ne ? "उत्पादन हेर्नुहोस्" : "Explore products", href: "#products" }] };
  return null;
}

export function fallbackReply(lang: Language, reason: "off" | "unavailable" = "off"): GuideReply {
  return { text: lang === "ne" ? `${reason === "unavailable" ? "AI अहिले उपलब्ध छैन। " : ""}यो प्रश्नको भरपर्दो उत्तर साइट गाइडमा छैन। उत्पादनको नाम लेख्नुहोस् वा टोलीलाई सम्पर्क गर्नुहोस्।` : `${reason === "unavailable" ? "AI is unavailable right now. " : ""}I don’t have a reliable built-in answer for that. Try a product name, or contact the team for help.`, links: [{ label: lang === "ne" ? "टोलीसँग कुरा गर्नुहोस्" : "Talk to the team", href: "#contact" }] };
}

export const assistantContext = JSON.stringify({ company: site, products: products.map(({ name, tag, blurb, href, status }) => ({ name, tag, blurb, href, status: status ?? "Web app available" })), clientProjects: work, notes: "Dashain Cards Android is coming soon, not published. Staywired public demo: https://staywired.vercel.app/demo/. Future apps are not announced. No fixed prices or guaranteed timelines. Contact the team for quotes. Never promise verified agricultural advice, medical results, bookings or purchases." });
