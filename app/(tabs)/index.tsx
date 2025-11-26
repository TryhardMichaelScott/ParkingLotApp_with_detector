import React from "react";
import { SafeAreaView, StyleSheet } from "react-native";
import ParkingReadonlyUI from "./ParkingReadonlyView";

export default function Index() {
  return (
    <SafeAreaView style={styles.container}>
      <ParkingReadonlyUI />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
});
