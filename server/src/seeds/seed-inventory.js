import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { connectDB } from '../config/db.js';
import Hotel from '../models/Hotel.model.js';
import Room from '../models/Room.model.js';
import Transport from '../models/Transport.model.js';

dotenv.config();

const hotelsSeed = [
  {
    hotel: {
      name: 'Sangam Heritage Stay', slug: 'sangam-heritage-stay', city: 'Prayagraj', area: 'Civil Lines (Sample)',
      address: 'Sample address, Civil Lines, Prayagraj (Sample data)',
      description: 'Comfortable hotel base for pilgrims visiting the Sangam. Sample property created for development testing.',
      images: ['https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=1200&auto=format&fit=crop'],
      facilities: ['Wi-Fi', 'AC', 'Room Service', 'Power Backup'],
      checkInTime: '12:00 PM', checkOutTime: '11:00 AM', starRating: 3, isActive: true, isSample: true,
    },
    rooms: [
      { type: 'Standard Room', description: 'Clean double room with basic amenities (sample).', pricePerNight: 2800, totalRooms: 10, availableRooms: 8, maxGuests: 2, amenities: ['AC', 'TV'], isActive: true, isSample: true },
      { type: 'Family Room', description: 'Spacious room for families (sample).', pricePerNight: 4500, totalRooms: 6, availableRooms: 5, maxGuests: 4, amenities: ['AC', 'Extra Beds'], isActive: true, isSample: true },
    ],
  },
  {
    hotel: {
      name: 'Kumbh Riverside Residency', slug: 'kumbh-riverside-residency', city: 'Prayagraj', area: 'Near Sangam Road (Sample)',
      address: 'Sample address, Prayagraj (Sample data)',
      description: 'Mid-range stay option close to pilgrimage routes. Sample property for development testing.',
      images: ['https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?q=80&w=1200&auto=format&fit=crop'],
      facilities: ['Wi-Fi', 'AC', 'Breakfast', 'Lift'],
      checkInTime: '01:00 PM', checkOutTime: '12:00 PM', starRating: 4, isActive: true, isSample: true,
    },
    rooms: [
      { type: 'Deluxe Double', description: 'Deluxe AC room (sample).', pricePerNight: 6500, totalRooms: 8, availableRooms: 6, maxGuests: 3, amenities: ['AC', 'Tea/Coffee'], isActive: true, isSample: true },
      { type: 'Premium Suite', description: 'Suite room with extra seating (sample).', pricePerNight: 11000, totalRooms: 3, availableRooms: 2, maxGuests: 4, amenities: ['AC', 'Living Area'], isActive: true, isSample: true },
    ],
  },
  {
    hotel: {
      name: 'Kashi Ganga Inn', slug: 'kashi-ganga-inn', city: 'Varanasi', area: 'Cantt Area (Sample)',
      address: 'Sample address, Varanasi (Sample data)',
      description: 'Convenient stay in Varanasi for pilgrims. Sample property for development testing.',
      images: ['https://images.unsplash.com/photo-1582719508461-905c673771fd?q=80&w=1200&auto=format&fit=crop'],
      facilities: ['Wi-Fi', 'AC', 'Restaurant'],
      checkInTime: '12:00 PM', checkOutTime: '11:00 AM', starRating: 3, isActive: true, isSample: true,
    },
    rooms: [
      { type: 'Deluxe Room', description: 'Comfortable room (sample).', pricePerNight: 3800, totalRooms: 12, availableRooms: 10, maxGuests: 3, amenities: ['AC'], isActive: true, isSample: true },
    ],
  },
];

const transportsSeed = [
  {
    name: 'Prayagraj Airport / Station to Hotel Transfer (Private Car)', type: 'private_car',
    pickupLocation: 'Prayagraj Junction / Airport (Sample)', dropLocation: 'Prayagraj Hotel Zone (Sample)',
    passengerCapacity: 4, pricingType: 'per_vehicle', price: 1800, journeyDurationHours: 1.5, totalUnits: 8, availableUnits: 8,
    availableDates: ['2027-01-10', '2027-01-12', '2027-01-15', '2027-01-20', '2027-02-01', '2027-02-05'],
    amenities: ['AC', 'Driver included'], description: 'Private sedan/SUV on request. Sample service for development.', isActive: true, isSample: true,
  },
  {
    name: 'Prayagraj to Varanasi Tempo Traveller (12-Seater)', type: 'tempo_traveller',
    pickupLocation: 'Prayagraj Hotel (Sample)', dropLocation: 'Varanasi Hotel (Sample)',
    passengerCapacity: 12, pricingType: 'per_vehicle', price: 14500, journeyDurationHours: 4.5, totalUnits: 3, availableUnits: 3,
    availableDates: ['2027-01-15', '2027-01-20', '2027-02-10'],
    amenities: ['AC', 'Pushback seats', 'Luggage space'], description: 'Comfortable group transfer between Prayagraj and Varanasi. Sample service.', isActive: true, isSample: true,
  },
  {
    name: 'Shared AC Bus: Prayagraj Sangam Shuttle', type: 'bus',
    pickupLocation: 'Prayagraj Bus Stand (Sample)', dropLocation: 'Sangam Parking Zone (Sample)',
    passengerCapacity: 40, pricingType: 'per_seat', price: 650, journeyDurationHours: 2, totalUnits: 40, availableUnits: 35,
    availableDates: ['2027-01-10', '2027-01-20', '2027-01-25', '2027-02-05'],
    amenities: ['AC', 'Seat coordination'], description: 'Per-seat shared coach shuttle. Sample service.', isActive: true, isSample: true,
  },
];

const run = async () => {
  await connectDB();
  for (const entry of hotelsSeed) {
    const hotel = await Hotel.findOneAndUpdate({ slug: entry.hotel.slug }, { $set: entry.hotel }, { upsert: true, new: true });
    await Room.deleteMany({ hotel: hotel._id, isSample: true });
    const rooms = entry.rooms.map((r) => ({ ...r, hotel: hotel._id }));
    await Room.insertMany(rooms);
  }
  for (const t of transportsSeed) {
    const doc = { ...t, availableDates: t.availableDates.map((d) => new Date(d)) };
    await Transport.findOneAndUpdate({ name: t.name, isSample: true }, { $set: doc }, { upsert: true, new: true });
  }
  const [hc, rc, tc] = await Promise.all([Hotel.countDocuments(), Room.countDocuments(), Transport.countDocuments()]);
  console.log(`Inventory seed complete. hotels=${hc} rooms=${rc} transports=${tc}`);
  await mongoose.disconnect();
};

run().catch((e) => { console.error(e); process.exit(1); });
