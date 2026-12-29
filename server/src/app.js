import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import packageRoutes from './routes/package.routes.js';
import destinationRoutes from './routes/destination.routes.js';
import hotelRoutes from './routes/hotel.routes.js';
import roomRoutes from './routes/room.routes.js';
import transportRoutes from './routes/transport.routes.js';
import bookingRoutes from './routes/booking.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import chatRoutes from './routes/chat.routes.js';
import reviewRoutes from './routes/review.routes.js';
import enquiryRoutes from './routes/enquiry.routes.js';
import wishlistRoutes from './routes/wishlist.routes.js';
import operatorRoutes from './routes/operator.routes.js';
import driverRoutes from './routes/driver.routes.js';
import vehicleRoutes from './routes/vehicle.routes.js';
import routeRoutes from './routes/route.routes.js';
import scheduleRoutes from './routes/schedule.routes.js';
import seatInventoryRoutes from './routes/seatInventory.routes.js';
import transportBookingRoutes from './routes/transportBooking.routes.js';
import uploadRoutes from './routes/upload.routes.js';
import { webhookHandler } from './controllers/payment.controller.js';
import { UPLOAD_ROOT, ensureUploadDir } from './config/uploads.js';
import { notFound, errorHandler } from './middleware/error.js';

const app = express();

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.post('/api/payments/webhook', express.raw({ type: '*/*', limit: '256kb' }), webhookHandler);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

ensureUploadDir();
app.use('/uploads', express.static(UPLOAD_ROOT, { dotfiles: 'deny', maxAge: '7d' }));

app.get('/', (req, res) => {
  res.json({ success: true, message: 'THE Kumbh Travels API' });
});

app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/destinations', destinationRoutes);
app.use('/api/hotels', hotelRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/transports', transportRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/operators', operatorRoutes);
app.use('/api/drivers', driverRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/schedules', scheduleRoutes);
app.use('/api/seat-inventory', seatInventoryRoutes);
app.use('/api/transport-bookings', transportBookingRoutes);
app.use('/api/uploads', uploadRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;

