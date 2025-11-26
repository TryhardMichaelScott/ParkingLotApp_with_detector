// app/(tabs)/ParkingReadonlyView.tsx
import { Spot } from "@/types/Spot";
import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import io, { Socket } from "socket.io-client";
import ParkingGridRow from "../../components/ParkingGridRow";

const RENDER_URL = "https://parkinglotapp-with-detector-server.onrender.com"; // ← 換成你的 Render 網址
const LOCAL_URL = "http://localhost:4000";                  // 用於本地測試

const getServerURL = () => {
  // Web 版本永遠用 Render URL
  if (Platform.OS === "web") return RENDER_URL;

  // 手機（Android / iOS）判斷
  // 如果你想用本地測試 → 用 LOCAL_URL
  // 如果要給外國用家使用 → 直接換成 RENDER_URL
  return RENDER_URL;
};


type Zone = "A" | "B" | "C";

// 💰 每小時費率（例如 40 元 / 小時）
const RATE_PER_HOUR = 40;
// 計費單位（分鐘），例如 30 分鐘一跳
const BILLING_UNIT_MINUTES = 30;

export default function ParkingReadonlyView() {
  const [spots, setSpots] = useState<Spot[]>([]);
  const [selectedSpot, setSelectedSpot] = useState<Spot | null>(null);
  const [selectedZone, setSelectedZone] = useState<Zone | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // 每 30 秒刷新一次「現在時間」，讓費用 & 時間會動
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // 連線 socket 取得即時車位資料
  useEffect(() => {
    const socket: Socket = io(getServerURL(), { transports: ["websocket"] });

    socket.on("init", (data: { spots: Spot[] }) => {
      setSpots(data.spots || []);
    });

    socket.on("update", (u: Spot) => {
      setSpots((prev) => {
        const exists = prev.some((s) => s.id === u.id);
        return exists
          ? prev.map((s) => (s.id === u.id ? u : s))
          : [...prev, u];
      });
    });

    return () => {
      socket.disconnect();
    }
  }, []);

  // ---- 分區 ----
  const areas: Record<Zone, Spot[]> = {
    A: spots.filter((s) => s.id.startsWith("A")),
    B: spots.filter((s) => s.id.startsWith("B")),
    C: spots.filter((s) => s.id.startsWith("C")),
  };

  const countEmpty = (arr: Spot[]) =>
    arr.filter((s) => s.status === "empty").length;

  // ⭐ 預設顯示：空位最多的區，如果同分，取字母最前的
  const recommendedZone: Zone | null = useMemo(() => {
    const zoneList: Zone[] = ["A", "B", "C"];
    const empties = zoneList.map((z) => countEmpty(areas[z]));
    const maxEmpty = Math.max(...empties);

    const tied = zoneList.filter((z) => countEmpty(areas[z]) === maxEmpty);
    if (tied.length === 0) return null;
    return tied.sort()[0]; // A > B > C
  }, [spots]);

  // 若還沒選區，就用推薦區做為預設顯示
  useEffect(() => {
    if (!selectedZone && recommendedZone) {
      setSelectedZone(recommendedZone);
    }
  }, [recommendedZone, selectedZone]);

  const zone = selectedZone ?? recommendedZone;
  const zoneSpots = zone ? areas[zone] : [];

  // 🧮 計算單一車位「已停多久 & 費用」
  const getDurationAndFee = (spot: Spot | null) => {
    if (!spot || spot.status !== "occupied" || !spot.occupiedSince) {
      return null;
    }

    const startMs = new Date(spot.occupiedSince).getTime();
    if (Number.isNaN(startMs)) return null;

    const diffMs = now - startMs;
    if (diffMs <= 0) return { minutes: 0, hours: 0, fee: 0 };

    const minutes = Math.floor(diffMs / 60_000);
    const hours = minutes / 60;

    // 計費：每 30 分鐘一單位，未滿進位
    const units = Math.ceil(minutes / BILLING_UNIT_MINUTES);
    const feePerUnit = (RATE_PER_HOUR * BILLING_UNIT_MINUTES) / 60;
    const fee = units * feePerUnit;

    const displayHours = Math.floor(minutes / 60);
    const displayMinutes = minutes % 60;

    return {
      minutes,
      hours,
      displayHours,
      displayMinutes,
      fee,
    };
  };

  const spotBilling = getDurationAndFee(selectedSpot);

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

      {/* 單一區車位格顯示 */}
      {zone && (
        <>
          <Text style={styles.sectionTitle}>
            {zone} 區 — 空位 {countEmpty(areas[zone])} / {areas[zone].length}
          </Text>

          <ParkingGridRow
            spots={zoneSpots}
            onSpotPress={(spot) => setSelectedSpot(spot)}
          />
        </>
      )}

      {/* 車位資訊 + 佔用時間 + 費用 */}
      <Modal visible={!!selectedSpot} transparent animationType="slide">
        <View style={styles.modalBg}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>車位資訊</Text>
            <Text style={styles.modalText}>車位：{selectedSpot?.id}</Text>
            <Text style={styles.modalText}>
              狀態：
              {selectedSpot?.status === "occupied" ? "佔用中" : "空位"}
            </Text>

            {spotBilling ? (
              <>
                <Text style={styles.modalText}>
                  已停時間：{spotBilling.displayHours} 小時{" "}
                  {spotBilling.displayMinutes} 分鐘
                </Text>
                <Text style={styles.modalText}>
                  目前費用（暫算）：約 NT$ {spotBilling.fee.toFixed(0)} 元
                </Text>
                <Text style={styles.hintText}>
                  （以每 {BILLING_UNIT_MINUTES} 分鐘一計費單位，{RATE_PER_HOUR}
                  元/小時計算）
                </Text>
              </>
            ) : (
              selectedSpot?.status === "occupied" && (
                <Text style={styles.modalText}>暫無足夠時間資料計算費用</Text>
              )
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
    marginBottom: 20,
  },
  menuButton: {
    backgroundColor: "#EEEEEE",
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 10,
  },
  menuButtonText: { fontSize: 18, fontWeight: "bold" },
  menuBox: {
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CCC",
    marginBottom: 18,
    overflow: "hidden",
  },
  menuItem: { padding: 12, borderBottomWidth: 1, borderColor: "#EEE" },
  menuItemText: { fontSize: 18 },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 16,
    marginTop: 12,
  },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    width: "80%",
    backgroundColor: "#fff",
    padding: 22,
    borderRadius: 12,
    alignItems: "center",
  },
  modalTitle: { fontSize: 22, fontWeight: "bold", marginBottom: 12 },
  modalText: { fontSize: 18, marginBottom: 8 },
  hintText: {
    fontSize: 12,
    color: "#666",
    textAlign: "center",
    marginBottom: 8,
  },
  closeBtn: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 12,
  },
});
