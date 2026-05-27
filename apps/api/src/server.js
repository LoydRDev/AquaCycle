require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const {
  createStore,
  publicUser,
  userSources,
  readingsForUser,
  latestReadingForSource,
  simulateReadings,
  suitability,
  qualityFor
} = require("./store");

const PORT = Number(process.env.PORT || 4000);
const JWT_SECRET = process.env.JWT_SECRET || "aquacycle-demo-change-in-production";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "12h";

async function start() {
  const store = await createStore();
  const app = express();
  app.use(cors());
  app.use(express.json());

  function tokenFor(user) {
    return jwt.sign({ userID: user.userID, role: user.userRole }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
  }

  function authenticate(req, res, next) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const user = store.users.find((entry) => entry.userID === payload.userID && entry.isActive);
      if (!user) return res.status(401).json({ message: "Account is unavailable." });
      req.user = user;
      next();
    } catch {
      res.status(401).json({ message: "Authentication required." });
    }
  }

  function adminOnly(req, res, next) {
    if (req.user.userRole !== "Administrator") return res.status(403).json({ message: "Administrator access required." });
    next();
  }

  app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "AquaCycle API", timestamp: new Date().toISOString() }));

  app.post("/api/auth/login", async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const user = store.users.find((entry) => entry.email.toLowerCase() === email);
    if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }
    user.lastLogin = new Date().toISOString();
    res.json({ token: tokenFor(user), user: publicUser(user) });
  });

  app.post("/api/auth/register", async (req, res) => {
    const { fullName, email, password, householdAddress } = req.body;
    if (!fullName || !email || !password || !householdAddress) return res.status(400).json({ message: "All registration fields are required." });
    if (store.users.some((entry) => entry.email.toLowerCase() === String(email).toLowerCase())) return res.status(409).json({ message: "Email address is already registered." });
    if (String(password).length < 8) return res.status(400).json({ message: "Password must contain at least 8 characters." });
    const user = {
      userID: store.nextUserID++,
      fullName: String(fullName).trim(),
      email: String(email).trim().toLowerCase(),
      passwordHash: await bcrypt.hash(String(password), 10),
      userRole: "Homeowner",
      householdAddress: String(householdAddress).trim(),
      registrationDate: new Date().toISOString(),
      isActive: true,
      lastLogin: new Date().toISOString(),
      notifPreferences: { push: true, email: true, overflow: true, contamination: true, maintenance: true }
    };
    store.users.push(user);
    res.status(201).json({ token: tokenFor(user), user: publicUser(user) });
  });

  app.get("/api/me", authenticate, (req, res) => res.json(publicUser(req.user)));

  app.get("/api/dashboard", authenticate, (req, res) => {
    if (req.user.userRole === "Administrator") {
      const totalSavings = store.treatmentLogs.reduce((total, item) => total + item.volumeTreatedL, 0);
      return res.json({
        registeredHouseholds: store.users.filter((user) => user.userRole === "Homeowner").length,
        activeDevices: store.devices.filter((device) => device.status === "Online").length,
        waterSavedLiters: totalSavings,
        pendingMaintenance: store.devices.filter((device) => device.status !== "Online").length
      });
    }
    simulateReadings(store, req.user.userID);
    const sources = userSources(store, req.user.userID);
    const latest = sources.map((source) => latestReadingForSource(store, source.sourceID)).filter(Boolean);
    const volume = latest.reduce((total, reading) => total + reading.volumeLiters, 0);
    const scores = latest.map(suitability);
    const score = scores.length ? Math.min(...scores) : 1;
    const today = store.treatmentLogs.filter((log) => log.userID === req.user.userID).reduce((total, log) => total + log.volumeTreatedL, 0);
    res.json({
      tankLevelPercent: Math.min(100, Math.round((volume / 250) * 100)),
      storedVolumeLiters: roundValue(volume),
      reusableTodayLiters: roundValue(today),
      quality: qualityFor(score),
      unresolvedAlerts: store.alerts.filter((alert) => alert.userID === req.user.userID && !alert.read).length
    });
  });

  app.get("/api/monitoring", authenticate, (req, res) => {
    simulateReadings(store, req.user.userID);
    const sourceData = userSources(store, req.user.userID).map((source) => {
      const latest = latestReadingForSource(store, source.sourceID);
      return { ...source, latest, quality: qualityFor(suitability(latest)) };
    });
    const chart = readingsForUser(store, req.user.userID).slice(-20).map((reading) => ({
      timestamp: reading.readingTimestamp,
      flowRateLPM: reading.flowRateLPM,
      volumeLiters: reading.volumeLiters
    }));
    res.json({ sources: sourceData, chart });
  });

  app.get("/api/recommendations", authenticate, (req, res) => {
    res.json(store.recommendations.filter((item) => item.userID === req.user.userID).sort((a, b) => new Date(b.generatedAt) - new Date(a.generatedAt)));
  });

  app.post("/api/recommendations/:id/activate", authenticate, (req, res) => {
    const recommendation = store.recommendations.find((item) => item.recommendID === Number(req.params.id) && item.userID === req.user.userID);
    if (!recommendation) return res.status(404).json({ message: "Recommendation not found." });
    recommendation.wasActedOn = true;
    const source = userSources(store, req.user.userID)[0];
    store.treatmentLogs.unshift({
      logID: store.treatmentLogs.length + 1,
      sourceID: source.sourceID,
      userID: req.user.userID,
      treatmentType: `Valve activation: ${recommendation.recommendationType}`,
      startTime: new Date().toISOString(),
      endTime: null,
      volumeTreatedL: recommendation.estimatedVolumeL,
      resultStatus: "Passed"
    });
    res.json({ message: "Automated valve opened successfully.", recommendation });
  });

  app.get("/api/history", authenticate, (req, res) => {
    res.json({
      treatments: store.treatmentLogs.filter((item) => item.userID === req.user.userID),
      alerts: store.alerts.filter((item) => item.userID === req.user.userID)
    });
  });

  app.get("/api/settings", authenticate, (req, res) => {
    res.json({
      notifications: req.user.notifPreferences,
      thresholds: { turbidityNTU: 10, phMin: 6, phMax: 8.5, maxTankPercent: 92 },
      devices: store.devices.filter((device) => device.userID === req.user.userID),
      schedule: { irrigationEnabled: true, irrigationTime: "18:30" }
    });
  });

  app.put("/api/settings/notifications", authenticate, (req, res) => {
    req.user.notifPreferences = { ...req.user.notifPreferences, ...req.body };
    res.json({ notifications: req.user.notifPreferences });
  });

  app.get("/api/admin/users", authenticate, adminOnly, (_req, res) => res.json(store.users.filter((user) => user.userRole === "Homeowner").map(publicUser)));

  app.patch("/api/admin/users/:id/status", authenticate, adminOnly, (req, res) => {
    const user = store.users.find((entry) => entry.userID === Number(req.params.id) && entry.userRole === "Homeowner");
    if (!user) return res.status(404).json({ message: "User not found." });
    user.isActive = Boolean(req.body.isActive);
    res.json(publicUser(user));
  });

  app.get("/api/admin/devices", authenticate, adminOnly, (_req, res) => res.json(store.devices));

  app.get("/api/admin/reports", authenticate, adminOnly, (_req, res) => {
    res.json({
      savingsByMonth: [
        { month: "Jan", liters: 930 },
        { month: "Feb", liters: 1080 },
        { month: "Mar", liters: 1195 },
        { month: "Apr", liters: 1410 },
        { month: "May", liters: 1578 }
      ],
      sensorUptimePercent: 98.6,
      completedTreatments: store.treatmentLogs.length
    });
  });

  app.get("/api/admin/maintenance", authenticate, adminOnly, (_req, res) => res.json(store.maintenance));

  app.use((_req, res) => res.status(404).json({ message: "Endpoint not found." }));

  app.listen(PORT, () => {
    console.log(`AquaCycle API listening on http://localhost:${PORT}/api`);
  });
}

function roundValue(value) {
  return Number(value.toFixed(1));
}

start().catch((error) => {
  console.error("Unable to start AquaCycle API", error);
  process.exitCode = 1;
});
