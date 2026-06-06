from flask import Flask, request, jsonify
from flask_cors import CORS
from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing import image
import numpy as np
import os

app = Flask(__name__)
CORS(app)

MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "plant-disease-detector", "best_vgg16_model.h5")
SOLUTIONS_DIR = os.path.join(os.path.dirname(__file__), "..", "plant-disease-detector", "solutions")
IMG_SIZE = 128
UNKNOWN_THRESHOLD = 0.60

disease_classes = [
    "Bacterial Spot",
    "Leaf Blight",
    "Rust",
    "Powdery Mildew",
    "Early Blight",
    "Healthy"
]

try:
    model = load_model(MODEL_PATH)
    print(f"[VGG] Model loaded from {MODEL_PATH}")
except Exception as e:
    print(f"[VGG] ERROR loading model: {e}")
    model = None


def load_solution(disease_name):
    path = os.path.join(SOLUTIONS_DIR, f"{disease_name}.txt")
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return f.read()
    return None


@app.route("/predict-vgg", methods=["POST"])
def predict_vgg():
    if model is None:
        return jsonify({"success": False, "message": "Model not loaded"}), 500

    if "image" not in request.files:
        return jsonify({"success": False, "message": "No image uploaded"}), 400

    file = request.files["image"]
    if file.filename == "":
        return jsonify({"success": False, "message": "No file selected"}), 400

    img = image.load_img(file, target_size=(IMG_SIZE, IMG_SIZE))
    x = image.img_to_array(img)
    x = np.expand_dims(x, axis=0) / 255.0

    preds = model.predict(x, verbose=0)
    pred_class = int(np.argmax(preds))
    confidence = float(np.max(preds))

    if confidence < UNKNOWN_THRESHOLD or pred_class >= len(disease_classes):
        label = "Unknown"
    else:
        label = disease_classes[pred_class]

    solution = load_solution(label) if label != "Unknown" else None

    return jsonify({
        "success": True,
        "disease": label,
        "confidence": round(confidence * 100, 2),
        "solution": solution
    })


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "model_loaded": model is not None})


if __name__ == "__main__":
    app.run(port=5002, debug=True)
