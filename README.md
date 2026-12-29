# 🕉️ THE Kumbh Travels – Full Stack Travel Booking Platform

**THE Kumbh Travels** is a modern, full-stack travel and pilgrimage booking platform developed using the MERN Stack. The platform is designed to simplify travel planning and booking by providing transportation, accommodation, travel packages, customized trip planning and online payment facilities in one place.

The goal is to provide customers with a convenient, secure and user-friendly platform to plan their journeys, explore destinations and book complete travel services.

---

## 🌐 Project Overview

THE Kumbh Travels aims to provide a complete digital travel-booking experience for pilgrims, families, groups and tourists visiting Prayagraj and other destinations.

Customers can explore travel packages, search for available transportation, book hotels, customize their trips, make online payments and manage their reservations through a personal dashboard.

The platform also includes an administrative dashboard for managing vehicles, drivers, hotels, packages, customers, bookings and business operations.

## ✨ Key Features

### 1. 🏠 Home Page
- Modern and attractive homepage.
- Professional travel-themed UI.
- Featured travel packages.
- Popular destinations.
- Transportation and accommodation highlights.
- Quick booking options.
- Responsive navigation.

### 2. 🚌 Transportation Booking
- Bus booking (AC and Non-AC).
- Sleeper and seater bus options.
- Private car booking.
- SUV and Innova booking.
- Tempo Traveller booking.
- Airport pickup and drop services.
- Railway station transfers.
- Local sightseeing transportation.
- Vehicle details and pricing.
- Travel date and passenger selection.
- Seat selection for supported bus services.
- Vehicle availability management.

### 3. 🏨 Hotel and Accommodation Booking
- Explore available hotels.
- View hotel images and facilities.
- Select check-in and check-out dates.
- Select rooms and guests.
- Compare accommodation prices.
- Book available rooms.
- Manage hotel reservations.

### 4. 🎒 Travel Packages
- Budget travel packages.
- Premium travel packages.
- Family travel packages.
- Group tour packages.
- Spiritual travel packages.
- Custom travel packages.
- Detailed package itineraries.
- Package pricing and availability.
- Package booking functionality.

### 5. 🗺️ Custom Trip Planner
Customers can create their own travel plans by selecting:
- Starting location.
- Destination.
- Travel dates.
- Number of travellers.
- Transportation.
- Accommodation.
- Sightseeing locations.
- Additional travel facilities.

Customers can submit customized trip requests and receive quotations from the business.

### 6. 💳 Online Payment Integration
- Razorpay payment gateway.
- Secure payment processing.
- UPI and supported payment methods.
- Payment verification.
- Payment transaction history.
- Booking confirmation after verified payment.
- Payment failure handling.
- Cancellation and refund tracking.

**Note:** Razorpay test mode should be used during development. Live payments require approved merchant onboarding and production configuration.

### 7. 🤖 AI Travel Assistant
An intelligent chatbot powered by an LLM.

Features:
- Travel-related assistance.
- Package recommendations.
- Transportation information.
- Accommodation information.
- Booking guidance.
- Frequently asked questions.
- Hindi and English support.
- Customer enquiry assistance.

The chatbot should use verified business information and should not invent prices, availability or booking confirmations.

### 8. 👤 Customer Dashboard
- User registration and login.
- Profile management.
- Upcoming trips.
- Previous bookings.
- Transportation bookings.
- Hotel reservations.
- Package bookings.
- Payment history.
- Downloadable tickets and invoices.
- Cancellation requests.
- Refund tracking.
- Customer support.

### 9. 🔐 Admin Dashboard
- Dashboard analytics.
- Vehicle management.
- Driver management.
- Transport operator management.
- Route and schedule management.
- Seat availability management.
- Hotel management.
- Room management.
- Travel package management.
- Customer management.
- Booking management.
- Payment records.
- Refund management.
- Customer enquiries.
- Review management.
- Business reports.

### 10. 📩 Customer Support
- Contact form.
- Email notifications.
- WhatsApp support.
- Booking assistance.
- Customer enquiries.
- Travel-related FAQs.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend development |
| Vite | Frontend build tool |
| Tailwind CSS | Styling and responsive design |
| Node.js | Backend runtime |
| Express.js | REST API development |
| MongoDB | Database |
| Mongoose | Database modelling |
| JWT | Authentication |
| bcrypt | Password hashing |
| Razorpay | Payment gateway |
| OpenAI API | AI chatbot |
| Cloudinary | Image storage |
| Nodemailer | Email notifications |
| Git & GitHub | Version control |

---

## 📁 Project Structure

```text
THE-KUMBH-TRAVELS/
│
├── frontend/
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── pages/
│       ├── layouts/
│       ├── context/
│       ├── hooks/
│       ├── services/
│       ├── utils/
│       ├── App.jsx
│       └── main.jsx
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── services/
│   ├── utils/
│   ├── validators/
│   └── server.js
│
├── .gitignore
└── README.md
```

*The structure above is the recommended organization; adjust it to match the actual repository.*

---

## ⚙️ Installation and Setup

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- MongoDB Atlas account or local MongoDB
- Git
- Code editor (VS Code recommended)

### Step 1: Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### Step 2: Navigate to the Project

```bash
cd THE-KUMBH-TRAVELS
```

### Step 3: Install Frontend Dependencies

```bash
cd frontend
npm install
```

### Step 4: Install Backend Dependencies

Open another terminal:

```bash
cd backend
npm install
```

### Step 5: Configure Environment Variables

Create a `.env` file inside the backend folder.

```env
PORT=5000
NODE_ENV=development

MONGODB_URI=your_mongodb_connection_string

JWT_SECRET=your_secure_jwt_secret

FRONTEND_URL=http://localhost:5173

RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret

OPENAI_API_KEY=your_openai_api_key

CLOUDINARY_CLOUD_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

EMAIL_USER=your_business_email
EMAIL_PASS=your_email_app_password
```

Add any additional variables required by your actual implementation.

**Important:** Never upload `.env` files or secret API keys to GitHub.

### Step 6: Start the Backend

```bash
cd backend
npm run dev
```

### Step 7: Start the Frontend

```bash
cd frontend
npm run dev
```

Open your browser:

```text
http://localhost:5173
```

*These commands assume your project has the corresponding npm scripts configured.*

---

## 💳 Payment Integration

The platform uses Razorpay for online payment processing.

Payment workflow:

1. Customer selects a travel service.
2. Backend calculates the total booking amount.
3. Backend creates a Razorpay order.
4. Customer completes payment.
5. Backend verifies the payment signature.
6. Webhook events update payment records.
7. Booking is confirmed after successful verification.
8. Customer receives a booking confirmation.

Use Razorpay test credentials during development and configure live credentials only after merchant approval.

---

## 🤖 AI Chatbot Integration

The Kumbh Travel Assistant uses an LLM API to assist customers.

The chatbot can help with:

- Travel package information.
- Transportation details.
- Hotel information.
- Travel recommendations.
- Booking procedures.
- Frequently asked questions.
- Customer support navigation.

API credentials must remain on the backend.

---

## 🔒 Security Features

- Secure password hashing.
- JWT-based authentication.
- Role-based access control.
- Protected admin routes.
- Backend validation.
- Secure payment verification.
- Webhook signature verification.
- API rate limiting.
- Environment variable protection.
- Prevention of duplicate bookings.
- Customer data protection.

---

## 🧪 Testing

Before production deployment, test:

- User registration and login.
- Transportation search.
- Vehicle availability.
- Seat selection.
- Hotel availability.
- Travel package booking.
- Custom trip requests.
- Payment success and failure.
- Payment webhook verification.
- Booking confirmations.
- Customer dashboard.
- Admin dashboard.
- Cancellation and refund workflows.
- Mobile responsiveness.

---

## 🚀 Deployment

Recommended deployment services:

| Service | Usage |
|---|---|
| Vercel | React frontend |
| Render | Node.js backend |
| MongoDB Atlas | Cloud database |
| Cloudinary | Image storage |
| Razorpay | Online payments |

Before launching:

- Configure production environment variables.
- Connect the production database.
- Configure frontend and backend URLs.
- Enable HTTPS.
- Configure Razorpay webhooks.
- Test complete booking workflows.
- Set up database backups.
- Verify actual vehicle and hotel availability.

---

## 🎯 Future Enhancements

- Live vehicle tracking.
- GPS-based driver location.
- Partner and operator dashboard.
- Advanced travel itinerary generator.
- Multilingual website.
- Mobile application.
- Loyalty and reward points.
- Promotional coupon system.
- Advanced booking analytics.
- Automated customer notifications.
- Third-party transport inventory integrations.

---

## 💼 Business Purpose

THE Kumbh Travels is designed to make pilgrimage and tourism travel easier by bringing transportation, accommodation, travel packages and booking management together in a single platform.

The platform aims to provide customers with a smooth booking experience while helping travel businesses manage their operations efficiently.

---

## 👨‍💻 Developer

**Project Name:** THE Kumbh Travels

**Project Type:** Full Stack MERN Travel Booking Platform

**Technology:** MongoDB, Express.js, React.js, Node.js

---

⭐ If you find this project interesting, consider giving the repository a star!

**THE Kumbh Travels – Your Journey, Our Responsibility.**