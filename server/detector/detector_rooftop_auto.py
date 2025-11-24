import cv2
import numpy as np
import os
import requests
import math

# ===== 路徑設定 =====
IMAGE_PATH = "./camera_samples/parking_rooftop.jpg"
OUTPUT_PATH = "./output/rooftop_detected.jpg"
SERVER_URL = "http://localhost:4000/api/update"   # 如果 server 不在同一台，可改成 http://<你的IP>:4000/api/update

os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)

# ===== 讀圖 =====
img = cv2.imread(IMAGE_PATH)
if img is None:
    raise FileNotFoundError(f"無法讀取影像：{IMAGE_PATH}")

h, w, _ = img.shape
print(f"影像尺寸: {w}x{h}")

# 可以視需要縮小一點加速
scale = 1200 / max(h, w)
if scale < 1.0:
    img = cv2.resize(img, (int(w * scale), int(h * scale)))
    h, w, _ = img.shape
    print(f"縮放後尺寸: {w}x{h}")

# ===== 前處理：灰階 + 邊緣 =====
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
blur = cv2.GaussianBlur(gray, (5, 5), 0)
edges = cv2.Canny(blur, 50, 150, apertureSize=3)

# ===== Hough 找線條 =====
lines = cv2.HoughLinesP(
    edges,
    rho=1,
    theta=np.pi / 180,
    threshold=80,
    minLineLength=int(min(h, w) * 0.25),
    maxLineGap=20,
)

vertical_x = []
horizontal_y = []

if lines is not None:
    for l in lines:
        x1, y1, x2, y2 = l[0]
        dx = x2 - x1
        dy = y2 - y1
        angle = math.degrees(math.atan2(dy, dx))

        # 接近水平線
        if abs(angle) < 15:
            y_mid = (y1 + y2) / 2
            horizontal_y.append(y_mid)
        # 接近垂直線
        elif abs(angle - 90) < 15 or abs(angle + 90) < 15:
            x_mid = (x1 + x2) / 2
            vertical_x.append(x_mid)

print(f"偵測到垂直線數: {len(vertical_x)}, 水平線數: {len(horizontal_y)}")

def cluster_positions(vals, min_gap):
    """
    將一堆 x 或 y 位置做簡單 clustering：
    排序後，把距離很近的聚成一組，取平均。
    """
    if not vals:
        return []

    vals = sorted(vals)
    clusters = []
    current_cluster = [vals[0]]

    for v in vals[1:]:
        if abs(v - current_cluster[-1]) < min_gap:
            current_cluster.append(v)
        else:
            clusters.append(np.mean(current_cluster))
            current_cluster = [v]
    clusters.append(np.mean(current_cluster))
    return clusters

# 依圖片大小決定聚類間距（可微調）
min_gap_x = w * 0.03
min_gap_y = h * 0.04

x_lines = cluster_positions(vertical_x, min_gap_x)
y_lines = cluster_positions(horizontal_y, min_gap_y)

print("聚類後垂直線 x 座標:", [round(x, 1) for x in x_lines])
print("聚類後水平線 y 座標:", [round(y, 1) for y in y_lines])

# 若沒有偵測到足夠格線，就直接結束
if len(x_lines) < 2 or len(y_lines) < 2:
    print("⚠ 偵測到的格線不足，沒辦法自動切格。")
    cv2.imwrite(OUTPUT_PATH, img)
    exit(0)

# 由小到大排序，視為格線
x_lines = sorted(x_lines)
y_lines = sorted(y_lines)

# 產生所有「格子」(y[j]~y[j+1], x[i]~x[i+1])
cells = []
for j in range(len(y_lines) - 1):
    for i in range(len(x_lines) - 1):
        x1 = int(x_lines[i])
        x2 = int(x_lines[i + 1])
        y1 = int(y_lines[j])
        y2 = int(y_lines[j + 1])
        w_cell = x2 - x1
        h_cell = y2 - y1

        # 過小的 cell 忽略掉
        if w_cell < w * 0.03 or h_cell < h * 0.03:
            continue

        cells.append((x1, y1, x2, y2))

print(f"產生候選車位格數: {len(cells)}")

# ===== 判斷每格空/有車 =====
# 對於這張屋頂圖，地板是偏亮的灰色混凝土，
# 用 HSV 的飽和度 + 亮度來定義「地板比例」

spot_id = 0
for (x1, y1, x2, y2) in cells:
    spot_id += 1

    roi = img[y1:y2, x1:x2]
    if roi.size == 0:
        continue

    hsv = cv2.cvtColor(roi, cv2.COLOR_BGR2HSV)
    h_roi, s_roi, v_roi = cv2.split(hsv)

    # 地板：低飽和度、亮度中等偏高
    # 這些數值有可能需要微調
    asphalt_mask = (
        (s_roi < 60) &
        (v_roi > 100) &
        (v_roi < 220)
    ).astype(np.uint8)

    asphalt_ratio = float(np.mean(asphalt_mask))

    # 自動 threshold：用 0.7 當預設，可根據實際打印值再調
    # 地板比例低 = 大部分被車佔據 = occupied
    threshold = 0.7
    occupied = asphalt_ratio < threshold

    status = "occupied" if occupied else "empty"
    color = (0, 0, 255) if occupied else (0, 255, 0)

    cv2.rectangle(img, (x1, y1), (x2, y2), color, 2)
    cv2.putText(
        img,
        f"{spot_id}:{status}",
        (x1 + 5, y1 + 20),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.5,
        color,
        1,
    )

    print(f"格 {spot_id}: asphalt_ratio={asphalt_ratio:.2f} → {status}")

    # 回寫到後端（如果你有對應 id，可以用 mapping；這裡先當作 1..N）
    payload = {"id": spot_id, "status": status}
    try:
        requests.post(SERVER_URL, json=payload, timeout=1)
    except Exception as e:
        print(f"⚠ 傳送到 server 失敗 (spot {spot_id}): {e}")

# 儲存結果
cv2.imwrite(OUTPUT_PATH, img)
print(f"\n✅ 偵測完成，結果已輸出到 {OUTPUT_PATH}")
