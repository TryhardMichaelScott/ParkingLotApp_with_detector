import { Spot } from "@/types/Spot";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

export default function ParkingGridRow({ spots }: { spots: Spot[] }) {
  return (
    <View style={styles.row}>
      {spots.map((spot) => (
        <View
          key={spot.id}
          style={[
            styles.spot,
            spot.status === "occupied" ? styles.occupied : styles.empty,
          ]}
        >
          <Text style={styles.spotText}>{spot.id}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  spot: {
    width: 70,
    height: 100,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    backgroundColor: "#b2fab4", // green
  },
  occupied: {
    backgroundColor: "#ff8a80", // red
  },
  spotText: {
    fontWeight: "bold",
  },
});
