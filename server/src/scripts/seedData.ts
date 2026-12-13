import { readFile } from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { Booking } from '../models/Booking';
import { CATEGORIES, Event, type Category } from '../models/Event';
import { EventPhoto, MAX_PHOTOS_PER_EVENT } from '../models/EventPhoto';
import { Message } from '../models/Message';
import { SimulatedPayment } from '../models/SimulatedPayment';
import { User } from '../models/User';
import { CITY_LISTINGS, CITY_VENUES } from './seedCities';

/** Sample town the demo events are in. To seed somewhere else, change this and SEED_VENUES together. */
export const SEED_CENTER = { name: 'Jabalpur, Madhya Pradesh', lat: 23.1815, lng: 79.9864 };
export const SEED_RADIUS_KM = 15;
export const SEED_PASSWORD = 'nearbuzz123';
export const SEED_ACCOUNTS = [
  { name: 'Maya Kulkarni', email: 'maya.organizer@nearbuzz.test', role: 'organizer' },
  { name: 'Arjun Desai', email: 'arjun.organizer@nearbuzz.test', role: 'organizer' },
  { name: 'Priya Shah', email: 'priya.user@nearbuzz.test', role: 'user' },
] as const;

/** Made-up people who fill the attendee lists. */
export const SEED_ATTENDEES = [
  'Aarav Sharma', 'Aditi Verma', 'Akash Tiwari', 'Ananya Iyer', 'Ankit Dubey', 'Bhavna Patel',
  'Chirag Jain', 'Deepika Nair', 'Devansh Mishra', 'Farah Khan', 'Gaurav Soni', 'Harshita Rao',
  'Ishaan Gupta', 'Jaya Pillai', 'Karan Malhotra', 'Kavya Reddy', 'Manish Yadav', 'Meera Joshi',
  'Mohit Agrawal', 'Neha Singh', 'Nikhil Chouhan', 'Pooja Bansal', 'Rahul Saxena', 'Ritika Das',
  'Rohan Mehta', 'Sakshi Pandey', 'Sameer Ansari', 'Shreya Ghosh', 'Tanvi Kapoor', 'Vikram Thakur',
].map((name) => ({ name, email: `${name.toLowerCase().replace(' ', '.')}@nearbuzz.test`, role: 'user' as const }));

/** No event gets more seeded bookings than this, so the numbers stay believable. */
export const MAX_SEED_BOOKINGS = 28;
const FULL_EVENT = 11;
/** Events the demo user has booked. Both are free. */
const DEMO_USER_EVENTS = [0, 9];

/**
 * Real places in Jabalpur. Coordinates are from OpenStreetMap (© OpenStreetMap contributors, ODbL),
 * so the pin and the address agree. The events held there are made up.
 */
export const SEED_VENUES = {
  bhawartal: { address: 'Bhawartaal Park, Jabalpur, Madhya Pradesh 482001', lat: 23.162175, lng: 79.933444 },
  museum: { address: 'Rani Durgavati Museum, Jabalpur, Madhya Pradesh', lat: 23.163089, lng: 79.934241 },
  fort: { address: 'Madan Mahal Fort, Dhanvantri Nagar, Jabalpur, Madhya Pradesh 482003', lat: 23.148382, lng: 79.901742 },
  rock: { address: 'Balancing Rock, Dhanvantri Nagar, Jabalpur, Madhya Pradesh 482003', lat: 23.14843, lng: 79.904907 },
  gwarighat: { address: 'Gwarighat Station Road, Gwarighat, Jabalpur, Madhya Pradesh 482020', lat: 23.109993, lng: 79.937756 },
  sadar: { address: 'Sadar Bazar, Dr Barat Road, Sadar, Jabalpur, Madhya Pradesh 482001', lat: 23.154437, lng: 79.946733 },
  aloysius: { address: 'St. Aloysius College, Ridge Road, Sadar, Jabalpur, Madhya Pradesh 482007', lat: 23.153982, lng: 79.95316 },
  smarak: { address: 'Shahid Smarak, Gol Bazar, Jabalpur, Madhya Pradesh', lat: 23.17022, lng: 79.927081 },
  stadium: { address: 'Wright Town Stadium, Wright Town, Jabalpur, Madhya Pradesh 482001', lat: 23.164576, lng: 79.927249 },
  civicPark: { address: 'Civic Center Park, Jabalpur, Madhya Pradesh', lat: 23.168009, lng: 79.934168 },
  vijayNagar: { address: 'Vijay Nagar Park, Vijay Nagar, Jabalpur, Madhya Pradesh 482003', lat: 23.188799, lng: 79.910793 },
  tarang: { address: 'Tarang Auditorium, Narmada Road, Jabalpur, Madhya Pradesh 482001', lat: 23.140523, lng: 79.915777 },
  scienceCollege: { address: 'Government Model Science College, University Road, Sadar, Jabalpur, Madhya Pradesh 482007', lat: 23.163942, lng: 79.969385 },
  mahakoshal: { address: 'Mahakoshal Government College, University Road, Sadar, Jabalpur, Madhya Pradesh 482007', lat: 23.162906, lng: 79.966885 },
  openAir: { address: 'Open Air Theatre, IIITDM Jabalpur, Airport Road, Jabalpur, Madhya Pradesh 482001', lat: 23.176799, lng: 80.023571 },
} as const;

interface Listing {
  title: string;
  venue: keyof typeof SEED_VENUES;
  /** Whole rupees; 0 is free. */
  price: number;
  startHour: number;
  hours: number;
  description: string;
}

const listing = (
  title: string,
  venue: keyof typeof SEED_VENUES,
  price: number,
  startHour: number,
  hours: number,
  description: string,
): Listing => ({ title, venue, price, startHour, hours, description });

const LISTINGS: Record<Category, Listing[]> = {
  music: [
    listing('Sunset Acoustic Evening', 'bhawartal', 0, 17, 2, 'Local singer-songwriters play unplugged as the sun goes down. Bring a mat to sit on and stay for the singalong at the end.'),
    listing('Monsoon Jazz Night', 'tarang', 499, 19, 3, 'A five-piece band plays jazz standards alongside ragas of the rainy season. Seating is first come, first served, so arrive a little early.'),
    listing('Open Mic Under the Sky', 'openAir', 99, 18, 3, 'Sing, rhyme or tell a story in a five-minute slot. Sign up at the desk when you arrive, or just come to cheer.'),
  ],
  sports: [
    listing('Saturday Football Meetup', 'stadium', 0, 7, 2, 'Friendly seven-a-side games for all levels, with teams picked on the spot. Wear studs or trainers and carry your own water.'),
    listing('Hill Trail Run 10K', 'rock', 299, 6, 3, 'A marked 10 km trail past the boulders around Madan Mahal. There are water stops every 3 km and a shorter loop for first-timers.'),
    listing('Cricket Under Lights', 'stadium', 199, 18, 4, 'Tennis-ball cricket in eight-over matches under the floodlights. Come with a team of eight or join one at the ground.'),
  ],
  food: [
    listing('Street Food Crawl', 'sadar', 349, 17, 3, 'Walk the bazaar with a local guide and taste poha-jalebi, chaat and khoye ki jalebi. The ticket covers six tastings.'),
    listing('Chikki Making Workshop', 'mahakoshal', 249, 11, 2, 'Learn to get jaggery to the right stage for crisp peanut and sesame chikki. You take home whatever you make.'),
    listing('Farm-to-Table Dinner', 'vijayNagar', 799, 19, 3, 'A seasonal vegetarian thali cooked with produce from farms just outside the city. Meet the growers over dinner.'),
  ],
  arts: [
    listing('Watercolour by the Valley', 'fort', 399, 8, 3, 'Paint the view from below the fort with a patient instructor. Paper, brushes and colours are provided.'),
    listing('Pottery for Beginners', 'museum', 599, 10, 3, 'Try the wheel and hand-building in a small group. Your pieces are fired and ready to collect the following week.'),
    listing('Local Artists Showcase', 'smarak', 0, 11, 6, 'Paintings, prints and sculpture by artists from across the district. Most of the artists are on hand to talk about their work.'),
  ],
  dance: [
    listing('Bollywood Dance Workshop', 'smarak', 199, 17, 2, 'Learn a full routine to a recent film song, one eight-count at a time. No experience needed, just comfortable clothes.'),
    listing('Salsa Social', 'tarang', 299, 19, 3, 'A beginner lesson for the first hour, then open floor. You do not need to bring a partner.'),
    listing('Folk Dance Evening', 'openAir', 0, 18, 2, 'Troupes perform Rai, Badhai and other folk dances of Madhya Pradesh. The audience is invited to join the last round.'),
  ],
  books: [
    listing('Monthly Book Club', 'bhawartal', 0, 17, 2, 'This month we are reading short stories by Harishankar Parsai, who made Jabalpur his home. Come even if you have only finished one.'),
    listing('Poetry Reading Circle', 'museum', 0, 16, 2, 'Read a poem you love or one you wrote, in Hindi, English or Bundeli. Listeners are just as welcome.'),
    listing('Kids Storytime', 'civicPark', 0, 10, 1, 'Picture books and puppet tales for children aged three to eight. Parents stay with their children.'),
  ],
  community: [
    listing('Gwarighat Clean-up Drive', 'gwarighat', 0, 7, 3, 'Help clear litter around Gwarighat before the day gets busy, meeting on Station Road. Gloves and bags are provided; wear closed shoes.'),
    listing('Neighbourhood Potluck', 'vijayNagar', 0, 18, 3, 'Bring one dish to share and meet the people who live around you. Plates and water are arranged.'),
    listing('Tree Planting Morning', 'civicPark', 0, 8, 3, 'Plant native saplings and learn how to look after them through their first summer. Tools are provided.'),
  ],
  education: [
    listing('Intro to Photography', 'fort', 449, 7, 3, 'Learn exposure and composition on a morning walk around the fort. A phone camera is enough.'),
    listing('First Aid Basics', 'scienceCollege', 149, 10, 4, 'Practise CPR, wound care and what to do before help arrives. A trained instructor checks everyone on the practice dummy.'),
    listing('Coding for Teens', 'aloysius', 99, 11, 3, 'Build a small web game in an afternoon, for ages 13 to 17. Laptops are shared, so bringing your own helps.'),
  ],
  market: [
    listing('Weekend Farmers Market', 'civicPark', 0, 8, 4, 'Vegetables, honey, jaggery and pickles sold by the people who make them. Bring your own cloth bag.'),
    listing('Handmade Crafts Bazaar', 'sadar', 0, 11, 7, 'Block prints, marble work from Bhedaghat, pottery and more from local makers. Entry is free and most stalls take UPI.'),
    listing('Flea Market Sunday', 'bhawartal', 49, 10, 6, 'Second-hand books, clothes and curios at friendly prices. Sellers set up from nine, so early visitors get the best finds.'),
  ],
  other: [
    listing('Stargazing Night', 'openAir', 0, 20, 2, 'Look at planets and star clusters through telescopes set up by amateur astronomers. The event moves indoors for a talk if it is cloudy.'),
    listing('Board Games Café Meetup', 'aloysius', 149, 16, 4, 'Play strategy and party games with people who will happily teach you the rules. The ticket includes a chai and a snack.'),
    listing('Heritage Walk', 'fort', 199, 7, 2, "Hear the story of Rani Durgavati and the Gond kingdom on a guided climb to Madan Mahal. The steps are steep, so wear good shoes."),
  ],
};

/** Events fall on these days from today: 1 to 21, at most two on any day. */
const dayFor = (i: number) => 1 + ((i * 8) % 21);

/** Deterministic PRNG (mulberry32) so every run produces the same demo data. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SeedEvent {
  title: string;
  description: string;
  category: Category;
  startsAt: Date;
  endsAt: Date;
  lat: number;
  lng: number;
  address: string;
  capacity: number;
  /** Emails of the people booked. The seat count comes from this list. */
  attendees: string[];
  price: number;
  organizerIndex: 0 | 1;
}

/** Builds 25 events over the next three weeks: at least 2 per category, 4 nearly full, 1 full. */
export function buildSeedEvents(now = new Date(), count = 25): SeedEvent[] {
  const random = rng(20261211);

  const categories: Category[] = [];
  for (let i = 0; i < count; i++) categories.push(CATEGORIES[i % CATEGORIES.length]!);

  return categories.map((category, i) => {
    const listings = LISTINGS[category];
    const { title, description, venue, price, startHour, hours } =
      listings[Math.floor(i / CATEGORIES.length) % listings.length]!;

    const startsAt = new Date(now);
    startsAt.setDate(startsAt.getDate() + dayFor(i));
    startsAt.setHours(startHour, 0, 0, 0);
    const endsAt = new Date(startsAt.getTime() + hours * 3600_000);

    // Indexes 2, 8, 14, 20 are nearly full (1 or 2 seats left, alternating) and one is full.
    // Those are small events, so the people booked can fill them.
    const nearlyFull = i % 6 === 2;
    const full = i === FULL_EVENT;
    const seatsLeft = full ? 0 : 1 + (Math.floor(i / 6) % 2);
    let capacity: number;
    let booked: number;
    if (nearlyFull || full) {
      booked = 12 + Math.floor(random() * (MAX_SEED_BOOKINGS - 11)); // 12–28
      capacity = booked + seatsLeft;
    } else {
      capacity = 20 + Math.floor(random() * 131); // 20–150
      booked = Math.floor(random() * (Math.min(MAX_SEED_BOOKINGS, capacity * 0.6) + 1));
    }

    // A shuffled copy of the attendees, so each event gets a different crowd.
    const pool = SEED_ATTENDEES.map((a) => a.email);
    for (let j = pool.length - 1; j > 0; j--) {
      const k = Math.floor(random() * (j + 1));
      [pool[j], pool[k]] = [pool[k]!, pool[j]!];
    }
    const attendees = pool.slice(0, booked);
    if (DEMO_USER_EVENTS.includes(i)) attendees.push(SEED_ACCOUNTS[2].email);

    return {
      title,
      description,
      category,
      startsAt,
      endsAt,
      ...SEED_VENUES[venue],
      capacity,
      attendees,
      price,
      organizerIndex: (i % 2) as 0 | 1,
    };
  });
}

const PHOTO_DIR = path.resolve(__dirname, '../../uploads');

/** The category's photos, starting at a different one each time so neighbouring cards differ. */
export function seedPhotoFiles(category: Category, i: number): string[] {
  const first = Math.floor(i / CATEGORIES.length);
  return Array.from(
    { length: MAX_PHOTOS_PER_EVENT },
    (_, n) => `${category}-${((first + n) % MAX_PHOTOS_PER_EVENT) + 1}.jpg`,
  );
}

/** True when there are no accounts and no events, so seeding would destroy nothing. */
export async function isEmptyDatabase() {
  return !(await User.exists({})) && !(await Event.exists({}));
}

/** The extra cities' events. Deterministic, like the rest. */
export function buildCityEvents(now = new Date()): SeedEvent[] {
  const random = rng(20261213);
  return CITY_LISTINGS.map(({ venue, startHour, hours, ...listing }, i) => {
    const startsAt = new Date(now);
    // Each city's ten events fall on every other day, over three weeks.
    startsAt.setDate(startsAt.getDate() + 1 + (i % 10) * 2);
    startsAt.setHours(startHour, 0, 0, 0);
    const capacity = 20 + Math.floor(random() * 81);
    const booked = Math.floor(random() * (Math.min(MAX_SEED_BOOKINGS, capacity * 0.6) + 1));
    return {
      ...listing,
      startsAt,
      endsAt: new Date(startsAt.getTime() + hours * 3600_000),
      ...CITY_VENUES[venue],
      capacity,
      attendees: SEED_ATTENDEES.slice(0, booked).map((a) => a.email),
      organizerIndex: (i % 2) as 0 | 1,
    };
  });
}

/** Inserts events with their photos and a real booking for every taken seat. */
async function insertEvents(seeds: SeedEvent[], organizerIds: Types.ObjectId[], userIds: Map<string, Types.ObjectId>) {
  // Ids are chosen up front so events and their photos can point at each other.
  const eventIds = seeds.map(() => new Types.ObjectId());
  const photos = (
    await Promise.all(
      seeds.map((seed, i) =>
        Promise.all(
          seedPhotoFiles(seed.category, i).map(async (file) => ({
            _id: new Types.ObjectId(),
            event: eventIds[i]!,
            contentType: 'image/jpeg',
            data: await readFile(path.join(PHOTO_DIR, file)),
          })),
        ),
      ),
    )
  ).flat();
  await EventPhoto.insertMany(photos);

  const events = await Event.insertMany(
    seeds.map(({ lat, lng, organizerIndex, attendees, ...e }, i) => ({
      ...e,
      _id: eventIds[i]!,
      photoIds: photos.filter((p) => p.event.equals(eventIds[i]!)).map((p) => p._id),
      seatsBooked: attendees.length,
      location: { type: 'Point', coordinates: [lng, lat] },
      organizer: organizerIds[organizerIndex]!,
    })),
  );

  // No payment is recorded, even for paid events: nobody paid, so there is nothing to refund.
  const bookings = await Booking.insertMany(
    seeds.flatMap((seed, i) =>
      seed.attendees.map((email) => ({
        event: events[i]!._id,
        user: userIds.get(email)!,
        status: 'active',
        eventTitle: seed.title,
      })),
    ),
  );
  return { events, bookings };
}

/**
 * Adds the extra cities' events to a database that already has the demo accounts, removing
 * nothing. An event that is still upcoming isn't added twice, so this is safe to run again.
 */
export async function addCityEvents(now = new Date()) {
  const users = await User.find({ email: { $in: [...SEED_ACCOUNTS, ...SEED_ATTENDEES].map((a) => a.email) } });
  const userIds = new Map(users.map((u) => [u.email, u._id]));
  const organizerIds = SEED_ACCOUNTS.filter((a) => a.role === 'organizer').map((a) => userIds.get(a.email)!);
  if (users.length < SEED_ACCOUNTS.length + SEED_ATTENDEES.length) {
    throw new Error('The demo accounts are missing. Seed the database first with: npm run seed -- --if-empty');
  }

  const upcoming = await Event.find({ startsAt: { $gt: now } }).select('title address');
  const have = new Set(upcoming.map((e) => `${e.title}|${e.address}`));
  const missing = buildCityEvents(now).filter((e) => !have.has(`${e.title}|${e.address}`));
  return insertEvents(missing, organizerIds, userIds);
}

/** Wipes users, events, photos, messages and bookings, then inserts the demo data. Assumes mongoose is connected. */
export async function seedDatabase(now = new Date()) {
  await Promise.all([
    Booking.deleteMany({}),
    EventPhoto.deleteMany({}),
    Message.deleteMany({}),
    SimulatedPayment.deleteMany({}),
    Event.deleteMany({}),
    User.deleteMany({}),
  ]);
  await Promise.all([User.init(), Event.init(), Booking.init()]);

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
  const users = await User.insertMany([...SEED_ACCOUNTS, ...SEED_ATTENDEES].map((a) => ({ ...a, passwordHash })));
  const organizerIds = users.filter((u) => u.role === 'organizer').map((u) => u._id);
  const userIds = new Map(users.map((u) => [u.email, u._id]));

  const { events, bookings } = await insertEvents([...buildSeedEvents(now), ...buildCityEvents(now)], organizerIds, userIds);
  return { users, events, bookings };
}
