import cv2
import numpy as np
import json
import requests
import os

IMAGE_PATH = "./camera_samples/parking_rooftop.jpg"
ROI_JSON = "./parking_rois.json"
OUTPUT_PATH = "./output/detected_result.jpg"
SERVER_UPDATE_URL = "http://localhost:4000/api/update"   # ⚠ 換成你的 server IP if not same device

os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)

# Load image
img = cv2.imread(IMAGE_PATH)
if img is None:
    raise FileNotFoundError(f"❌ Cannot load image: {IMAGE_PATH}")

# Load ROI file
with open(ROI_JSON, "r", encoding="utf-8") as f:
    rois = json.load(f)

hsv_full = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
gray_full = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
mean_s_all = np.mean(hsv_full[:, :, 1])
lap_all = cv2.Laplacian(gray_full, cv2.CV_64F).var()

S_TH = mean_s_all * 1.05
LAP_TH = lap_all * 0.85

print("=== 全圖統計 ===")
print(f"平均飽和度: {mean_s_all:.2f}")
print(f"平均紋理變化: {lap_all:.2f}")
print(f"飽和度門檻: {S_TH:.2f}")
print(f"紋理門檻: {LAP_TH:.2f}\n")

detected = []

for roi in rois:
    spot_id = roi["id"]
    pts = roi["points"]
    mask = np.zeros(img.shape[:2], dtype=np.uint8)

    poly = np.array(pts, dtype=np.int32)
    cv2.fillPoly(mask, [poly], 255)

    roi_pixels = cv2.bitwise_and(img, img, mask=mask)
    hsv = cv2.cvtColor(roi_pixels, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(roi_pixels, cv2.COLOR_BGR2GRAY)

    mean_s = float(np.mean(hsv[:, :, 1][mask == 255]))
    lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())

    occupied = (mean_s > S_TH) or (lap_var > LAP_TH)
    status = "occupied" if occupied else "empty"

    print(f"{spot_id} → S={mean_s:.2f}, L={lap_var:.2f} → {status}")

    color = (0, 0, 255) if occupied else (0, 255, 0)
    cv2.polylines(img, [poly], True, color, 2)
    cv2.putText(img, spot_id, (pts[0][0], pts[0][1] - 5),
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, color, 2)

    detected.append({"id": spot_id, "status": status})

cv2.imwrite(OUTPUT_PATH, img)
print(f"\n🖼 偵測圖片輸出: {OUTPUT_PATH}")

for d in detected:
    try:
        r = requests.post(SERVER_UPDATE_URL, json=d)
        print(f"🔄 更新 server: {d['id']} → {d['status']}")
    except Exception as e:
        print(f"⚠ 送出 API 失敗: {e}")

print("\n✅ 全部偵測＆同步完成")
