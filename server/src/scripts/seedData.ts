import bcrypt from 'bcryptjs';
import { Booking } from '../models/Booking';
import { CATEGORIES, Event, type Category } from '../models/Event';
import { EventPhoto } from '../models/EventPhoto';
import { Message } from '../models/Message';
import { SimulatedPayment } from '../models/SimulatedPayment';
import { User } from '../models/User';

/** Sample town the demo events are scattered around. Change this to seed somewhere else. */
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

const TITLES: Record<Category, string[]> = {
  music: ['Sunset Acoustic Evening', 'Monsoon Jazz Night', 'Open Mic at the Lake'],
  sports: ['Saturday Football Meetup', 'Hill Trail Run 10K', 'Cricket Under Lights'],
  food: ['Street Food Crawl', 'Chikki Making Workshop', 'Farm-to-Table Dinner'],
  arts: ['Watercolour by the Valley', 'Pottery for Beginners', 'Local Artists Showcase'],
  dance: ['Bollywood Dance Workshop', 'Salsa Social', 'Folk Dance Evening'],
  books: ['Monthly Book Club', 'Poetry Reading Circle', 'Kids Storytime'],
  community: ['Lake Clean-up Drive', 'Neighbourhood Potluck', 'Tree Planting Morning'],
  education: ['Intro to Photography', 'First Aid Basics', 'Coding for Teens'],
  market: ['Weekend Farmers Market', 'Handmade Crafts Bazaar', 'Flea Market Sunday'],
  other: ['Stargazing Night', 'Board Games Café Meetup', 'Heritage Walk'],
};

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

/** Builds ~25 upcoming events within SEED_RADIUS_KM of SEED_CENTER: at least 2 per category, 4 nearly full, 1 full. */
export function buildSeedEvents(now = new Date(), count = 25): SeedEvent[] {
  const random = rng(20261211);
  const kmPerDegLat = 111.32;
  const kmPerDegLng = kmPerDegLat * Math.cos((SEED_CENTER.lat * Math.PI) / 180);

  const categories: Category[] = [];
  for (let i = 0; i < count; i++) categories.push(CATEGORIES[i % CATEGORIES.length]!);

  return categories.map((category, i) => {
    // Uniform point in a disc; keep a small margin inside the radius.
    const r = (SEED_RADIUS_KM - 0.5) * Math.sqrt(random());
    const theta = random() * 2 * Math.PI;
    const lat = SEED_CENTER.lat + (r * Math.cos(theta)) / kmPerDegLat;
    const lng = SEED_CENTER.lng + (r * Math.sin(theta)) / kmPerDegLng;

    const day = 1 + Math.floor(random() * 30);
    const hour = 9 + Math.floor(random() * 11); // 09:00–19:00
    const startsAt = new Date(now);
    startsAt.setDate(startsAt.getDate() + day);
    startsAt.setHours(hour, 0, 0, 0);
    const endsAt = new Date(startsAt.getTime() + (1 + Math.floor(random() * 4)) * 3600_000);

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

    const titles = TITLES[category];
    const title = titles[Math.floor(i / CATEGORIES.length) % titles.length]!;

    return {
      title,
      description: `${title} near ${SEED_CENTER.name.split(',')[0]}. Demo event created by the seed script.`,
      category,
      startsAt,
      endsAt,
      lat: Math.round(lat * 1e6) / 1e6,
      lng: Math.round(lng * 1e6) / 1e6,
      address: `${(r).toFixed(1)} km from ${SEED_CENTER.name.split(',')[0]} centre`,
      capacity,
      attendees,
      // Every third event is free.
      price: i % 3 === 0 ? 0 : [99, 149, 199, 299, 499][i % 5]!,
      organizerIndex: (i % 2) as 0 | 1,
    };
  });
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
  const organizers = users.filter((u) => u.role === 'organizer');
  const userIds = new Map(users.map((u) => [u.email, u._id]));

  const seeds = buildSeedEvents(now);
  const events = await Event.insertMany(
    seeds.map(({ lat, lng, organizerIndex, attendees, ...e }) => ({
      ...e,
      seatsBooked: attendees.length,
      location: { type: 'Point', coordinates: [lng, lat] },
      organizer: organizers[organizerIndex]!._id,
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

  return { users, events, bookings };
}
