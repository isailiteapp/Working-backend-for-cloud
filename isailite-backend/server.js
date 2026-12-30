require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;
const JWT_SECRET = process.env.JWT_SECRET || 'isailite_change_me_secret';
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || '';
const GITHUB_OWNER = 'isailiteapp';
const GITHUB_REPO = 'isailite-audio';
const GITHUB_BRANCH = 'main';

// ------------------------------------------------------------------
// MongoDB Connection & Schema
// ------------------------------------------------------------------
mongoose
  .connect(MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch((err) => console.error('MongoDB connection error:', err));

const playlistSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    trackIds: { type: [String], default: [] },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, default: '' },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    favorites: { type: [String], default: [] },
    playlists: { type: [playlistSchema], default: [] },
  },
  { timestamps: true }
);

const User = mongoose.model('User', userSchema);

// ------------------------------------------------------------------
// Auth Middleware
// ------------------------------------------------------------------
function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) return res.status(401).json({ error: 'Missing auth token' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// ------------------------------------------------------------------
// Helpers: Title / Album Cleanup & GitHub Recursive Audio Scan
// ------------------------------------------------------------------
let trackCache = { data: null, timestamp: 0 };
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function cleanAlbumName(rawFolder) {
  if (!rawFolder || rawFolder === '.' || rawFolder === '/') return 'Album Songs';
  return rawFolder
    .replace(/[-_ ]*(128|192|256|320)\s*kbps/gi, '')
    .replace(/[-_ ]*flac/gi, '')
    .replace(/[-_]+/g, ' ')
    .trim() || 'Album Songs';
}

function cleanTrackTitle(fileName) {
  return fileName
    .replace(/\.(mp3|m4a|wav)$/i, '')
    .replace(/[-_ ]*(MassTamilan(\.\w+)?|Starmusiq(\.\w+)?|Isaimini(\.\w+)?|Kuttyweb(\.\w+)?|Tamilanda(\.\w+)?)/gi, '')
    .replace(/[-_ ]*(128|192|256|320)\s*kbps/gi, '')
    .replace(/[-_ ]*flac/gi, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function fetchRepoTracks() {
  const now = Date.now();
  if (trackCache.data && now - trackCache.timestamp < CACHE_TTL_MS) {
    return trackCache.data;
  }

  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'IsaiLite-Backend',
  };
  if (GITHUB_TOKEN) headers.Authorization = `Bearer ${GITHUB_TOKEN}`;

  const treeUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/trees/${GITHUB_BRANCH}?recursive=1`;
  const resp = await fetch(treeUrl, { headers });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`GitHub API ${resp.status}: ${text}`);
  }

  const json = await resp.json();
  const audioRegex = /\.(mp3|m4a|wav)$/i;
  const tracks = [];

  for (const item of json.tree || []) {
    if (item.type !== 'blob' || !audioRegex.test(item.path)) continue;

    const parts = item.path.split('/');
    const fileName = parts[parts.length - 1];
    const folder = parts.length > 1 ? parts[parts.length - 2] : '';

    const encodedPath = parts.map(encodeURIComponent).join('/');
    const audioUrl = `https://cdn.jsdelivr.net/gh/${GITHUB_OWNER}/${GITHUB_REPO}@${GITHUB_BRANCH}/${encodedPath}`;

    tracks.push({
      id: item.path,
      title: cleanTrackTitle(fileName),
      album: cleanAlbumName(folder),
      artist: 'Tamil Hits',
      url: audioUrl,
      path: item.path,
    });
  }

  trackCache = { data: tracks, timestamp: now };
  return tracks;
}

// ------------------------------------------------------------------
// Routes
// ------------------------------------------------------------------
app.get('/api/health', (req, res) => {
  res.status(200).json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/tracks', async (req, res) => {
  try {
    const tracks = await fetchRepoTracks();
    res.json({ tracks });
  } catch (err) {
    console.error('Error fetching tracks:', err.message);
    res.status(500).json({ error: 'Failed to load tracks' });
  }
});

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'Account already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: (name || normalizedEmail.split('@')[0]).trim(),
      email: normalizedEmail,
      passwordHash,
      favorites: [],
      playlists: [],
    });

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '90d' });
    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        favorites: user.favorites,
        playlists: user.playlists,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '90d' });
    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        favorites: user.favorites || [],
        playlists: user.playlists || [],
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Delete Account
app.delete('/api/auth/account', authMiddleware, async (req, res) => {
  try {
    await User.findByIdAndDelete(req.userId);
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete account error:', err);
    res.status(500).json({ error: 'Failed to delete account' });
  }
});

// Sync GET: Fetch favorites & playlists from MongoDB
app.get('/api/user/library', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('favorites playlists');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({
      favorites: user.favorites || [],
      playlists: user.playlists || [],
    });
  } catch (err) {
    console.error('Get library error:', err);
    res.status(500).json({ error: 'Failed to fetch library' });
  }
});

// Sync PUT: Save favorites & playlists to MongoDB
app.put('/api/user/library', authMiddleware, async (req, res) => {
  try {
    const { favorites, playlists } = req.body;
    const update = {};
    if (Array.isArray(favorites)) update.favorites = favorites;
    if (Array.isArray(playlists)) update.playlists = playlists;

    await User.findByIdAndUpdate(req.userId, update, { new: true });
    res.json({ ok: true });
  } catch (err) {
    console.error('Put library error:', err);
    res.status(500).json({ error: 'Failed to sync library' });
  }
});

app.listen(PORT, () => {
  console.log(`IsaiLite backend running on port ${PORT}`);
});