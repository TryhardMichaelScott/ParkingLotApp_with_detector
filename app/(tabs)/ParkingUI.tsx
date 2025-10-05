import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import ParkingGrid from "./ParkingGrid";

const API_BASE = "http://192.168.50.86:4000";
const ROWS = 8;
const COLS = 20;

export default function ParkingUI() {
  const [map, setMap] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/spots`);
      const data = await res.json();

      const newMap: Record<string, boolean> = {};
      data.forEach((spot: { id: string; occupied: boolean }) => {
        newMap[spot.id] = !spot.occupied;
      });

      setMap(newMap);
      setError(null);
    } catch (err) {
      console.error("fetchData error:", err);
      setError("伺服器連接錯誤");
    }
  };

  const toggleSpot = async (id: string) => {
    try {
      await fetch(`${API_BASE}/api/toggle/${id}`, { method: "POST" });
      fetchData(); // 點擊後重新抓資料
    } catch (err) {
      console.error("toggleSpot error:", err);
    }
  };

  useEffect(() => {
    fetchData();
    const t = setInterval(fetchData, 5000);
    return () => clearInterval(t);
  }, []);

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={{ color: "red" }}>{error}</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {/* 右上角「管理版」 */}
      <View style={styles.header}>
        <Text style={styles.headerText}>管理版</Text>
      </View>

      <ScrollView horizontal>
        <ParkingGrid
          rows={ROWS}
          cols={COLS}
          data={map}
          onToggle={toggleSpot}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    position: "absolute",
    top: 40,
    right: 20,
    backgroundColor: "black",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    zIndex: 10,
  },
  headerText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 16,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
