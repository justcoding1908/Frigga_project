import type { Category } from '../models/Event';

/** A smaller set of sample events for each extra city, so visitors there find something too. */
export const SEED_CITIES = [
  { name: 'Delhi', lat: 28.63177, lng: 77.21938 },
  { name: 'Bengaluru', lat: 12.974253, lng: 77.592191 },
] as const;

/** Real places. Coordinates are from OpenStreetMap (© OpenStreetMap contributors, ODbL); the events are made up. */
export const CITY_VENUES = {
  lodhi: { address: 'Lodhi Garden, Rajesh Pilot Marg, New Delhi 110003', lat: 28.5963, lng: 77.22155 },
  dilliHaat: { address: 'Dilli Haat INA, Aurobindo Marg, New Delhi 110023', lat: 28.574159, lng: 77.209331 },
  nehruPark: { address: 'Nehru Park, Chanakyapuri, New Delhi', lat: 28.592858, lng: 77.194053 },
  dhyanChand: { address: 'Major Dhyan Chand National Stadium, Sher Shah Road, New Delhi 110003', lat: 28.612634, lng: 77.23733 },
  ngma: { address: 'National Gallery of Modern Art, Sher Shah Road, New Delhi 110003', lat: 28.609633, lng: 77.234176 },
  museumDelhi: { address: 'National Museum, Janpath, New Delhi 110011', lat: 28.611915, lng: 77.219639 },
  centralPark: { address: 'Central Park, Connaught Place, New Delhi 110001', lat: 28.632802, lng: 77.219708 },
  cubbon: { address: 'Cubbon Park, Sampangirama Nagar, Bengaluru', lat: 12.974253, lng: 77.592191 },
  rangoli: { address: 'Rangoli Metro Art Center, MG Road, Bengaluru', lat: 12.976253, lng: 77.603962 },
  rangaShankara: { address: 'Ranga Shankara, JP Nagar 2nd Phase, Bengaluru 560078', lat: 12.911608, lng: 77.58708 },
  kanteerava: { address: 'Sree Kanteerava Stadium, Bengaluru 560001', lat: 12.96935, lng: 77.592661 },
  bic: { address: 'Bangalore International Centre, Domlur, Bengaluru 560071', lat: 12.96677, lng: 77.635292 },
  freedomPark: { address: 'Freedom Park, Gandhinagar, Bengaluru', lat: 12.977476, lng: 77.582156 },
};

export interface CityListing {
  title: string;
  category: Category;
  venue: keyof typeof CITY_VENUES;
  /** Whole rupees; 0 is free. */
  price: number;
  startHour: number;
  hours: number;
  description: string;
}

const listing = (category: Category, title: string, venue: CityListing['venue'], price: number, startHour: number, hours: number, description: string): CityListing =>
  ({ category, title, venue, price, startHour, hours, description });

export const CITY_LISTINGS: CityListing[] = [
  // Delhi
  listing('music', 'Lodhi Garden Unplugged', 'lodhi', 0, 17, 2, 'Acoustic sets on the lawns beside the old tombs. Bring something to sit on and arrive before sunset.'),
  listing('sports', 'Sunday Hockey Basics', 'dhyanChand', 0, 7, 2, 'A relaxed beginners session on passing and dribbling. Sticks are provided, so just wear trainers.'),
  listing('food', 'Tastes of India Walk', 'dilliHaat', 299, 17, 3, 'Sample dishes from several states with a guide who knows the stalls. The ticket covers five tastings.'),
  listing('arts', 'Sketching at the Gallery', 'ngma', 349, 11, 3, 'Draw from the collection with an instructor beside you. Sketchbooks and pencils are included.'),
  listing('dance', 'Kathak for Beginners', 'museumDelhi', 399, 16, 2, 'Learn basic footwork and hand movements in a small group. No experience is needed, only comfortable clothes.'),
  listing('books', 'Books in the Park', 'nehruPark', 0, 9, 2, 'Bring what you are reading and swap recommendations on the grass. New members are very welcome.'),
  listing('community', 'Neighbourhood Clean-up', 'centralPark', 0, 8, 2, 'Join neighbours to tidy the park and sort what we collect. Gloves and bags are provided.'),
  listing('education', 'Stories Behind the Objects', 'museumDelhi', 199, 11, 2, 'A guided tour through a handful of exhibits and the people who made them. Questions are encouraged throughout.'),
  listing('market', 'Handloom and Craft Bazaar', 'dilliHaat', 0, 11, 8, 'Weavers and craftspeople sell directly from their own stalls. Entry to the bazaar is free for this meetup.'),
  listing('other', 'Kite Flying Afternoon', 'centralPark', 99, 15, 3, 'Fly paper kites with people who know the knots. One kite and a reel come with the ticket.'),
  // Bengaluru
  listing('music', 'Cubbon Park Jam Session', 'cubbon', 0, 8, 2, 'Carry an instrument or just your voice and join the circle. All styles and skill levels fit in.'),
  listing('sports', 'Morning Track Run', 'kanteerava', 149, 6, 2, 'Paced laps in groups for walkers, joggers and runners. A coach leads the warm-up and the stretches.'),
  listing('food', 'Filter Coffee Tasting', 'bic', 449, 11, 2, 'Compare beans and roasts and brew your own decoction. You leave with a small pack of your favourite.'),
  listing('arts', 'Mural Painting Day', 'rangoli', 249, 10, 4, 'Paint one section of a shared wall-sized artwork. Paints, aprons and guidance are provided.'),
  listing('dance', 'Folk Dance Social', 'freedomPark', 0, 17, 2, 'Simple group dances taught one step at a time. Come alone or with friends and join the circle.'),
  listing('books', 'Play Reading Evening', 'rangaShankara', 149, 18, 2, 'Read a short play aloud, taking parts in turn. Listeners are just as welcome as readers.'),
  listing('community', 'Tree Walk and Planting', 'cubbon', 0, 7, 3, 'Learn to name the old trees, then help plant new saplings. Wear closed shoes and carry water.'),
  listing('education', 'Public Speaking Practice', 'bic', 199, 17, 2, 'Give a two-minute talk and get friendly, useful feedback. Nobody is made to speak before they are ready.'),
  listing('market', 'Weekend Makers Market', 'freedomPark', 0, 10, 7, 'Small businesses bring pottery, snacks, plants and clothes. Bring a bag for whatever follows you home.'),
  listing('other', 'Board Games in the Park', 'cubbon', 0, 15, 3, 'Strategy games, word games and a few very silly ones. Somebody at each table will teach the rules.'),
];
