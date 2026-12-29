import OpenAI from 'openai';
import { env } from '../config/env.js';
import Package from '../models/Package.model.js';
import Destination from '../models/Destination.model.js';
import Hotel from '../models/Hotel.model.js';
import Room from '../models/Room.model.js';
import Transport from '../models/Transport.model.js';

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'have', 'want', 'need', 'please', 'book', 'booking', 'price', 'cost',
  'can', 'you', 'our', 'are', 'how', 'what', 'tell', 'about', 'under', 'below', 'show', 'give', 'some', 'any', 'per', 'person', 'people',
  'trip', 'tour', 'package', 'packages', 'travel', 'travels', 'kumbh', 'india', 'days', 'day', 'night', 'nights', 'plan', 'best',
]);

const tokenize = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));

const fmtINR = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

export const isAiEnabled = () =>
  Boolean(env.openaiApiKey && !env.openaiApiKey.startsWith('replace_') && env.openaiApiKey.length > 20);

const scoreItem = (itemText, tokens) => {
  if (!tokens.length) return 0;
  const t = itemText.toLowerCase();
  let score = 0;
  for (const tok of tokens) {
    if (t.includes(tok)) score += t.startsWith(tok) ? 3 : 2;
  }
  return score;
};

export const buildGrounding = async (query, recentUserText = '') => {
  const tokens = tokenize(`${query} ${recentUserText}`);
  const today = new Date().toISOString().slice(0, 10);

  const [packages, destinations, hotels, rooms, transports] = await Promise.all([
    Package.find({ isActive: true }).limit(40).lean(),
    Destination.find({ isActive: true }).limit(15).lean(),
    Hotel.find({ isActive: true }).limit(30).lean(),
    Room.find({ isActive: true }).lean(),
    Transport.find({ isActive: true }).limit(25).lean(),
  ]);

  const roomMap = new Map();
  for (const r of rooms) {
    const hid = String(r.hotel);
    const cur = roomMap.get(hid) || { minPrice: Infinity, totalAvailable: 0, types: [] };
    cur.minPrice = Math.min(cur.minPrice, r.pricePerNight);
    cur.totalAvailable += r.availableRooms || 0;
    cur.types.push(`${r.type} (${fmtINR(r.pricePerNight)}/night, max ${r.maxGuests} guests)`);
    roomMap.set(hid, cur);
  }

  const rankedPackages = packages
    .map((p) => {
      const text = `${p.title} ${p.destinationName || ''} ${p.category || ''} ${p.description} ${(p.inclusions || []).join(' ')}`;
      return { p, score: scoreItem(text, tokens) + (p.isFeatured ? 0.5 : 0) };
    })
    .sort((a, b) => b.score - a.score || a.p.pricePerPerson - b.p.pricePerPerson)
    .slice(0, 8)
    .map(({ p }) => {
      const dates = (p.availableDates || []).map(dayKey).filter((d) => d >= today).sort().slice(0, 4);
      return {
        slug: p.slug,
        title: p.title,
        path: `/packages/${p.slug}`,
        destination: p.destinationName || '',
        duration: `${p.durationDays}D/${p.durationNights}N`,
        pricePerPerson: p.pricePerPerson,
        category: p.category,
        availableSeats: p.availableSeats,
        upcomingDates: dates,
        inclusions: (p.inclusions || []).slice(0, 6),
        exclusions: (p.exclusions || []).slice(0, 4),
        accommodation: p.accommodationDetails || '',
        transportation: p.transportationDetails || '',
        cancellationPolicy: (p.cancellationPolicy || '').slice(0, 180),
        isSample: Boolean(p.isSample),
      };
    });

  const rankedHotels = hotels
    .map((h) => ({ h, info: roomMap.get(String(h._id)), score: scoreItem(`${h.name} ${h.city} ${h.area || ''} ${h.description}`, tokens) }))
    .filter(({ info }) => info && Number.isFinite(info.minPrice))
    .sort((a, b) => b.score - a.score || a.info.minPrice - b.info.minPrice)
    .slice(0, 6)
    .map(({ h, info }) => ({
      slug: h.slug,
      name: h.name,
      path: `/accommodation/${h.slug}`,
      city: h.city,
      area: h.area || '',
      starRating: h.starRating,
      startingPricePerNight: info.minPrice,
      roomsInfo: info.types.slice(0, 4),
      facilities: (h.facilities || []).slice(0, 6),
      isSample: Boolean(h.isSample),
    }));

  const rankedTransports = transports
    .map((t) => ({ t, score: scoreItem(`${t.name} ${t.type.replace('_', ' ')} ${t.pickupLocation} ${t.dropLocation} ${t.description}`, tokens) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(({ t }) => ({
      id: String(t._id),
      name: t.name,
      type: t.type,
      route: `${t.pickupLocation} → ${t.dropLocation}`,
      capacity: `${t.passengerCapacity} passengers`,
      price: t.price,
      pricingBasis: t.pricingType === 'per_seat' ? 'per seat' : 'per vehicle',
      durationHours: t.journeyDurationHours,
      isSample: Boolean(t.isSample),
    }));

  const destList = destinations.map((d) => ({ name: d.name, state: d.state, description: (d.description || '').slice(0, 160) }));

  const catalogText = [
    `TODAY'S DATE: ${today} (currency INR)`,
    `DESTINATIONS SERVED: ${destList.map((d) => `${d.name} (${d.state})`).join(', ')}`,
    '',
    'AVAILABLE PACKAGES (only these exist):',
    ...rankedPackages.map(
      (p) =>
        `- "${p.title}" [${p.slug}] | ${p.destination} | ${p.duration} | ${fmtINR(p.pricePerPerson)} per person | Seats left: ${p.availableSeats} | Upcoming dates: ${p.upcomingDates.join(', ') || 'ask support for custom dates'}${p.isSample ? ' | SAMPLE LISTING' : ''} | Includes: ${p.inclusions.join(', ')} | Cancellation: ${p.cancellationPolicy || 'see package page'}`
    ),
    '',
    'HOTELS WITH LIVE STARTING ROOM PRICES:',
    ...(rankedHotels.length
      ? rankedHotels.map((h) => `- "${h.name}" [${h.slug}] in ${h.city}${h.area ? ' (' + h.area + ')' : ''} | ${h.starRating}-star | from ${fmtINR(h.startingPricePerNight)}/night | Rooms: ${h.roomsInfo.join('; ')}${h.isSample ? ' | SAMPLE' : ''}`)
      : ['- No hotel inventory currently listed']),
    '',
    'TRANSPORT SERVICES:',
    ...(rankedTransports.length
      ? rankedTransports.map((t) => `- ${t.name} (${t.type.replace('_', ' ')}) | ${t.route} | capacity ${t.capacity} | ${fmtINR(t.price)} ${t.pricingBasis} | ~${t.durationHours}h${t.isSample ? ' | SAMPLE' : ''}`)
      : ['- No transport services currently listed']),
  ].join('\n');

  return { catalogText, packages: rankedPackages, hotels: rankedHotels, transports: rankedTransports, destinations: destList };
};

const pickRecommendations = (text, ctx) => {
  const lower = text.toLowerCase();
  const matchedPkgs = ctx.packages.filter(
    (p) => lower.includes(p.title.toLowerCase()) || lower.includes(p.slug.toLowerCase())
  );
  const pkgs = (matchedPkgs.length ? matchedPkgs : ctx.packages.slice(0, 2)).slice(0, 3);
  const matchedHotels = ctx.hotels.filter(
    (h) => lower.includes(h.name.toLowerCase()) || lower.includes(h.slug.toLowerCase())
  );
  const hotels = (matchedHotels.length ? matchedHotels : []).slice(0, 2);

  return [
    ...pkgs.map((p) => ({ kind: 'package', title: p.title, subtitle: `${p.duration} • ${p.destination}`, priceLabel: `${fmtINR(p.pricePerPerson)} / person`, path: p.path, isSample: p.isSample })),
    ...hotels.map((h) => ({ kind: 'hotel', title: h.name, subtitle: `${h.city} • ${h.starRating} star`, priceLabel: `From ${fmtINR(h.startingPricePerNight)}/night`, path: h.path, isSample: h.isSample })),
  ];
};

const isGeneralHelpQuery = (q) =>
  /how (do|to)|book|cancel|refund|payment|razorpay|pay\b|contact|policy|official|government|who are you|what is kumbh/i.test(q);

const buildCatalogFallbackReply = (message, ctx) => {
  const q = message.toLowerCase();
  const lines = [];

  if (/official|government/i.test(q)) {
    lines.push('THE Kumbh Travels is an independent pilgrimage travel company. We are not a government department or an official Kumbh Mela organizing authority. We provide travel planning, tour packages, accommodation, and transport services.');
  }
  if (/book|how do i/i.test(q)) {
    lines.push('**How to book with us:**\n1. Open any package below and click **Book This Package** (or add stays/transport to your Trip Plan).\n2. On checkout, fill traveller details and review the server-verified price.\n3. Complete online payment via Razorpay to confirm your booking.');
  }
  if (/cancel|refund/i.test(q)) {
    lines.push('**Cancellation & refunds:** You can cancel unpaid bookings anytime from **My Bookings** — this releases seats immediately. Cancelling a confirmed (paid) booking moves it to **Refund Pending** for admin review, and refunds are processed back through Razorpay once completed.');
  }

  const wantsStay = /hotel|stay|room|accommodat|homestay|lodge|dharam/i.test(q);
  const wantsTransport = /cab|taxi|bus|car|transport|tempo|traveller/i.test(q);

  if (ctx.packages.length && !wantsStay && !wantsTransport && !isGeneralHelpQuery(message)) {
    lines.push('Here are matching packages from our live catalog:');
  }

  if ((ctx.packages.length > 0 && !wantsStay && !wantsTransport) || (lines.length === 0 && ctx.packages.length > 0)) {
    for (const p of ctx.packages.slice(0, 3)) {
      lines.push(`• **${p.title}** (${p.duration}) — ${fmtINR(p.pricePerPerson)}/person${p.isSample ? ' [Sample]' : ''}\n  Link: ${p.path}`);
    }
  }
  if (wantsStay && ctx.hotels.length) {
    lines.push('Stays currently available:');
    for (const h of ctx.hotels.slice(0, 3)) {
      lines.push(`• **${h.name}** (${h.city}) — from ${fmtINR(h.startingPricePerNight)}/night${h.isSample ? ' [Sample]' : ''}\n  Link: ${h.path}`);
    }
  }
  if (wantsTransport && ctx.transports.length) {
    lines.push('Transport options:');
    for (const t of ctx.transports.slice(0, 3)) {
      lines.push(`• **${t.name}** (${t.route}) — ${fmtINR(t.price)} ${t.pricingBasis}`);
    }
  }

  if (!lines.length) {
    lines.push(
      `We currently offer journeys to **${ctx.destinations.map((d) => d.name).join(', ') || 'Prayagraj, Varanasi and Ayodhya'}**. Tell me a destination (e.g. Varanasi or Ayodhya), your budget, or whether you need a hotel or taxi, and I will show live options.`
    );
  }

  return lines.join('\n\n');
};

const SYSTEM_PROMPT = (catalogText) => `You are "Kumbh Sahayak", the friendly, accurate travel assistant for THE Kumbh Travels, an independent pilgrimage travel company in India.

STRICT RULES — FOLLOW ALWAYS:
1. GROUNDING: When discussing OUR packages, hotels, rooms, transport, prices, availability, seats, or dates, use ONLY the LIVE CATALOG below. Never invent packages, prices, discounts, coupon codes, seat counts, or dates that are not in the catalog. If a detail is missing, say so honestly and direct the user to the package link or the Contact page.
2. LINKS: When recommending a package, include its exact link path in parentheses, e.g. (/packages/slug-from-catalog). Only use paths from the catalog or the general pages /packages, /accommodation, /transport, /contact, /selection.
3. SAMPLE DATA: Items marked SAMPLE LISTING / SAMPLE are demonstration listings on this site — mention "(sample listing)" when you recommend them.
4. NO BOOKING ACTIONS: You CANNOT book, reserve, cancel, modify, or confirm bookings, and you CANNOT process refunds or payments. Never say "your booking is confirmed" or "I have booked". Tell users to click "Book This Package" on the package page and pay via Razorpay to confirm. Unpaid bookings are "Payment Pending".
5. NO GOVERNMENT CLAIMS: Never claim or imply that THE Kumbh Travels is a government body or officially run by any Kumbh Mela administration. State clearly that we are an independent travel agency if asked.
6. SAFETY & PRIVACY: Never ask for passwords, OTPs, or full card numbers. Warn users not to share them in chat. Politely decline harmful or completely unrelated requests and guide back to pilgrimage travel.
7. STYLE: Be warm, clear, and concise (under ~180 words unless comparing itineraries). Use short bullet points. Format money in INR (e.g., ₹12,500). You may give well-known factual context about pilgrimage destinations (ghats, temples, travel tips), clearly distinct from our bookable prices.

LIVE CATALOG FROM OUR DATABASE:
${catalogText}`;

let openaiCache = null;
const getOpenAIClient = () => {
  if (!openaiCache || openaiCache.apiKey !== env.openaiApiKey) {
    openaiCache = new OpenAI({ apiKey: env.openaiApiKey, timeout: 25000, maxRetries: 0 });
  }
  return openaiCache;
};

export const generateChatReply = async ({ message, history = [] }, { completionFn = null } = {}) => {
  const recentUserText = history.filter((h) => h.role === 'user').slice(-2).map((h) => h.content).join(' ');
  const ctx = await buildGrounding(message, recentUserText);

  if (!isAiEnabled() && !completionFn) {
    return {
      reply: buildCatalogFallbackReply(message, ctx),
      aiUsed: false,
      notice: 'AI language model is not active on this server (OpenAI API key not set). Showing live results from our database instead.',
      recommendations: pickRecommendations(message, ctx),
    };
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT(ctx.catalogText) },
    ...history.slice(-8).map((h) => ({ role: h.role, content: h.content.slice(0, 1500) })),
    { role: 'user', content: message },
  ];

  try {
    let content;
    if (completionFn) {
      content = await completionFn({ model: env.openaiModel, messages, temperature: 0.3, max_tokens: 550 });
    } else {
      const res = await getOpenAIClient().chat.completions.create({
        model: env.openaiModel,
        messages,
        temperature: 0.3,
        max_tokens: 550,
      });
      content = res.choices?.[0]?.message?.content || '';
    }

    const reply = String(content || '').trim();
    if (!reply) throw new Error('Empty model response');
    return { reply, aiUsed: true, model: env.openaiModel, recommendations: pickRecommendations(reply, ctx) };
  } catch (err) {
    console.warn('[chat] OpenAI request failed, falling back to catalog results:', err.status || err.message);
    return {
      reply: buildCatalogFallbackReply(message, ctx),
      aiUsed: false,
      notice: 'The AI assistant is temporarily unavailable right now. Here are verified results from our live catalog instead.',
      recommendations: pickRecommendations(message, ctx),
    };
  }
};
