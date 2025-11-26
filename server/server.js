// server.js
const express = require("express");
const fs = require("fs");
const http = require("http");
const { Server } = require("socket.io");
const bodyParser = require("body-parser");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const PORT = 4000;
const DATA_FILE = path.join(__dirname, "parkingData.json");
const LOG_FILE = path.join(__dirname, "parkingHistory.json");

// 💰 計費參數（自行調整）
const RATE_PER_HOUR = 40; // 40 元 / 小時
const BILLING_UNIT_MIN = 30; // 每 30 分鐘一單位

app.use(bodyParser.json());

/** 初始化 52 格 **/
function getInitData() {
  const areas = { A: 19, B: 17, C: 16 };
  const spots = [];
  Object.entries(areas).forEach(([zone, count]) => {
    for (let i = 1; i <= count; i++) {
      spots.push({
        id: `${zone}${i}`,
        status: "empty",
        occupiedSince: null,
      });
    }
  });
  return { spots };
}

function load(dataFile, fallback) {
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify(fallback, null, 2));
    return fallback;
  }
  try {
    return JSON.parse(fs.readFileSync(dataFile, "utf-8"));
  } catch {
    fs.writeFileSync(dataFile, JSON.stringify(fallback, null, 2));
    return fallback;
  }
}

const loadParkingData = () => load(DATA_FILE, getInitData());
const saveParkingData = (d) =>
  fs.writeFileSync(DATA_FILE, JSON.stringify(d, null, 2));

const loadLogs = () => load(LOG_FILE, []);
const saveLogs = (d) =>
  fs.writeFileSync(LOG_FILE, JSON.stringify(d, null, 2));

/** 計費邏輯（後端計算） */
function calculateFee(startISO, endISO) {
  const start = new Date(startISO).getTime();
  const end = new Date(endISO).getTime();
  const diffMs = end - start;

  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  const units = Math.ceil(minutes / BILLING_UNIT_MIN);
  const feePerUnit = (RATE_PER_HOUR * BILLING_UNIT_MIN) / 60;

  return {
    minutes,
    fee: units * feePerUnit,
  };
}

/** API 查詢 */
app.get("/api/spots", (req, res) => {
  res.json(loadParkingData());
});

/** API 查詢歷史紀錄 */
app.get("/api/history", (req, res) => {
  res.json(loadLogs());
});

/**
 * detector.py 呼叫
 * body: { id: "A1", status: "empty" | "occupied" }
 */
app.post("/api/update", (req, res) => {
  const { id, status } = req.body;
  const data = loadParkingData();
  const logs = loadLogs();

  const spot = data.spots.find((s) => s.id === id);
  if (!spot) return res.status(404).json({ error: "Spot not found" });

  const now = new Date().toISOString();
  const prevStatus = spot.status;

  // ---- 狀態切換 ----
  spot.status = status;

  if (prevStatus !== "occupied" && status === "occupied") {
    // 🚗 車子停入 → 記錄進入時間
    spot.occupiedSince = now;
  } else if (prevStatus === "occupied" && status === "empty") {
    // 🚪 車子離開 → 計算費用並寫 log
    if (spot.occupiedSince) {
      const result = calculateFee(spot.occupiedSince, now);
      logs.push({
        id,
        start: spot.occupiedSince,
        end: now,
        durationMin: result.minutes,
        fee: result.fee,
      });
      saveLogs(logs);
    }
    spot.occupiedSince = null;
  }

  saveParkingData(data);

  io.emit("update", spot);
  res.json({ success: true });
});

/** WebSocket */
io.on("connection", (socket) => {
  socket.emit("init", loadParkingData());
  socket.on("disconnect", () => {});
});

server.listen(PORT, "0.0.0.0", () =>
  console.log(`🚀 Server running http://localhost:${PORT}`)
);
