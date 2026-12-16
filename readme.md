# 🎬 StudioSpace Server — REST API & Backend Engine

StudioSpace is a peer-to-peer creative workspace and production studio sharing platform. This repository contains the backend REST API responsible for managing studio listings, bookings, wishlists, database operations, and secure API access.

Built with Node.js, Express.js, and MongoDB, the backend provides reliable data management and authentication-based access control for the StudioSpace application.

## 🌐 Live API

**Live API URL:** https://studiospace-client-rouge.vercel.app

## 🔗 Related Repository

- **Frontend Repository:** [StudioSpace Frontend](https://github.com/BonyAminAIUB/StudiioSpace-Frontend)
- **Backend Repository:** [StudioSpace Backend](https://github.com/BonyAminAIUB/StudioSpace-Backend)

---

## ✨ Key Features

- **RESTful API:** Provides structured API endpoints for managing application data.
- **Studio Management:** Complete CRUD operations for creating, retrieving, updating, and deleting studio listings.
- **Studio Filtering & Search:** Supports category-based filtering and case-insensitive search by studio title and location.
- **Featured Studios:** Retrieves the top 6 studios based on ratings and creation date.
- **Secure Authentication:** Verifies JWT tokens using Better Auth's Remote JWKS endpoint.
- **HTTPOnly Cookie Support:** Supports authentication through Better Auth session cookies and Bearer tokens.
- **Protected API Routes:** Restricts studio management, booking, and wishlist operations to authenticated requests.
- **Booking Management:** Creates reservations with an initial `Pending` status and manages booking information.
- **Double-Booking Prevention:** Checks overlapping time slots against existing `Confirmed` bookings and returns a `409 Conflict` response when a collision occurs.
- **Booking Cancellation:** Allows pending bookings to be cancelled.
- **Wishlist Management:** Supports adding and removing saved studios and retrieving a user's wishlist.
- **MongoDB Indexing:** Creates database indexes to improve query and sorting performance.
- **CORS Configuration:** Allows credential-based communication between the frontend and backend.

## 🛠️ Technology Stack

| Category | Technology |
|---|---|
| Runtime | Node.js |
| Backend Framework | Express.js |
| Database | MongoDB |
| Database Driver | MongoDB Native Node.js Driver |
| Authentication | Better Auth JWT / Remote JWKS |
| JWT Verification | jose |
| Cookie Management | cookie-parser |
| Cross-Origin Requests | cors |
| Environment Variables | dotenv |
| Deployment | Vercel |

---

## 🔐 Authentication & Security

StudioSpace uses Better Auth for authentication and `jose` for server-side JWT verification.

### JWT Verification with Remote JWKS

- The backend retrieves public signing keys from the frontend Better Auth JWKS endpoint.
- JWT tokens are verified using `jwtVerify`.
- Supports Better Auth session cookies and Bearer token authentication.
- Invalid or missing tokens receive a `401 Unauthorized` response.
- Protected endpoints use authentication middleware before processing requests.

### HTTPOnly Cookie Support

The backend supports the following Better Auth session cookie names:

- `better-auth.session_token`
- `__Secure-better-auth.session_token`

It also supports the configured `token` cookie and Bearer authorization header.

### CORS Configuration

- Allows requests from the configured frontend URL.
- Enables credential-based requests using `credentials: true`.
- Uses `cookie-parser` to access incoming cookies.

---

## 📡 API Endpoints

### 1. Studio Management

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/` | Server health check | Public |
| GET | `/api/studios` | Retrieve all studios | Public |
| GET | `/api/studios/featured` | Retrieve top 6 featured studios | Public |
| GET | `/api/studios/:id` | Retrieve studio details | Public |
| GET | `/api/my-listings/:email` | Retrieve user's studio listings | Protected |
| POST | `/api/studios` | Create a studio listing | Protected |
| PATCH | `/api/studios/:id` | Update a studio listing | Protected |
| DELETE | `/api/studios/:id` | Delete a studio listing | Protected |

**Filtering & Search:**

The studios endpoint supports query parameters:

```text
/api/studios?category=Photo Studio
/api/studios?search=Dhaka
/api/studios?category=Photo Studio&search=Dhaka
```

### 2. Booking Management

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/bookings` | Create a new booking | Protected |
| GET | `/api/my-bookings/:email` | Retrieve user's bookings | Protected |
| PATCH | `/api/bookings/:id/cancel` | Cancel a pending booking | Protected |

**Booking Logic:**

- New reservations are saved with `Pending` status.
- The backend checks existing `Confirmed` bookings before creating a reservation.
- Overlapping reservations for the same studio and date are rejected.
- A `409 Conflict` response is returned when a confirmed booking already occupies the requested time slot.
- Only pending bookings can be cancelled.

### 3. Wishlist Management

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/wishlist/toggle` | Add or remove a studio from wishlist | Protected |
| GET | `/api/wishlist/:email` | Retrieve saved studio IDs | Protected |

The wishlist system stores user-specific saved studio information in MongoDB.

---

## 🗄️ Database Structure

**Database Name:** `studiospace`

The backend uses three MongoDB collections:

| Collection | Purpose |
|---|---|
| `studios` | Stores studio listings and workspace information |
| `bookings` | Stores reservation and booking information |
| `wishlist` | Stores users' saved studio IDs |

### Database Indexing

The application creates indexes to improve query performance:

- Studio category indexing.
- Studio rating and creation date indexing.
- Studio owner email indexing.
- Booking user email indexing.
- Booking studio, date, and status indexing.
- Wishlist user email and studio ID indexing.

---

## ⚙️ Installation & Setup

Follow these steps to run the backend server locally.

### 1. Clone the Repository

```bash
git clone https://github.com/BonyAminAIUB/StudioSpace-Backend.git
```

### 2. Navigate to the Project Directory

```bash
cd StudioSpace-Backend
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the root directory and configure the following variables:

```env
PORT=8000
MONGODB_URI=your_mongodb_connection_string
CLIENT_URL=http://localhost:3000
```

**Environment Variables:**

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `MONGODB_URI` | MongoDB connection string |
| `CLIENT_URL` | Frontend application URL used for CORS and Better Auth JWKS verification |

### 5. Start the Backend Server

```bash
node index.js
```

The backend server will run at:

```text
http://localhost:8000
```

### 6. Verify Server Status

Open the following URL in your browser:

```text
http://localhost:8000/
```

Expected response:

```json
{
  "message": "StudioSpace Server is running!"
}
```

**Important:** The frontend application must also be running and its Better Auth JWKS endpoint must be accessible for JWT verification.

---

## 📁 Project Structure

```text
StudioSpace-Backend/
│
├── index.js
├── package.json
├── package-lock.json
├── .gitignore
├── .env
└── readme.md
```

### Main File Description

- **index.js:** Contains Express server configuration, MongoDB connection, middleware, JWT verification, and all API routes.
- **package.json:** Defines project dependencies and Node.js configuration.
- **.env:** Stores environment variables and database connection information.
- **.gitignore:** Prevents sensitive and unnecessary files from being committed to GitHub.

---

## 🚀 Deployment

The backend is configured for deployment using Vercel.

Before deployment:

1. Configure the MongoDB connection string.
2. Set the correct frontend URL in `CLIENT_URL`.
3. Configure the required environment variables in the deployment platform.
4. Ensure that the frontend Better Auth JWKS endpoint is publicly accessible.
5. Verify the deployed API endpoints.

---

## 👨‍💻 Project Information

**Project Name:** StudioSpace

**Project Type:** Backend REST API

**Architecture:** Separate Frontend & Backend Repositories

**Runtime:** Node.js

**Framework:** Express.js

**Database:** MongoDB

**Authentication:** Better Auth JWT Verification

**Deployment Platform:** Vercel

---

© 2026 StudioSpace. All Rights Reserved.