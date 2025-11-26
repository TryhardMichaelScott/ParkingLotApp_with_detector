import { Spot } from "@/types/Spot";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function ParkingGridRow({
  spots,
  onSpotPress,
}: {
  spots: Spot[];
  onSpotPress: (spot: Spot) => void;
}) {
  return (
    <View style={styles.row}>
      {spots.map((spot) => (
        <TouchableOpacity
          key={spot.id}
          style={[
            styles.spot,
            spot.status === "occupied" ? styles.occupied : styles.empty,
          ]}
          onPress={() => onSpotPress(spot)}
        >
          <Text style={styles.spotText}>{spot.id}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 10,
  },
  spot: {
    width: 70,
    height: 95,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: { backgroundColor: "#b2fab4" }, // green
  occupied: { backgroundColor: "#ff8a80" }, // red
  spotText: {
    fontWeight: "bold",
    color: "#222",
    fontSize: 16,
  },
});

