# detector.py
import requests
import time
import random

SERVER_URL = "http://localhost:4000/api/update"

def detect_parking_status():
    """
    模擬偵測車位狀態:
    回傳格式: [(id, status), ...]
    """
    results = []
    for spot_id in [1, 2, 3]:
        status = random.choice(["empty", "occupied"])
        results.append((spot_id, status))
    return results

def update_server(spot_id, status):
    try:
        res = requests.post(SERVER_URL, json={"id": spot_id, "status": status})
        if res.status_code == 200:
            print(f"✅ Updated spot {spot_id} to {status}")
        else:
            print(f"❌ Failed update {spot_id}: {res.text}")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    while True:
        detections = detect_parking_status()
        for spot_id, status in detections:
            update_server(spot_id, status)
        time.sleep(5)  # 每 5 秒偵測一次 
