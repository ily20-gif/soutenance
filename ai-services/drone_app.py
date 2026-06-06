import os
import sys
import json
import base64
import random
import threading
import time
import cv2
import numpy as np
from datetime import datetime
from glob import glob
from flask import Flask, send_from_directory
from flask_socketio import SocketIO, emit
from flask_cors import CORS
from ultralytics import YOLO

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from simulateur_drone import SimulateurDrone

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
MODEL_PATH = os.path.join(BASE_DIR, "models", "best.pt")
DATASET_DIR = os.path.join(BASE_DIR, "dataset_drone")

CUSTOM_CLASSES = ["malade", "sain", "sol_nu", "mauvaise_herbe"]
CUSTOM_COLORS = {
    "malade": (255, 0, 0),
    "sain": (0, 200, 0),
    "sol_nu": (139, 69, 19),
    "mauvaise_herbe": (255, 165, 0),
}

app = Flask(__name__)
app.config["SECRET_KEY"] = "agrism-drone-secret"
CORS(app, origins=["http://localhost:5173", "http://localhost:3000"])
socketio = SocketIO(app, cors_allowed_origins=["http://localhost:5173", "http://localhost:3000"])

yolo = None
if os.path.exists(MODEL_PATH):
    yolo = YOLO(MODEL_PATH)
    print(f"[Drone] YOLO model loaded: {MODEL_PATH}")
else:
    print(f"[Drone] WARNING: No custom model at {MODEL_PATH}. Using COCO model.")
    yolo = YOLO("yolov8n.pt")

simulator = SimulateurDrone()

dataset_images = sorted(
    glob(os.path.join(DATASET_DIR, "*.jpg")) +
    glob(os.path.join(DATASET_DIR, "*.jpeg")) +
    glob(os.path.join(DATASET_DIR, "*.png"))
)
image_index = 0

os.makedirs(STATIC_DIR, exist_ok=True)


def estimate_ndvi(frame_bgr):
    frame_rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    frame_rgb = frame_rgb.astype(np.float32) / 255.0
    red = frame_rgb[:, :, 0]
    green = frame_rgb[:, :, 1]
    blue = frame_rgb[:, :, 2]
    nir_approx = green * 0.6 + red * 0.3 + blue * 0.1
    denominator = nir_approx + red + 1e-10
    ndvi = (nir_approx - red) / denominator
    raw_mean = float(np.mean(ndvi))
    ndvi_clipped = max(0.0, min(1.0, (raw_mean + 1) / 2))
    return round(ndvi_clipped, 3)


def get_class_color(class_name):
    return CUSTOM_COLORS.get(class_name.lower(), (255, 0, 0))


def process_next_image():
    global image_index

    if not dataset_images:
        return None, None, None

    img_path = dataset_images[image_index % len(dataset_images)]
    image_index += 1

    img = cv2.imread(img_path)
    if img is None:
        return None, None, None

    height, width = img.shape[:2]
    results = yolo(img_path, verbose=False)
    dets = results[0]

    ndvi = estimate_ndvi(img)
    detections = []

    if dets.boxes is not None:
        boxes = dets.boxes.xyxy.cpu().numpy()
        confs = dets.boxes.conf.cpu().numpy()
        cls_ids = dets.boxes.cls.cpu().numpy().astype(int)

        for i in range(len(boxes)):
            x1, y1, x2, y2 = boxes[i]
            conf = round(float(confs[i]) * 100, 1)
            cls_id = cls_ids[i]

            if yolo.names and cls_id < len(yolo.names):
                cls_name = yolo.names[cls_id]
            else:
                cls_name = CUSTOM_CLASSES[cls_id] if cls_id < len(CUSTOM_CLASSES) else f"class_{cls_id}"

            x1n = round(float(x1) / width * 100, 1)
            y1n = round(float(y1) / height * 100, 1)
            x2n = round(float(x2) / width * 100, 1)
            y2n = round(float(y2) / height * 100, 1)
            box_w = round(x2n - x1n, 1)
            box_h = round(y2n - y1n, 1)

            color = get_class_color(cls_name)
            detections.append({
                "class_id": int(cls_id),
                "class_name": cls_name,
                "confidence": conf,
                "bbox_percent": {
                    "x1": x1n, "y1": y1n, "x2": x2n, "y2": y2n,
                    "width_pct": box_w, "height_pct": box_h,
                    "center_x": round(x1n + box_w / 2, 1),
                    "center_y": round(y1n + box_h / 2, 1),
                },
                "color": f"rgb{color}",
            })

            x1i, y1i, x2i, y2i = int(x1), int(y1), int(x2), int(y2)
            cv2.rectangle(img, (x1i, y1i), (x2i, y2i), color, 2)
            label = f"{cls_name} {conf}%"
            (label_w, label_h), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 2)
            cv2.rectangle(img, (x1i, y1i - label_h - 6), (x1i + label_w + 6, y1i), color, -1)
            cv2.putText(img, label, (x1i + 3, y1i - 3), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 2)

    out_filename = f"frame_{int(time.time())}.jpg"
    out_path = os.path.join(STATIC_DIR, out_filename)
    cv2.imwrite(out_path, img, [cv2.IMWRITE_JPEG_QUALITY, 85])

    image_url = f"/static/{out_filename}"
    return image_url, ndvi, detections


def drone_loop():
    while True:
        try:
            trame = simulator.generer_trame()
            image_url, ndvi, detections = process_next_image()

            if ndvi is not None:
                trame["ndvi"] = ndvi

            trame["image_url"] = image_url
            trame["detections"] = detections
            trame["detections_count"] = len(detections)

            socketio.emit("trame_drone", trame)
        except Exception as e:
            print(f"[Drone] Error in loop: {e}")

        time.sleep(2)


@app.route("/static/<filename>")
def serve_static(filename):
    return send_from_directory(STATIC_DIR, filename)


@app.route("/health")
def health():
    return {
        "status": "ok",
        "model_loaded": yolo is not None,
        "dataset_images": len(dataset_images),
        "clients": len(socketio.server.manager.rooms.get("/", {}).get("", {})) if socketio.server else 0,
    }


@socketio.on("connect")
def on_connect():
    print(f"[Drone] Client connected")


@socketio.on("disconnect")
def on_disconnect():
    print(f"[Drone] Client disconnected")


if __name__ == "__main__":
    thread = threading.Thread(target=drone_loop, daemon=True)
    thread.start()
    print("[Drone] Starting drone service on port 5102...")
    socketio.run(app, host="0.0.0.0", port=5102, debug=False, allow_unsafe_werkzeug=True)
