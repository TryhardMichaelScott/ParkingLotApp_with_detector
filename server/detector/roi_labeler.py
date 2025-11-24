import cv2
import json
import os
import numpy as np

IMAGE_PATH = "./camera_samples/parking_rooftop.jpg"
ROI_JSON = "./parking_rois.json"

# ==== 視窗顯示大小限制 ====
MAX_W, MAX_H = 1600, 900   # 會自動符合螢幕，不會爆大

# ==== 載入影像 ====
img_full = cv2.imread(IMAGE_PATH)
if img_full is None:
    raise FileNotFoundError(f"❌ 找不到影像：{IMAGE_PATH}")

H_full, W_full = img_full.shape[:2]

# ==== 計算縮放 ====
scale = min(MAX_W / W_full, MAX_H / H_full, 1.0)
W_disp, H_disp = int(W_full * scale), int(H_full * scale)
img_disp = cv2.resize(img_full, (W_disp, H_disp))

# ==== ROI 儲存 ====
rois = []
current_row = "A"   # A → B → C → ...

# ==== 滑鼠事件 ====
clicks = []

def mouse_event(event, x, y, flags, param):
    global clicks, rois, current_row

    if event == cv2.EVENT_LBUTTONDOWN:
        clicks.append((x, y))
        if len(clicks) == 4:
            pts = [(int(px / scale), int(py / scale)) for px, py in clicks]
            roi_id = f"{current_row}{len([r for r in rois if r['id'].startswith(current_row)]) + 1}"
            rois.append({"id": roi_id, "points": pts})
            print(f"🟢 新增 {roi_id}（{pts}）")
            clicks = []

    elif event == cv2.EVENT_RBUTTONDOWN:
        if rois:
            removed = rois.pop()
            print(f"🔴 取消最後 ROI → {removed['id']}")
        clicks = []


cv2.namedWindow("ROI Labeler", cv2.WINDOW_NORMAL)
cv2.setMouseCallback("ROI Labeler", mouse_event)

print("""
🖱 操作方式：
  ➤ 左鍵 ×4：依序點四個角（依順序：左上 → 右上 → 右下 → 左下）
  ➤ 右鍵：刪除上一個 ROI
  ➤ R：切換下一排 A → B → C …
  ➤ S：儲存到 JSON
  ➤ L：載入 JSON
  ➤ ESC：離開
""")

while True:
    disp = img_disp.copy()

    # 畫已標住的區域
    for roi in rois:
        pts = [(int(px * scale), int(py * scale)) for px, py in roi["points"]]
        cv2.polylines(disp, [cv2.convexHull(np.array(pts))], True, (0, 255, 0), 2)
        cv2.putText(disp, roi["id"], pts[0], cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)

    cv2.putText(disp, f"Row: {current_row}", (20, 40),
                cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 200, 255), 3)

    cv2.imshow("ROI Labeler", disp)
    key = cv2.waitKey(20)

    if key == 27:  # ESC
        break

    elif key == ord('r') or key == ord('R'):
        current_row = chr(ord(current_row) + 1)
        print(f"➡ 換行 → {current_row}")

    elif key == ord('s') or key == ord('S'):
        with open(ROI_JSON, "w", encoding="utf-8") as f:
            json.dump(rois, f, indent=2)
        print(f"💾 已儲存：{ROI_JSON}")

    elif key == ord('l') or key == ord('L'):
        if os.path.exists(ROI_JSON):
            with open(ROI_JSON, "r", encoding="utf-8") as f:
                rois = json.load(f)
            print(f"📂 重新載入 ROI：{ROI_JSON}")
        else:
            print("⚠ 找不到 JSON")
    
cv2.destroyAllWindows()
