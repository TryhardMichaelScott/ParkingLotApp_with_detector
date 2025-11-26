// app/(tabs)/ParkingReadonlyView.tsx
import { Spot } from "@/types/Spot";
import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import io, { Socket } from "socket.io-client";
import ParkingGridRow from "../../components/ParkingGridRow";

// 🌍 Render URL（不要尾巴 /）
const SERVER_URL = "https://parkinglotapp-with-detector-server.onrender.com";

type Zone = "A" | "B" | "C";

const RATE_PER_HOUR = 40;
const BILLING_UNIT_MINUTES = 30;

export default function ParkingReadonlyView() {
  const [spots, setSpots] = useState<Spot[]>([]);
  const [selectedSpot, setSelectedSpot] = useState<Spot | null>(null);
  const [selectedZone, setSelectedZone] = useState<Zone | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [now, setNow] = useState(Date.now());

  // 定時刷新時間，讓停車時間 & 費用動態更新
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // WebSocket 即時更新
  useEffect(() => {
    console.log("🔗 Connecting to:", SERVER_URL);

    const socket: Socket = io(SERVER_URL, {
      transports: ["websocket", "polling"], // 避免 Web 無法使用 WebSocket
      reconnection: true,
    });

    socket.on("connect_error", (err) =>
      console.warn("⚠️ WebSocket connect error:", err.message)
    );

    socket.on("init", (data: { spots: Spot[] }) => {
      setSpots(data.spots || []);
    });

    socket.on("update", (spot: Spot) => {
      setSpots((prev) => {
        const exists = prev.some((s) => s.id === spot.id);
        return exists
          ? prev.map((s) => (s.id === spot.id ? spot : s))
          : [...prev, spot];
      });
    });

    return () => {
      socket.disconnect();
    }
  }, []);

  // 分區
  const areas: Record<Zone, Spot[]> = {
    A: spots.filter((s) => s.id.startsWith("A")),
    B: spots.filter((s) => s.id.startsWith("B")),
    C: spots.filter((s) => s.id.startsWith("C")),
  };

  const countEmpty = (arr: Spot[]) =>
    arr.filter((s) => s.status === "empty").length;

  // 推薦區域：空位最多，同分時優先字母順序
  const recommendedZone = useMemo<Zone | null>(() => {
    const zones: Zone[] = ["A", "B", "C"];
    if (!spots.length) return null;

    const maxEmpty = Math.max(...zones.map((z) => countEmpty(areas[z])));
    const tied = zones.filter((z) => countEmpty(areas[z]) === maxEmpty);

    return tied.length ? tied.sort()[0] : null;
  }, [spots]);

  useEffect(() => {
    if (!selectedZone && recommendedZone) {
      setSelectedZone(recommendedZone);
    }
  }, [recommendedZone, selectedZone]);

  const zone = selectedZone ?? recommendedZone;
  const zoneSpots = zone ? areas[zone] : [];

  // 計算費用
  const getSpotFee = (spot: Spot | null) => {
    if (!spot || spot.status !== "occupied" || !spot.occupiedSince) return null;

    const start = new Date(spot.occupiedSince).getTime();
    const minutes = Math.floor((now - start) / 60000);
    const units = Math.ceil(minutes / BILLING_UNIT_MINUTES);
    const feePerUnit = (RATE_PER_HOUR * BILLING_UNIT_MINUTES) / 60;
    const fee = units * feePerUnit;

    return {
      hours: Math.floor(minutes / 60),
      minutes: minutes % 60,
      fee,
    };
  };

  const billing = getSpotFee(selectedSpot);

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>🚗 停車場即時狀態</Text>

      {/* 區域選單 */}
      <TouchableOpacity
        style={styles.menuButton}
        onPress={() => setMenuOpen((p) => !p)}
      >
        <Text style={styles.menuButtonText}>
          {zone ? `${zone} 區 ▼` : "選擇區域 ▼"}
        </Text>
      </TouchableOpacity>

      {menuOpen && (
        <View style={styles.menuBox}>
          {(["A", "B", "C"] as Zone[]).map((z) => (
            <TouchableOpacity
              key={z}
              style={styles.menuItem}
              onPress={() => {
                setSelectedZone(z);
                setMenuOpen(false);
              }}
            >
              <Text style={styles.menuItemText}>
                {z} 區（空位 {countEmpty(areas[z])} / {areas[z].length}）
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* 車位格子 */}
      {zone && (
        <>
          <Text style={styles.sectionTitle}>
            {zone} 區 — 空位 {countEmpty(areas[zone])} / {areas[zone].length}
          </Text>
          <ParkingGridRow spots={zoneSpots} onSpotPress={setSelectedSpot} />
        </>
      )}

      {/* 車位詳情 */}
      <Modal visible={!!selectedSpot} transparent animationType="slide">
        <View style={styles.modalBg}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>車位資訊</Text>
            <Text style={styles.modalText}>車位：{selectedSpot?.id}</Text>
            <Text style={styles.modalText}>
              狀態：{selectedSpot?.status === "occupied" ? "佔用中" : "空位"}
            </Text>

            {billing && (
              <>
                <Text style={styles.modalText}>
                  已停時間：{billing.hours} 小時 {billing.minutes} 分鐘
                </Text>
                <Text style={styles.modalText}>
                  目前費用：NT$ {billing.fee.toFixed(0)}
                </Text>
              </>
            )}

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setSelectedSpot(null)}
            >
              <Text style={{ color: "#fff", fontWeight: "bold" }}>關閉</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#fff" },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 18,
  },
  menuButton: {
    backgroundColor: "#EEE",
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 8,
  },
  menuButtonText: { fontSize: 18, fontWeight: "bold" },
  menuBox: {
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CCC",
    marginBottom: 16,
    overflow: "hidden",
  },
  menuItem: { padding: 12, borderBottomWidth: 1, borderColor: "#EEE" },
  menuItemText: { fontSize: 18 },
  sectionTitle: { fontSize: 22, fontWeight: "bold", marginVertical: 14 },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    width: "80%",
    backgroundColor: "#fff",
    padding: 24,
    borderRadius: 12,
    alignItems: "center",
  },
  modalTitle: { fontSize: 22, fontWeight: "bold", marginBottom: 12 },
  modalText: { fontSize: 18, marginBottom: 6 },
  closeBtn: {
    backgroundColor: "#007AFF",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
    marginTop: 12,
  },
});
