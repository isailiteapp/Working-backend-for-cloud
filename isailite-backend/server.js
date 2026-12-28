require("dotenv").config();
const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
app.use(cors());
app.use(express.json());

// Config
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/isailite";
const JWT_SECRET = process.env.JWT_SECRET || "isailite_super_secret_key_2026";

// GitHub Audio Repo Config
const GITHUB_OWNER = "isailiteapp";
const GITHUB_REPO = "isailite-audio";
const GITHUB_BRANCH = "main";

// Simple in-memory cache so we don't hit GitHub API rate limits
let cachedTracks = [];
let lastFetched = 0;
const CACHE_MS = 5 * 60 * 1000; // 5 minutes

// Connect to MongoDB (Users / Auth Only)
mongoose
  .connect(MONGO_URI)
  .then(() => console.log("MongoDB connected (Auth only)"))
  .catch((err) => console.error("MongoDB connection error:", err.message));

// --------------------
// User Model (MongoDB)
// --------------------
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);
const User = mongoose.models.User || mongoose.model("User", userSchema);

// --------------------
// Health Check
// --------------------
app.get("/", (req, res) => {
  res.json({ status: "IsaiLite backend running (MongoDB Auth + GitHub Audio)" });
});

// --------------------
// Track Route (Recursive GitHub Scan via jsDelivr)
// --------------------
app.get("/api/tracks", async (req, res) => {
  try {
    const now = Date.now();
    const forceRefresh = req.query.refresh === "true";

    if (!forceRefresh && cachedTracks.length > 0 && now - lastFetched < CACHE_MS) {
      return res.json(cachedTracks);
    }

    const url = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/trees/${GITHUB_BRANCH}?recursive=1`;
    const response = await fetch(url, {
      headers: { "User-Agent": "IsaiLite-Backend" },
    });

    if (!response.ok) {
      if (cachedTracks.length > 0) return res.json(cachedTracks);
      return res.status(response.status).json({ message: "Failed to load songs from GitHub." });
    }

    const data = await response.json();
    const tree = data.tree || [];

    const tracks = tree
      .filter((item) => item.type === "blob" && /\.(mp3|m4a|wav)$/i.test(item.path))
      .map((item, index) => {
        const parts = item.path.split("/");
        const fileName = parts.pop();
        const folderName =
          parts.length > 0
            ? parts.join(" / ").replace(/[-_]+/g, " ")
            : "GitHub Library";

        const cleanTitle = fileName
          .replace(/\.(mp3|m4a|wav)$/i, "")
          .replace(/[-_]+/g, " ")
          .trim();

        const encodedPath = item.path
          .split("/")
          .map(encodeURIComponent)
          .join("/");

        return {
          _id: item.sha || String(index),
          title: cleanTitle,
          artist: "IsaiLite",
          album: folderName,
          durationLabel: "MP3",
          accentStart: "#FF3B66",
          accentEnd: "#5D2A6B",
          audioUrl: `https://cdn.jsdelivr.net/gh/${GITHUB_OWNER}/${GITHUB_REPO}@${GITHUB_BRANCH}/${encodedPath}`,
        };
      });

    cachedTracks = tracks;
    lastFetched = now;
    res.json(tracks);
  } catch (err) {
    if (cachedTracks.length > 0) return res.json(cachedTracks);
    res.status(500).json({ message: "Error reading GitHub songs", error: err.message });
  }
});

// --------------------
// Auth Routes (MongoDB)
// --------------------
app.post("/api/auth/register", async (req, res) => {
  try {require("dotenv").config();
const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
app.use(cors());
app.use(express.json());

// Config
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/isailite";
const JWT_SECRET = process.env.JWT_SECRET || "isailite_super_secret_key_2026";
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";

// GitHub Audio Repo Config
const GITHUB_OWNER = "isailiteapp";
const GITHUB_REPO = "isailite-audio";
const GITHUB_BRANCH = "main";

// Simple in-memory cache so we don't hit GitHub API rate limits
let cachedTracks = [];
let lastFetched = 0;
const CACHE_MS = 5 * 60 * 1000; // 5 minutes

// Connect to MongoDB (Users / Auth Only)
mongoose
  .connect(MONGO_URI)
  .then(() => console.log("MongoDB connected (Auth only)"))
  .catch((err) => console.error("MongoDB connection error:", err.message));

// --------------------
// User Model (MongoDB)
// --------------------
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);
const User = mongoose.models.User || mongoose.model("User", userSchema);

// --------------------
// Health Check
// --------------------
app.get("/", (req, res) => {
  res.json({ status: "IsaiLite backend running (MongoDB Auth + GitHub Audio)" });
});

// --------------------
// Track Route (Recursive GitHub Scan via jsDelivr)
// --------------------
app.get("/api/tracks", async (req, res) => {
  try {
    const now = Date.now();
    const forceRefresh = req.query.refresh === "true";

    if (!forceRefresh && cachedTracks.length > 0 && now - lastFetched < CACHE_MS) {
      return res.json(cachedTracks);
    }

    const url = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/trees/${GITHUB_BRANCH}?recursive=1`;
    const headers = { "User-Agent": "IsaiLite-Backend" };
    if (GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
    }

    const response = await fetch(url, { headers });

    if (!response.ok) {
      if (cachedTracks.length > 0) return res.json(cachedTracks);
      const errText = await response.text();
      return res.status(response.status).json({
        message: "Failed to load songs from GitHub.",
        status: response.status,
        details: errText,
      });
    }

    const data = await response.json();
    const tree = data.tree || [];

    const tracks = tree
      .filter((item) => item.type === "blob" && /\.(mp3|m4a|wav)$/i.test(item.path))
      .map((item, index) => {
        const parts = item.path.split("/");
        const fileName = parts.pop();
        const folderName =
          parts.length > 0
            ? parts.join(" / ").replace(/[-_]+/g, " ")
            : "GitHub Library";

        const cleanTitle = fileName
          .replace(/\.(mp3|m4a|wav)$/i, "")
          .replace(/[-_]+/g, " ")
          .trim();

        const encodedPath = item.path
          .split("/")
          .map(encodeURIComponent)
          .join("/");

        return {
          _id: item.sha || String(index),
          title: cleanTitle,
          artist: "IsaiLite",
          album: folderName,
          durationLabel: "MP3",
          accentStart: "#FF3B66",
          accentEnd: "#5D2A6B",
          audioUrl: `https://cdn.jsdelivr.net/gh/${GITHUB_OWNER}/${GITHUB_REPO}@${GITHUB_BRANCH}/${encodedPath}`,
        };
      });

    cachedTracks = tracks;
    lastFetched = now;
    res.json(tracks);
  } catch (err) {
    if (cachedTracks.length > 0) return res.json(cachedTracks);
    res.status(500).json({ message: "Error reading GitHub songs", error: err.message });
  }
});

// --------------------
// Auth Routes (MongoDB)
// --------------------
app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ message: "Email is already registered." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash });
    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: "30d" });

    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error during registration.", error: err.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: "30d" });

    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error during login.", error: err.message });
  }
});

// --------------------
// Start Server
// --------------------
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ message: "Email is already registered." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash });
    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: "30d" });

    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error during registration.", error: err.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: "30d" });

    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error during login.", error: err.message });
  }
});

// --------------------
// Start Server
// --------------------
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});