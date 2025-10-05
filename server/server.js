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

// 讀取車位資料
function loadParkingData() {
  if (!fs.existsSync(DATA_FILE)) {
    const initData = {
      spots: [
        { id: 1, status: "empty" },
        { id: 2, status: "empty" },
        { id: 3, status: "empty" },
      ],
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initData, null, 2));
    return initData;
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
}

// 儲存車位資料
function saveParkingData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// API：查詢所有車位
app.get("/api/spots", (req, res) => {
  const data = loadParkingData();
  res.json(data);
});

// API：更新車位狀態 (由 detector.py 呼叫)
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

    // 廣播到前端 (WebSocket)
    io.emit("update", { id, status });

    return res.json({ success: true });
  }
  res.status(404).json({ error: "Spot not found" });
});

// WebSocket 連線
io.on("connection", (socket) => {
  console.log("Client connected");

  // 初始資料送給新連線的前端
  socket.emit("init", loadParkingData());

  socket.on("disconnect", () => {
    console.log("Client disconnected");
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
