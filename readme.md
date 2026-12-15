# StudioSpace Server — REST API & Backend Engine

**Live API URL:** `https://your-studiospace-server.vercel.app` *(Update after deployment)*  
**Frontend Repository:** [StudioSpace Frontend](https://github.com/BonyAminAIUB/StudiioSpace-Frontend)

The backend REST API for **StudioSpace**, a peer-to-peer creative workspace and production studio sharing marketplace. Built with Node.js, Express.js, and MongoDB, it handles studio CRUD operations, HTTPOnly cookie/JWT verification via BetterAuth JWKS, confirmed-slot double-booking prevention, reservation management, and user wishlists.

---

## Key Features & Architecture

- **JWT & HTTPOnly Cookie Security (`jose`):** Protects all studio creation, editing, deletion, booking, and wishlist endpoints by verifying tokens against the frontend BetterAuth JWKS endpoint (`/api/auth/jwks`).
- **Confirmed-Slot Double-Booking Prevention:** Checks MongoDB for overlapping `Confirmed` bookings on the same studio, date, and time window before creating a reservation—returning a `409 Conflict` error if a slot collision occurs.
- **Full Studio CRUD & Filtering:** Supports category filtering, case-insensitive title/location search, top-6 featured studio queries, owner-specific listing retrieval, updates (`PATCH`), and deletions (`DELETE`).
- **Booking Lifecycle Management:** Creates reservations in `Pending` status, fetches user-specific booking histories, and allows cancellation (`Pending` to `Cancelled`).
- **Persistent Wishlist System:** Toggles and retrieves saved studio IDs per authenticated user in MongoDB.

---

## Tech Stack

- **Runtime & Framework:** Node.js, Express.js
- **Database:** MongoDB (Native Node.js Driver)
- **Authentication & Security:** `jose` (Remote JWKS JWT Verification), `cookie-parser`, `cors` (`credentials: true`)
- **Configuration & Deployment:** `dotenv`, Vercel Serverless (`vercel.json`)

---

## API Endpoints Overview

### Public Endpoints
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Server health check |
| `GET` | `/api/studios` | Fetch all studios (supports `?category=` and `?search=` query params) |
| `GET` | `/api/studios/featured` | Fetch top 6 featured studios sorted by rating and recency |
| `GET` | `/api/studios/:id` | Fetch detailed information for a single studio |

### Protected Endpoints (Requires Valid JWT / HTTPOnly Cookie)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/my-listings/:email` | Fetch studios created by a specific host |
| `POST` | `/api/studios` | Create a new studio listing |
| `PATCH` | `/api/studios/:id` | Update an existing studio listing |
| `DELETE` | `/api/studios/:id` | Delete a studio listing |
| `POST` | `/api/bookings` | Create a new booking with double-booking conflict validation |
| `GET` | `/api/my-bookings/:email` | Fetch all bookings made by a specific user |
| `PATCH` | `/api/bookings/:id/cancel` | Cancel a `Pending` booking |
| `POST` | `/api/wishlist/toggle` | Add or remove a studio from the user's wishlist |
| `GET` | `/api/wishlist/:email` | Retrieve saved studio IDs for a user |

---

## Local Setup & Installation Guide

### Prerequisites
- **Node.js** (v18+ recommended)
- **MongoDB Atlas** cluster URI (or local MongoDB instance)
- Running instance of the [StudioSpace Frontend](https://github.com/BonyAminAIUB/StudiioSpace-Frontend) (for JWKS token verification)

### Step-by-Step Setup

1. **Install dependencies:**
   ```bash
   npm install
   