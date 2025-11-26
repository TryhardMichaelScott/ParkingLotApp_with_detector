// server.js
const express = require("express");
const fs = require("fs");
const http = require("http");
const { Server } = require("socket.io");
const bodyParser = require("body-parser");
const path = require("path");
const cors = require("cors");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }, // 給 Socket.IO 用
});

// ⭐ Render 會用 process.env.PORT，沒值才用 4000（本機）
const PORT = process.env.PORT || 4000;

const DATA_FILE = path.join(__dirname, "parkingData.json");
const LOG_FILE = path.join(__dirname, "parkingHistory.json");

// 💰 計費參數（可自行調整）
const RATE_PER_HOUR = 40;      // 40 元 / 小時
const BILLING_UNIT_MIN = 30;   // 每 30 分鐘一單位

app.use(bodyParser.json());
app.use(cors()); // 給 REST API 用（web 版也能直接打）

// Simple health check，給 Render 判斷服務是否存活
app.get("/", (req, res) => {
  res.send("Parking lot server is running");
});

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

// 共用讀寫 helper
function load(filePath, fallback) {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2));
    return fallback;
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch {
    fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2));
    return fallback;
  }
}

const loadParkingData = () => load(DATA_FILE, getInitData());
const saveParkingData = (data) =>
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

const loadLogs = () => load(LOG_FILE, []);
const saveLogs = (logs) =>
  fs.writeFileSync(LOG_FILE, JSON.stringify(logs, null, 2));

/** 後端計費邏輯 */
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

/** API：查詢目前所有車位狀態 */
app.get("/api/spots", (req, res) => {
  res.json(loadParkingData());
});

/** API：查詢歷史紀錄（每一車次進出時間 & 費用） */
app.get("/api/history", (req, res) => {
  res.json(loadLogs());
});

/**
 * API：detector.py 更新單一車位
 * body: { id: "A1", status: "empty" | "occupied" }
 */
app.post("/api/update", (req, res) => {
  const { id, status } = req.body;
  if (!id || !["empty", "occupied"].includes(status)) {
    return res.status(400).json({ error: "Invalid payload" });
  }

  const data = loadParkingData();
  const logs = loadLogs();

  const spot = data.spots.find((s) => s.id === id);
  if (!spot) return res.status(404).json({ error: "Spot not found" });

  const now = new Date().toISOString();
  const prevStatus = spot.status;

  // ---- 狀態切換 ----
  spot.status = status;

  if (prevStatus !== "occupied" && status === "occupied") {
    // 🚗 車子剛停入 → 記下開始時間
    spot.occupiedSince = now;
  } else if (prevStatus === "occupied" && status === "empty") {
    // 🚪 車子離場 → 計算費用並寫入歷史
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

  // 即時推播給前端
  io.emit("update", spot);
  res.json({ success: true });
});

/** WebSocket：前端即時連線 */
io.on("connection", (socket) => {
  console.log("🔌 Client connected");
  socket.emit("init", loadParkingData());

  socket.on("disconnect", () => {
    console.log("❎ Client disconnected");
  });
});

server.listen(PORT, "0.0.0.0", () =>
  console.log(`🚀 Server running on port ${PORT}`)
);
