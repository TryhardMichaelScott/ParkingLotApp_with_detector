import cv2
import numpy as np
import os
import requests

# === 路徑設定 ===
IMAGE_PATH = "./camera_samples/parking_test.jpg"
OUTPUT_PATH = "./output/detected_result.jpg"
SERVER_URL = "http://localhost:4000/api/update"  # 如有需要可改成你的 IP

os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)

# === 讀取影像 ===
img = cv2.imread(IMAGE_PATH)
if img is None:
  raise FileNotFoundError(f"無法讀取影像：{IMAGE_PATH}")

height, width, _ = img.shape

# === 分割設定：2 排 × 5 格 = 10 格 ===
rows, cols = 2, 5
spot_h = height // rows
spot_w = width // cols

# 轉 HSV 給瀝青檢測用
hsv_full = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)

# 瀝青判斷參數（根據你實際圖片調的）
ASPHALT_S_MAX = 60          # 飽和度小於此值很可能是柏油
ASPHALT_V_MIN, ASPHALT_V_MAX = 70, 190
ASPHALT_OCC_TH = 0.7        # asphalt_ratio < 0.7 視為「有車」

print("=== 開始偵測 (只看瀝青比例) ===")
spot_id = 0

for r in range(rows):
  for c in range(cols):
    spot_id += 1

    # 原始格子範圍
    x1 = c * spot_w
    y1 = r * spot_h
    x2 = x1 + spot_w
    y2 = y1 + spot_h

    # 內縮一點，避免太靠近格線邊緣
    pad = int(min(spot_w, spot_h) * 0.12)
    ix1 = x1 + pad
    iy1 = y1 + pad
    ix2 = x2 - pad
    iy2 = y2 - pad

    roi_hsv = hsv_full[iy1:iy2, ix1:ix2]

    # === 計算瀝青比例 ===
    s = roi_hsv[:, :, 1]
    v = roi_hsv[:, :, 2]

    asphalt_mask = (
      (s < ASPHALT_S_MAX) &
      (v > ASPHALT_V_MIN) &
      (v < ASPHALT_V_MAX)
    ).astype(np.uint8)

    asphalt_ratio = float(np.mean(asphalt_mask))  # 0 ~ 1

    # === 根據瀝青比例判斷 ===
    occupied = asphalt_ratio < ASPHALT_OCC_TH

    status = "occupied" if occupied else "empty"
    color = (0, 0, 255) if occupied else (0, 255, 0)

    print(f"格 {spot_id}: 瀝青比例={asphalt_ratio:.2f} -> {status}")

    # 畫在原圖上
    cv2.rectangle(img, (x1, y1), (x2, y2), color, 2)
    cv2.putText(
      img,
      f"{spot_id}:{status}",
      (x1 + 5, y1 + 25),
      cv2.FONT_HERSHEY_SIMPLEX,
      0.7,
      color,
      2,
    )

    # 把結果丟回 server.js
    payload = {"id": spot_id, "status": status}
    try:
      requests.post(SERVER_URL, json=payload, timeout=1)
    except Exception as e:
      print(f"⚠️ 傳送到 server 失敗 (spot {spot_id}): {e}")

# === 輸出結果圖 ===
cv2.imwrite(OUTPUT_PATH, img)
print(f"\n偵測完成，結果已輸出到 {OUTPUT_PATH}")
