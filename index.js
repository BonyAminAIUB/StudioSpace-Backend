import 'dotenv/config';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import express from 'express';
import { MongoClient, ObjectId } from 'mongodb';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const app = express();
const PORT = process.env.PORT || 8000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';

// Middleware
app.use(
  cors({
    origin: [CLIENT_URL],
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// Cache JWKS globally so it doesn't re-fetch on every single request
const JWKS = createRemoteJWKSet(new URL(`${CLIENT_URL}/api/auth/jwks`));

const client = new MongoClient(process.env.MONGODB_URI, {
  maxPoolSize: 10,
  minPoolSize: 2,
});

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
const wishlistCollection = db.collection('wishlist');

// Create Indexes once at startup for fast queries & sorting
async function ensureIndexes() {
  try {
    await Promise.all([
      studioCollection.createIndex({ category: 1 }),
      studioCollection.createIndex({ rating: -1, createdAt: -1 }),
      studioCollection.createIndex({ ownerEmail: 1, createdAt: -1 }),
      bookingCollection.createIndex({ userEmail: 1, createdAt: -1 }),
      bookingCollection.createIndex({ studioId: 1, date: 1, status: 1 }),
      wishlistCollection.createIndex({ userEmail: 1, studioId: 1 }),
    ]);
  } catch (err) {
    console.error('Index creation warning:', err);
  }
}
ensureIndexes();

// JWT Verification Middleware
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

    const token = bearerToken || cookieToken;

    if (!token) {
      return res.status(401).send({ message: 'Unauthorized: No token provided.' });
    }

    const { payload } = await jwtVerify(token, JWKS);
    req.user = payload;
    next();
  } catch (error) {
    return res.status(401).send({ message: 'Unauthorized: Invalid token.' });
  }
};

// Projection for studio cards (excludes heavy overview text in list views)
const studioCardProjection = {
  title: 1,
  category: 1,
  hourlyRate: 1,
  securityDeposit: 1,
  maxCapacity: 1,
  location: 1,
  imageUrl: 1,
  amenities: 1,
  rating: 1,
  reviewsCount: 1,
  ownerEmail: 1,
  createdAt: 1,
};

// STUDIOS ROUTES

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

    const result = await studioCollection
      .find(query)
      .project(studioCardProjection)
      .sort({ createdAt: -1 })
      .toArray();

    res.send(result);
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch studios.' });
  }
});

app.get('/api/studios/featured', async (req, res) => {
  try {
    const result = await studioCollection
      .find({})
      .project(studioCardProjection)
      .sort({ rating: -1, createdAt: -1 })
      .limit(6)
      .toArray();

    res.send(result);
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch featured studios.' });
  }
});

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

// BOOKINGS ROUTES

app.post('/api/bookings', verifyToken, async (req, res) => {
  try {
    const { studioId, date, startTime, endTime, ...rest } = req.body;

    if (!studioId || !date || !startTime || !endTime) {
      return res
        .status(400)
        .send({ message: 'Studio ID, date, start time, and end time are required.' });
    }

    const conflictingBooking = await bookingCollection.findOne({
      studioId,
      date,
      status: 'Confirmed',
      $and: [{ startTime: { $lt: endTime } }, { endTime: { $gt: startTime } }],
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

app.get('/api/my-bookings/:email', verifyToken, async (req, res) => {
  try {
    const { email } = req.params;
    const result = await bookingCollection
      .find({ userEmail: email })
      .sort({ createdAt: -1 })
      .toArray();
    res.send(result);
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch your bookings.' });
  }
});

app.patch('/api/bookings/:id/cancel', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: 'Invalid booking ID.' });
    }

    const result = await bookingCollection.updateOne(
      { _id: new ObjectId(id), status: 'Pending' },
      { $set: { status: 'Cancelled', cancelledAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return res.status(400).send({ message: 'Only pending bookings can be cancelled.' });
    }

    res.send({ message: 'Booking cancelled successfully.' });
  } catch (error) {
    res.status(500).send({ message: 'Failed to cancel booking.' });
  }
});

// WISHLIST ROUTES

app.post('/api/wishlist/toggle', verifyToken, async (req, res) => {
  try {
    const { userEmail, studioId } = req.body;
    if (!userEmail || !studioId) {
      return res.status(400).send({ message: 'User email and studio ID are required.' });
    }

    const existing = await wishlistCollection.findOne({ userEmail, studioId });

    if (existing) {
      await wishlistCollection.deleteOne({ _id: existing._id });
      return res.send({ saved: false, message: 'Removed from saved studios.' });
    } else {
      await wishlistCollection.insertOne({ userEmail, studioId, savedAt: new Date() });
      return res.status(201).send({ saved: true, message: 'Saved to wishlist.' });
    }
  } catch (error) {
    res.status(500).send({ message: 'Failed to update wishlist.' });
  }
});

app.get('/api/wishlist/:email', verifyToken, async (req, res) => {
  try {
    const { email } = req.params;
    const items = await wishlistCollection.find({ userEmail: email }).toArray();
    res.send(items.map((item) => item.studioId));
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch saved studios.' });
  }
});

// HEALTH CHECK

app.get('/', (req, res) => {
  res.send({ message: 'StudioSpace Server is running!' });
});

app.listen(PORT, () => {
  console.log(`StudioSpace Server is running at port ${PORT}`);
});

export default app;
