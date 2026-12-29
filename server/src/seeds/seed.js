import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { connectDB } from '../config/db.js';
import Destination from '../models/Destination.model.js';
import Package from '../models/Package.model.js';

dotenv.config();

const destinations = [
  { name: 'Prayagraj', slug: 'prayagraj', state: 'Uttar Pradesh', description: 'Holy Sangam city and heart of Kumbh pilgrimage.', image: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?q=80&w=1200&auto=format&fit=crop', isActive: true },
  { name: 'Varanasi', slug: 'varanasi', state: 'Uttar Pradesh', description: 'Ancient spiritual city on the Ganga.', image: 'https://images.unsplash.com/photo-1561361513-2d000a50f0dc?q=80&w=1200&auto=format&fit=crop', isActive: true },
  { name: 'Ayodhya', slug: 'ayodhya', state: 'Uttar Pradesh', description: 'Sacred city of Ram Janmabhoomi.', image: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?q=80&w=1200&auto=format&fit=crop', isActive: true },
];

const samplePackages = (ids) => [
  { title: 'Prayagraj Kumbh Essentials (3D/2N)', slug: 'prayagraj-kumbh-essentials-3d2n', description: 'A comfortable starter pilgrimage to Prayagraj with guided Sangam visit, local transfers, and clean stay. Sample package for development.', destination: ids.prayagraj, destinationName: 'Prayagraj', coverImage: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?q=80&w=1200&auto=format&fit=crop', images: [], pricePerPerson: 8999, durationDays: 3, durationNights: 2, availableDates: [new Date('2027-01-10'), new Date('2027-01-20'), new Date('2027-02-05')], totalSeats: 30, availableSeats: 30, inclusions: ['2 nights stay', 'Breakfast', 'Local transfers', 'Sangam assistance'], exclusions: ['Personal expenses', 'Train/flight tickets'], itinerary: [{day:1,title:'Arrival & Check-in',description:'Arrive in Prayagraj and settle in.'},{day:2,title:'Sangam & Temple Visit',description:'Guided spiritual visit.'},{day:3,title:'Departure',description:'Checkout and onward journey.'}], accommodationDetails: 'Standard double/twin sharing (sample).', transportationDetails: 'AC local vehicle (sample).', cancellationPolicy: 'Sample policy: free cancellation up to 7 days before travel.', category: 'budget', isActive: true, isFeatured: true },
  { title: 'Family Pilgrimage Comfort (4D/3N)', slug: 'family-pilgrimage-comfort-4d3n', description: 'Family-friendly Prayagraj package with relaxed pace, comfortable rooms, and assisted darshan planning. Sample package for development.', destination: ids.prayagraj, destinationName: 'Prayagraj', coverImage: 'https://images.unsplash.com/photo-1590077428593-a55bb07c4665?q=80&w=1200&auto=format&fit=crop', images: [], pricePerPerson: 14999, durationDays: 4, durationNights: 3, availableDates: [new Date('2027-01-12'), new Date('2027-02-01')], totalSeats: 24, availableSeats: 24, inclusions: ['3 nights family stay', 'Breakfast & dinner', 'Pickup/drop (city)', 'Support coordinator'], exclusions: ['Lunch', 'Special puja charges'], itinerary: [{day:1,title:'Arrival'},{day:2,title:'Sangam Snan Assistance'},{day:3,title:'Local Temples'},{day:4,title:'Departure'}], accommodationDetails: 'Family rooms (sample).', transportationDetails: 'AC tempo/vehicle as per group size (sample).', cancellationPolicy: 'Sample policy: 50% refund up to 72 hours before travel.', category: 'family', isActive: true, isFeatured: true },
  { title: 'Prayagraj-Varanasi Spiritual Circuit (5D/4N)', slug: 'prayagraj-varanasi-spiritual-circuit-5d4n', description: 'A soulful circuit covering Prayagraj Sangam and Varanasi Ganga Aarti with guided transfers. Sample package for development.', destination: ids.prayagraj, destinationName: 'Prayagraj', coverImage: 'https://images.unsplash.com/photo-1561361513-2d000a50f0dc?q=80&w=1200&auto=format&fit=crop', images: [], pricePerPerson: 21999, durationDays: 5, durationNights: 4, availableDates: [new Date('2027-01-15'), new Date('2027-02-10')], totalSeats: 20, availableSeats: 20, inclusions: ['4 nights stay', 'Breakfast', 'Intercity transfer', 'Ganga Aarti assistance'], exclusions: ['Boat ride charges', 'Personal expenses'], itinerary: [{day:1,title:'Prayagraj Arrival'},{day:2,title:'Sangam Visit'},{day:3,title:'Transfer to Varanasi'},{day:4,title:'Kashi Darshan'},{day:5,title:'Departure'}], accommodationDetails: 'Standard stays in both cities (sample).', transportationDetails: 'AC intercity cab/coach (sample).', cancellationPolicy: 'Sample policy: refundable as per timeline shown at checkout.', category: 'spiritual', isActive: true, isFeatured: false },
  { title: 'Ayodhya-Prayagraj Divine Yatra (4D/3N)', slug: 'ayodhya-prayagraj-divine-yatra-4d3n', description: 'Visit Ayodhya and Prayagraj with planned transfers and comfortable stays. Sample package for development.', destination: ids.ayodhya, destinationName: 'Ayodhya', coverImage: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?q=80&w=1200&auto=format&fit=crop', images: [], pricePerPerson: 18999, durationDays: 4, durationNights: 3, availableDates: [new Date('2027-01-18'), new Date('2027-02-08')], totalSeats: 18, availableSeats: 18, inclusions: ['3 nights stay', 'Breakfast', 'Transfers', 'Darshan planning support'], exclusions: ['Donations/puja', 'Personal shopping'], itinerary: [{day:1,title:'Ayodhya Arrival'},{day:2,title:'Ayodhya Temples'},{day:3,title:'Prayagraj Sangam'},{day:4,title:'Departure'}], accommodationDetails: 'Comfortable hotels (sample).', transportationDetails: 'AC cab (sample).', cancellationPolicy: 'Sample policy: contact support for changes.', category: 'premium', isActive: true, isFeatured: false },
  { title: 'Group Kumbh Yatra (3D/2N)', slug: 'group-kumbh-yatra-3d2n', description: 'Budget-friendly group departure for Kumbh with coordinator support. Sample package for development.', destination: ids.prayagraj, destinationName: 'Prayagraj', coverImage: 'https://images.unsplash.com/photo-1532375810709-75b1da00537c?q=80&w=1200&auto=format&fit=crop', images: [], pricePerPerson: 6999, durationDays: 3, durationNights: 2, availableDates: [new Date('2027-01-25')], totalSeats: 40, availableSeats: 40, inclusions: ['Shared stay', 'Breakfast', 'Group coordinator'], exclusions: ['Private transport', 'Personal expenses'], itinerary: [{day:1,title:'Assemble & Travel'},{day:2,title:'Sangam Visit'},{day:3,title:'Return'}], accommodationDetails: 'Group stay (sample).', transportationDetails: 'Group coach (sample).', cancellationPolicy: 'Sample policy: non-refundable within 48 hours.', category: 'group', isActive: true, isFeatured: false },
];

const run = async () => {
  await connectDB();
  for (const d of destinations) {
    await Destination.findOneAndUpdate({ slug: d.slug }, { $set: d }, { upsert: true, new: true });
  }
  const all = await Destination.find({ slug: { $in: destinations.map((d) => d.slug) } });
  const ids = Object.fromEntries(all.map((d) => [d.slug, d._id]));
  for (const rawPkg of samplePackages(ids)) {
    const p = { ...rawPkg, isSample: true };
    await Package.findOneAndUpdate({ slug: p.slug }, { $set: p }, { upsert: true, new: true });
  }
  const [dc, pc] = await Promise.all([Destination.countDocuments(), Package.countDocuments()]);
  console.log(`Seed complete. destinations=${dc} packages=${pc}`);
  await mongoose.disconnect();
};

run().catch((e) => { console.error(e); process.exit(1); });

