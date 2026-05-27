const bcrypt = require("bcryptjs");

const round = (value, decimals = 2) => Number(value.toFixed(decimals));

function suitability(reading) {
  let score = 5;
  if (reading.turbidityNTU > 10) score -= 2;
  else if (reading.turbidityNTU > 5) score -= 1;
  if (reading.phLevel < 6 || reading.phLevel > 8.5) score -= 2;
  else if (reading.phLevel < 6.5 || reading.phLevel > 8) score -= 1;
  if (reading.temperatureC > 32) score -= 1;
  return Math.max(1, score);
}

function qualityFor(score) {
  if (score >= 4) return { label: "Safe for reuse", color: "green" };
  if (score >= 3) return { label: "Treat before reuse", color: "yellow" };
  return { label: "Reuse paused", color: "red" };
}

async function createStore() {
  const now = Date.now();
  const users = [
    {
      userID: 1,
      fullName: "Maria Santos",
      email: "homeowner@aquacycle.app",
      passwordHash: await bcrypt.hash("Water123!", 10),
      userRole: "Homeowner",
      householdAddress: "23 Riverside Drive, Cebu City",
      registrationDate: new Date(now - 1000 * 60 * 60 * 24 * 42).toISOString(),
      isActive: true,
      lastLogin: null,
      notifPreferences: { push: true, email: true, overflow: true, contamination: true, maintenance: true }
    },
    {
      userID: 2,
      fullName: "AquaCycle Administrator",
      email: "admin@aquacycle.app",
      passwordHash: await bcrypt.hash("Admin123!", 10),
      userRole: "Administrator",
      householdAddress: "Operations Center",
      registrationDate: new Date(now - 1000 * 60 * 60 * 24 * 90).toISOString(),
      isActive: true,
      lastLogin: null,
      notifPreferences: { push: true, email: true }
    },
    {
      userID: 3,
      fullName: "Lina Cruz",
      email: "lina@example.com",
      passwordHash: await bcrypt.hash("Water123!", 10),
      userRole: "Homeowner",
      householdAddress: "General Santos City",
      registrationDate: new Date(now - 1000 * 60 * 60 * 24 * 8).toISOString(),
      isActive: true,
      lastLogin: null,
      notifPreferences: { push: true }
    }
  ];

  const sources = [
    { sourceID: 1, userID: 1, sourceName: "Main Shower", sourceType: "Shower", installDate: "2025-04-10", location: "Bathroom", isActive: true },
    { sourceID: 2, userID: 1, sourceName: "Laundry Outlet", sourceType: "Laundry", installDate: "2025-04-10", location: "Utility Area", isActive: true },
    { sourceID: 3, userID: 3, sourceName: "Kitchen Sink", sourceType: "Sink", installDate: "2025-05-02", location: "Kitchen", isActive: true }
  ];

  const readings = [];
  for (let index = 24; index >= 0; index -= 1) {
    const timestamp = new Date(now - index * 60 * 60).toISOString();
    readings.push({
      readingID: readings.length + 1,
      sourceID: 1,
      readingTimestamp: timestamp,
      flowRateLPM: round(4.2 + Math.sin(index) * 1.3),
      volumeLiters: round(126 - index * 2.4),
      turbidityNTU: round(3.4 + (index % 5) * 0.35),
      phLevel: round(7.05 + Math.sin(index / 2) * 0.18),
      temperatureC: round(26.1 + Math.cos(index / 3) * 0.7)
    });
    readings.push({
      readingID: readings.length + 1,
      sourceID: 2,
      readingTimestamp: timestamp,
      flowRateLPM: round(3.1 + Math.cos(index) * 0.8),
      volumeLiters: round(91 - index * 1.7),
      turbidityNTU: round(6.4 + (index % 3) * 0.4),
      phLevel: round(7.4 + Math.cos(index / 2) * 0.2),
      temperatureC: round(27.2 + Math.sin(index / 3) * 0.5)
    });
  }

  const latest = readings[readings.length - 2];
  const recommendations = [
    {
      recommendID: 1,
      userID: 1,
      readingID: latest.readingID,
      recommendationType: "Toilet Flushing",
      description: "Sufficient treated greywater is available for two flush cycles.",
      estimatedVolumeL: 12,
      suitabilityScore: 5,
      generatedAt: new Date(now - 1000 * 60 * 16).toISOString(),
      wasActedOn: false
    },
    {
      recommendID: 2,
      userID: 1,
      readingID: latest.readingID,
      recommendationType: "Garden Irrigation",
      description: "Irrigate non-edible garden plants this evening.",
      estimatedVolumeL: 35,
      suitabilityScore: 4,
      generatedAt: new Date(now - 1000 * 60 * 55).toISOString(),
      wasActedOn: false
    }
  ];

  const treatmentLogs = [
    { logID: 1, sourceID: 1, userID: 1, treatmentType: "Filtration + UV", startTime: new Date(now - 86400000).toISOString(), endTime: new Date(now - 85200000).toISOString(), volumeTreatedL: 48, resultStatus: "Passed" },
    { logID: 2, sourceID: 2, userID: 1, treatmentType: "Filtration", startTime: new Date(now - 172800000).toISOString(), endTime: new Date(now - 171900000).toISOString(), volumeTreatedL: 31, resultStatus: "Partial" }
  ];

  const devices = [
    { deviceID: "GW-1001", userID: 1, name: "Home IoT Gateway", type: "Gateway", status: "Online", battery: null, firmware: "2.4.1", lastSeen: new Date(now - 20000).toISOString() },
    { deviceID: "SN-2001", userID: 1, name: "Main Shower Sensor", type: "Flow + Quality Sensor", status: "Online", battery: 91, firmware: "1.8.0", lastSeen: new Date(now - 12000).toISOString() },
    { deviceID: "VL-3001", userID: 1, name: "Irrigation Valve", type: "Automated Valve", status: "Online", battery: 76, firmware: "1.5.2", lastSeen: new Date(now - 33000).toISOString() },
    { deviceID: "SN-2008", userID: 3, name: "Sink Sensor", type: "Quality Sensor", status: "Maintenance", battery: 18, firmware: "1.7.4", lastSeen: new Date(now - 760000).toISOString() }
  ];

  const alerts = [
    { alertID: 1, userID: 1, severity: "warning", title: "Filter maintenance due", message: "Replace the carbon filter within 6 days.", createdAt: new Date(now - 3600000).toISOString(), read: false },
    { alertID: 2, userID: 1, severity: "info", title: "Treatment completed", message: "48 L passed filtration and UV treatment.", createdAt: new Date(now - 86400000).toISOString(), read: true }
  ];

  const maintenance = [
    { taskID: 1, title: "Gateway firmware rollout", schedule: "2026-05-30 01:00", scope: "All gateways", status: "Scheduled" },
    { taskID: 2, title: "Cloud database backup", schedule: "Daily 02:00", scope: "AWS RDS", status: "Active" }
  ];

  return { users, sources, readings, recommendations, treatmentLogs, devices, alerts, maintenance, nextReadingID: readings.length + 1, nextRecommendID: 3, nextUserID: 4 };
}

function publicUser(user) {
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

function userSources(store, userID) {
  return store.sources.filter((source) => source.userID === userID);
}

function readingsForUser(store, userID) {
  const ids = new Set(userSources(store, userID).map((source) => source.sourceID));
  return store.readings.filter((reading) => ids.has(reading.sourceID));
}

function latestReadingForSource(store, sourceID) {
  return store.readings.filter((reading) => reading.sourceID === sourceID).at(-1);
}

function simulateReadings(store, userID) {
  const tick = Date.now() / 1000;
  userSources(store, userID).filter((source) => source.isActive).forEach((source, index) => {
    const previous = latestReadingForSource(store, source.sourceID);
    if (!previous || Date.now() - new Date(previous.readingTimestamp).getTime() > 8000) {
      const reading = {
        readingID: store.nextReadingID++,
        sourceID: source.sourceID,
        readingTimestamp: new Date().toISOString(),
        flowRateLPM: round(3.2 + index + Math.sin(tick + index) * 0.75),
        volumeLiters: round((previous?.volumeLiters || 0) + 0.45 + index * 0.12),
        turbidityNTU: round(3.7 + index * 2 + Math.abs(Math.sin(tick / 3)) * 0.9),
        phLevel: round(7.1 + Math.sin(tick / 8 + index) * 0.18),
        temperatureC: round(26.4 + Math.cos(tick / 6 + index) * 0.55)
      };
      store.readings.push(reading);
    }
  });
}

module.exports = { createStore, publicUser, userSources, readingsForUser, latestReadingForSource, simulateReadings, suitability, qualityFor };
