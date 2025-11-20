// server.js
const express = require("express");
const fs = require("fs");
const http = require("http");
const { Server } = require("socket.io");
const bodyParser = require("body-parser");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // 前端 React Native 允許連線
  },
});

const PORT = 4000;
const DATA_FILE = path.join(__dirname, "parkingData.json");

app.use(bodyParser.json());

/**
 * 初始化車位資料
 */
function getInitData() {
  return {
    spots: Array.from({ length: 10 }, (_, i) => ({
      id: i + 1,
      status: "empty",
    })),
  };
}

/**
 * 讀取或重建車位資料
 * 若檔案不存在或格式不符（少於10格），自動重建。
 */
function loadParkingData() {
  const initData = getInitData();

  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(initData, null, 2));
    return initData;
  }

  try {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
    if (!data.spots || data.spots.length !== 10) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(initData, null, 2));
      return initData;
    }
    return data;
  } catch (err) {
    console.error("⚠️ 無法讀取 JSON，重建資料中...");
    fs.writeFileSync(DATA_FILE, JSON.stringify(initData, null, 2));
    return initData;
  }
}

/**
 * 儲存車位資料
 */
function saveParkingData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

/**
 * API：查詢所有車位
 */
app.get("/api/spots", (req, res) => {
  const data = loadParkingData();
  res.json(data);
});

/**
 * API：由 detector.py 更新車位狀態
 */
app.post("/api/update", (req, res) => {
  const { id, status } = req.body;
  if (typeof id !== "number" || !["empty", "occupied"].includes(status)) {
    return res.status(400).json({ error: "Invalid data" });
  }

  const data = loadParkingData();
  const spot = data.spots.find((s) => s.id === id);
  if (spot) {
    spot.status = status;
    saveParkingData(data);

    // 廣播更新給所有前端
    io.emit("update", { id, status });
    return res.json({ success: true });
  }
  res.status(404).json({ error: "Spot not found" });
});

/**
 * WebSocket：即時更新
 */
io.on("connection", (socket) => {
  console.log("🔌 Client connected");

  // 新連線者立即收到現有資料
  socket.emit("init", loadParkingData());

  socket.on("disconnect", () => {
    console.log("❎ Client disconnected");
  });
});

/**
 * 啟動 Server
 */
server.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  // 每次啟動時，確保資料正確
  loadParkingData();
});
