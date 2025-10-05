import React, { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import io, { Socket } from "socket.io-client";

type Spot = {
  id: number;
  status: "empty" | "occupied";
};

// ⚡ 自動取得 server URL
const getServerURL = () => {
  if (Platform.OS === "web") {
    // Web 直接用 localhost（開發時）
    return "http://localhost:4000";
  } else {
    // 手機/模擬器使用區網 IP
    // ⚠️ 這邊請改成你電腦的 IP
    return "http://192.168.50.86:4000";
  }
};

export default function ParkingReadonlyUI() {
  const [spots, setSpots] = useState<Spot[]>([]);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const url = getServerURL();
    const s = io(url, {
      transports: ["websocket"], // 強制使用 websocket
    });

    s.on("connect", () => {
      console.log("✅ Socket connected:", s.id);
      setError(null);
    });

    s.on("connect_error", (err) => {
      console.log("❌ Socket connect error:", err.message);
      setError("無法連線到 server");
    });

    // 初始化資料
    s.on("init", (data: { spots: Spot[] }) => {
      setSpots(data.spots);
    });

    // 單一車位更新
    s.on("update", (update: Spot) => {
      setSpots((prev) =>
        prev.map((spot) =>
          spot.id === update.id ? { ...spot, status: update.status } : spot
        )
      );
    });

    setSocket(s);

    return () => {
      s.disconnect();
    };
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>📍 即時停車場狀態</Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <View style={styles.grid}>
        {spots.map((spot) => (
          <View
            key={spot.id}
            style={[
              styles.spot,
              spot.status === "occupied" ? styles.occupied : styles.empty,
            ]}
          >
            <Text style={styles.text}>
              {spot.id} - {spot.status === "occupied" ? "已停車" : "空位"}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 10,
  },
  error: {
    color: "red",
    marginBottom: 10,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "center",
  },
  spot: {
    width: 100,
    height: 100,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    backgroundColor: "#b2fab4", // 綠色 = 空位
  },
  occupied: {
    backgroundColor: "#f28b82", // 紅色 = 已停車
  },
  text: {
    color: "#333",
    fontWeight: "bold",
  },
});
