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

app.use(bodyParser.json());

/** 若資料不存在，初始化 52 格 **/
function getInitData() {
  const areas = { A: 19, B: 17, C: 16 };
  const spots = [];

  Object.entries(areas).forEach(([zone, count]) => {
    for (let i = 1; i <= count; i++) {
      spots.push({ id: `${zone}${i}`, status: "empty" });
    }
  });

  return { spots };
}

function loadParkingData() {
  if (!fs.existsSync(DATA_FILE)) {
    const data = getInitData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    return data;
  }

  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
  } catch {
    const data = getInitData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    return data;
  }
}

function saveParkingData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

/** API 查詢 */
app.get("/api/spots", (req, res) => res.json(loadParkingData()));

/** Detector 更新單一車位 */
app.post("/api/update", (req, res) => {
  const { id, status } = req.body;
  const data = loadParkingData();
  const spot = data.spots.find((s) => s.id === id);

  if (!spot) return res.status(404).json({ error: "Spot not found" });
  spot.status = status;
  saveParkingData(data);

  io.emit("update", spot);
  res.json({ success: true });
});

/** WebSocket init */
io.on("connection", (socket) => {
  console.log("🔌 Client connected");
  socket.emit("init", loadParkingData());
  socket.on("disconnect", () => console.log("❎ Client disconnected"));
});

server.listen(PORT, "0.0.0.0", () =>
  console.log(`🚀 Server running http://localhost:${PORT}`)
);
