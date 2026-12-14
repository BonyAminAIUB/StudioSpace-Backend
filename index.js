import 'dotenv/config';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import express from 'express';
import { MongoClient } from 'mongodb';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { MongoClient, ObjectId } from 'mongodb';

const app = express();
const PORT = process.env.PORT || 8000;

// Middleware (Configured for HTTPOnly Cookies)
app.use(
  cors({
    origin: [process.env.CLIENT_URL || 'http://localhost:3000'],
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

const client = new MongoClient(process.env.MONGODB_URI);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log('Successfully connected to MongoDB!');
    return client;
  } catch (err) {
    console.error('MongoDB Connection Error:', err);
  }
}

const mongoClient = await connectToMongoDB();

// StudioSpace Database & Collections
const db = mongoClient.db('studiospace');
const studioCollection = db.collection('studios');
const bookingCollection = db.collection('bookings');

// Challenge 1: JWT Verification Middleware (HTTPOnly Cookies + Bearer fallback)
const verifyToken = async (req, res, next) => {
  try {
    const cookieToken =
      req.cookies?.token ||
      req.cookies?.['better-auth.session_token'] ||
      req.cookies?.['__Secure-better-auth.session_token'];

    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.split(' ')[1]
      : null;

    const token = cookieToken || bearerToken;

    if (!token) {
      return res.status(401).send({ message: 'Unauthorized: No token provided.' });
    }

    const JWKS = createRemoteJWKSet(
      new URL(`${process.env.CLIENT_URL || 'http://localhost:3000'}/api/auth/jwks`)
    );

    const { payload } = await jwtVerify(token, JWKS);
    req.user = payload;
    next();
  } catch (error) {
    return res.status(401).send({ message: 'Unauthorized: Invalid token.' });
  }
};

// ==================== STUDIOS ROUTES (PART 1) ====================

// Get All Studios (With optional category & search filter for /studios)
app.get('/api/studios', async (req, res) => {
  try {
    const { category, search } = req.query;
    const query = {};

    if (category && category !== 'All Studios') {
      query.category = category;
    }
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } },
      ];
    }

    const result = await studioCollection.find(query).toArray();
    res.send(result);
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch studios.' });
  }
});

// Get Featured Studios (Top 6 for Home Page)
app.get('/api/studios/featured', async (req, res) => {
  try {
    const result = await studioCollection
      .find()
      .sort({ rating: -1, createdAt: -1 })
      .limit(6)
      .toArray();
    res.send(result);
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch featured studios.' });
  }
});

// Add New Studio (Protected by HTTPOnly JWT)
app.post('/api/studios', verifyToken, async (req, res) => {
  try {
    const studioData = {
      ...req.body,
      hourlyRate: Number(req.body.hourlyRate),
      securityDeposit: Number(req.body.securityDeposit),
      maxCapacity: Number(req.body.maxCapacity),
      rating: 5.0,
      reviewsCount: 0,
      createdAt: new Date(),
    };

    const result = await studioCollection.insertOne(studioData);
    res.status(201).send(result);
  } catch (error) {
    res.status(500).send({ message: 'Failed to create studio listing.' });
  }
});

// ==================== STUDIOS ROUTES (PART 2: DETAILS & MY LISTINGS) ====================

// Get Single Studio Details (/studios/[id])
app.get('/api/studios/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: 'Invalid studio ID.' });
    }

    const result = await studioCollection.findOne({ _id: new ObjectId(id) });
    if (!result) {
      return res.status(404).send({ message: 'Studio not found.' });
    }

    res.send(result);
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch studio details.' });
  }
});

// Get User-Owned Studio Listings (/my-listings)
app.get('/api/my-listings/:email', verifyToken, async (req, res) => {
  try {
    const { email } = req.params;
    const result = await studioCollection
      .find({ ownerEmail: email })
      .sort({ createdAt: -1 })
      .toArray();
    res.send(result);
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch your studio listings.' });
  }
});

// ==================== STUDIOS ROUTES (PART 3: UPDATE & DELETE) ====================

// Update Studio Listing (/studios/edit/[id])
app.patch('/api/studios/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: 'Invalid studio ID.' });
    }

    const {
      title,
      category,
      hourlyRate,
      securityDeposit,
      maxCapacity,
      location,
      imageUrl,
      amenities,
      overview,
    } = req.body;

    const result = await studioCollection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          title,
          category,
          hourlyRate: Number(hourlyRate),
          securityDeposit: Number(securityDeposit),
          maxCapacity: Number(maxCapacity),
          location,
          imageUrl,
          amenities,
          overview,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).send({ message: 'Studio not found.' });
    }

    res.send({ message: 'Studio updated successfully.', result });
  } catch (error) {
    res.status(500).send({ message: 'Failed to update studio.' });
  }
});

// Delete Studio Listing (Protected by HTTPOnly JWT)
app.delete('/api/studios/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: 'Invalid studio ID.' });
    }

    const result = await studioCollection.deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount === 0) {
      return res.status(404).send({ message: 'Studio not found.' });
    }

    res.send({ message: 'Studio deleted successfully.' });
  } catch (error) {
    res.status(500).send({ message: 'Failed to delete studio.' });
  }
});

// ==================== BOOKINGS ROUTES (PART 1: CREATE + DOUBLE-BOOKING CHECK) ====================

// Create Studio Booking (Protected + Challenge 2: Double-Booking Prevention)
app.post('/api/bookings', verifyToken, async (req, res) => {
  try {
    const { studioId, date, startTime, endTime, ...rest } = req.body;

    if (!studioId || !date || !startTime || !endTime) {
      return res.status(400).send({ message: 'Studio ID, date, start time, and end time are required.' });
    }

    // Challenge 2: Verify time overlap against existing "Confirmed" bookings in MongoDB
    const conflictingBooking = await bookingCollection.findOne({
      studioId,
      date,
      status: 'Confirmed',
      $and: [
        { startTime: { $lt: endTime } },
        { endTime: { $gt: startTime } },
      ],
    });

    if (conflictingBooking) {
      return res.status(409).send({
        message: 'Time slot collision! This studio already has a Confirmed booking during these hours.',
      });
    }

    const newBooking = {
      studioId,
      date,
      startTime,
      endTime,
      ...rest,
      status: 'Pending',
      createdAt: new Date(),
    };

    const result = await bookingCollection.insertOne(newBooking);
    res.status(201).send(result);
  } catch (error) {
    res.status(500).send({ message: 'Failed to save booking.' });
  }
});

app.get('/', (req, res) => {
  res.send({ message: 'StudioSpace Server is running!' });
});

app.listen(PORT, () => {
  console.log(`StudioSpace Server is running at port ${PORT}`);
});

export default app;