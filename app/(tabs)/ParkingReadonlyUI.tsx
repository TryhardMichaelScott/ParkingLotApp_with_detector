import { Spot } from "@/types/Spot";
import React, { useEffect, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import io, { Socket } from "socket.io-client";
import ParkingGridRow from "../../components/ParkingGridRow";

const getServerURL = () =>
  Platform.OS === "web" ? "http://localhost:4000" : "http://192.168.50.86:4000";

export default function ParkingReadonlyUI() {
  const [spots, setSpots] = useState<Spot[]>([]);

  useEffect(() => {
    const socket: Socket = io(getServerURL(), { transports: ["websocket"] });

    socket.on("init", (data: { spots: Spot[] }) => {
      console.log("INIT received:", data.spots.length);
      setSpots(data.spots);
    });

    socket.on("update", (u: Spot) => {
      setSpots((prev) => {
        const found = prev.find((s) => s.id === u.id);
        return found
          ? prev.map((s) => (s.id === u.id ? u : s))
          : [...prev, u]; // 若資料不存在也會加入（避免 undefined）
      });
    });

    return () =>{ socket.disconnect();
    }
  }, []);

  /// --- 分區 (A / B / C) ----
  const areas = {
    A: spots.filter((s) => s.id.startsWith("A")),
    B: spots.filter((s) => s.id.startsWith("B")),
    C: spots.filter((s) => s.id.startsWith("C")),
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>🚗 停車場即時狀態</Text>

      {["A", "B", "C"].map((zone) => (
        <View key={zone} style={styles.section}>
          <Text style={styles.sectionTitle}>{zone} 區域</Text>
          <ParkingGridRow spots={areas[zone as "A" | "B" | "C"]} />
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#fff" },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 24,
  },
  section: { marginBottom: 28 },
  sectionTitle: { fontSize: 20, fontWeight: "bold", marginBottom: 12 },
});
