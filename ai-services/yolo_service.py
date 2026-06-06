import os
import sys
import json
import tempfile
import numpy as np
import cv2
from PIL import Image
from flask import Flask, request, jsonify
from flask_cors import CORS
from tensorflow.keras.models import load_model
from ultralytics import YOLO

app = Flask(__name__)
CORS(app)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

CNN_MODEL_PATH = os.path.join(BASE_DIR, "plant_disease_model.h5")
CLASS_INDICES_PATH = os.path.join(BASE_DIR, "class_indices.json")
CUSTOM_YOLO_PATH = os.path.join(BASE_DIR, "models", "best.pt")

CUSTOM_CLASSES = ["malade", "sain", "sol_nu", "mauvaise_herbe"]
CUSTOM_COLORS = {
    "malade": (255, 0, 0),
    "sain": (0, 200, 0),
    "sol_nu": (139, 69, 19),
    "mauvaise_herbe": (255, 165, 0),
}

cnn_model = None
try:
    cnn_model = load_model(CNN_MODEL_PATH)
    with open(CLASS_INDICES_PATH) as f:
        class_indices = json.load(f)
    cnn_classes = {v: k for k, v in class_indices.items()}
    print(f"[YOLO] CNN model loaded ({len(cnn_classes)} classes)")
except Exception as e:
    cnn_classes = {}
    print(f"[YOLO] CNN model not available: {e}")

if os.path.exists(CUSTOM_YOLO_PATH):
    yolo = YOLO(CUSTOM_YOLO_PATH)
    using_custom = True
    print(f"[YOLO] Using CUSTOM model: {CUSTOM_YOLO_PATH}")
    print(f"[YOLO] Custom classes: {CUSTOM_CLASSES}")
else:
    yolo = YOLO("yolov8n.pt")
    using_custom = False
    print(f"[YOLO] Using COCO model (fallback). Train a custom model for better results.")
    print(f"[YOLO] Run: python train_yolo.py")

IMG_SIZE = 128


def estimate_ndvi(frame_bgr):
    frame_rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    frame_rgb = frame_rgb.astype(np.float32) / 255.0

    red = frame_rgb[:, :, 0]
    green = frame_rgb[:, :, 1]
    blue = frame_rgb[:, :, 2]

    nir_approx = green * 0.6 + red * 0.3 + blue * 0.1
    red_chan = red

    denominator = nir_approx + red_chan + 1e-10
    ndvi = (nir_approx - red_chan) / denominator

    raw_mean = float(np.mean(ndvi))
    ndvi_clipped = max(0.0, min(1.0, (raw_mean + 1) / 2))
    return round(ndvi_clipped, 3)


def classify_region_cnn(region_bgr):
    if region_bgr.size == 0 or region_bgr.shape[0] < 10 or region_bgr.shape[1] < 10:
        return None, 0

    rgb = cv2.cvtColor(region_bgr, cv2.COLOR_BGR2RGB)
    pil_img = Image.fromarray(rgb)
    pil_img = pil_img.resize((IMG_SIZE, IMG_SIZE))
    img_array = np.array(pil_img) / 255.0
    img_array = np.expand_dims(img_array, axis=0)

    preds = cnn_model.predict(img_array, verbose=0)
    class_id = int(np.argmax(preds))
    confidence = round(float(np.max(preds)) * 100, 2)
    disease_label = cnn_classes[class_id]

    return disease_label, confidence


def coco_to_agriculture(yolo_class_id, yolo_class_name):
    AGRICULTURE_MAP = {
        "bird": "Pest Bird", "cat": "Animal Intrusion", "dog": "Animal Intrusion",
        "cow": "Animal Intrusion", "horse": "Animal Intrusion", "sheep": "Animal Intrusion",
        "person": "Personnel Detected", "potted plant": "Plant Detected",
    }
    name_lower = yolo_class_name.lower()
    if name_lower in AGRICULTURE_MAP:
        return AGRICULTURE_MAP[name_lower]
    return yolo_class_name


def get_class_color(class_name):
    return CUSTOM_COLORS.get(class_name.lower(), (255, 0, 0))


@app.route("/detect", methods=["POST"])
def detect():
    if "image" not in request.files:
        return jsonify({"success": False, "message": "No image uploaded"}), 400

    file = request.files["image"]
    temp_dir = tempfile.mkdtemp()
    path = os.path.join(temp_dir, file.filename or "image.jpg")
    file.save(path)

    try:
        img = cv2.imread(path)
        if img is None:
            return jsonify({"success": False, "message": "Could not read image"}), 400

        height, width = img.shape[:2]
        results = yolo(path, verbose=False)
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

                if using_custom:
                    cls_name = CUSTOM_CLASSES[cls_id] if cls_id < len(CUSTOM_CLASSES) else f"class_{cls_id}"
                    agri_label = cls_name
                else:
                    cls_name = yolo.names[cls_id] if cls_id < len(yolo.names) else f"class_{cls_id}"
                    agri_label = coco_to_agriculture(cls_id, cls_name)

                x1n = round(float(x1) / width * 100, 1)
                y1n = round(float(y1) / height * 100, 1)
                x2n = round(float(x2) / width * 100, 1)
                y2n = round(float(y2) / height * 100, 1)
                box_w = round(x2n - x1n, 1)
                box_h = round(y2n - y1n, 1)

                disease = None
                disease_conf = 0
                if using_custom and cls_name == "malade" and cnn_model is not None:
                    x1i, y1i, x2i, y2i = int(x1), int(y1), int(x2), int(y2)
                    region = img[max(0, y1i):min(height, y2i), max(0, x1i):min(width, x2i)]
                    disease, disease_conf = classify_region_cnn(region)
                elif not using_custom and cls_name.lower() in ["potted plant"] and cnn_model is not None:
                    x1i, y1i, x2i, y2i = int(x1), int(y1), int(x2), int(y2)
                    region = img[max(0, y1i):min(height, y2i), max(0, x1i):min(width, x2i)]
                    disease, disease_conf = classify_region_cnn(region)

                color = get_class_color(agri_label)
                detection = {
                    "class_id": int(cls_id),
                    "class_name": cls_name,
                    "agriculture_label": agri_label,
                    "confidence": conf,
                    "bbox_percent": {
                        "x1": x1n, "y1": y1n, "x2": x2n, "y2": y2n,
                        "width_pct": box_w, "height_pct": box_h,
                        "center_x": round(x1n + box_w / 2, 1),
                        "center_y": round(y1n + box_h / 2, 1),
                    },
                    "bbox_pixels": {
                        "x1": int(x1), "y1": int(y1), "x2": int(x2), "y2": int(y2),
                    },
                    "color": f"rgb{color}",
                }

                if disease:
                    detection["disease_classification"] = {
                        "label": disease,
                        "confidence": disease_conf,
                    }

                detections.append(detection)

        model_info = {
            "type": "custom" if using_custom else "coco",
            "classes": CUSTOM_CLASSES if using_custom else list(yolo.names.values()),
        }

        return jsonify({
            "success": True,
            "model": model_info,
            "frame_width": width,
            "frame_height": height,
            "ndvi": ndvi,
            "ndvi_label": "Healthy" if ndvi > 0.7 else "Moderate" if ndvi > 0.4 else "Poor",
            "detections_count": len(detections),
            "detections": detections,
        })

    finally:
        try:
            import shutil
            shutil.rmtree(temp_dir)
        except Exception:
            pass


@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "yolo_model": "custom (models/best.pt)" if using_custom else "yolov8n.pt (COCO fallback)",
        "cnn_model": cnn_model is not None,
        "custom_classes": CUSTOM_CLASSES,
    })


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5101))
    app.run(host="0.0.0.0", port=port, debug=True)
