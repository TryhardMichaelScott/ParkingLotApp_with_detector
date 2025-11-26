import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

type Props = {
  rows: number;
  cols: number;
  data: Record<string, boolean>;
  readonly?: boolean;
  lanesAfterRows?: number[];
  onToggle?: (id: string) => void | Promise<void>; // 新增 onToggle
};

export default function ParkingGrid({
  rows,
  cols,
  data,
  readonly,
  lanesAfterRows = [],
  onToggle,
}: Props) {
  const grid = [];

  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const id = `${r}-${c}`;
      const taken = data[id];

      row.push(
        <TouchableOpacity
          key={id}
          style={[styles.slot, taken ? styles.taken : styles.free]}
          disabled={readonly}
          onPress={() => {
            if (!readonly) {
              onToggle?.(id); // ✅ 呼叫傳進來的 onToggle
            }
          }}
        >
          <Text style={styles.text}>{id}</Text>
        </TouchableOpacity>
      );
    }

    grid.push(
      <View key={`row-${r}`} style={styles.row}>
        {row}
      </View>
    );

    // 插入車道 (例如第 0、2、4 列後面)
    if (lanesAfterRows.includes(r)) {
      grid.push(
        <View key={`lane-${r}`} style={styles.lane}>
          <Text style={{ color: "gray" }}>通道</Text>
        </View>
      );
    }
  }

  return <View style={styles.container}>{grid}</View>;
}

const styles = StyleSheet.create({
  container: {
    padding: 10,
  },
  row: {
    flexDirection: "row",
  },
  slot: {
    width: 50,
    height: 50,
    borderWidth: 1,
    borderColor: "black",
    justifyContent: "center",
    alignItems: "center",
    margin: 2,
    borderRadius: 6,
  },
  taken: {
    backgroundColor: "red",
  },
  free: {
    backgroundColor: "lightgreen",
  },
  text: {
    fontSize: 10,
  },
  lane: {
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
});
