import os
import sys
import json
import tempfile
import cv2
import numpy as np
from PIL import Image
from flask import Flask, request, jsonify
from flask_cors import CORS
from tensorflow.keras.models import load_model

app = Flask(__name__)
CORS(app)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

MODEL_PATH = os.path.join(BASE_DIR, "plant_disease_model.h5")
CLASS_INDICES_PATH = os.path.join(BASE_DIR, "class_indices.json")

model = load_model(MODEL_PATH)
with open(CLASS_INDICES_PATH) as f:
    class_indices = json.load(f)
classes = {v: k for k, v in class_indices.items()}

DISEASE_TYPE_MAP = {
    "bacterial": "Infection bactérienne",
    "fungal": "Maladie fongique",
    "viral": "Maladie virale",
    "pest": "Infestation d'insectes / acariens",
    "physiological": "Stress physiologique",
    "healthy": "Aucun problème détecté",
}

KEYWORD_TYPE = {
    "bacterial": "bacterial",
    "bacteria": "bacterial",
    "fungal": "fungal",
    "rust": "fungal",
    "blight": "fungal",
    "mold": "fungal",
    "mildew": "fungal",
    "scab": "fungal",
    "rot": "fungal",
    "cercospora": "fungal",
    "spot": "fungal",
    "esca": "fungal",
    "measles": "fungal",
    "scorch": "physiological",
    "virus": "viral",
    "mosaic": "viral",
    "yellow": "viral",
    "mite": "pest",
    "spider": "pest",
    "insect": "pest",
    "healthy": "healthy",
}

IMG_SIZE = 128


def classify_problem(disease_label):
    label_lower = disease_label.lower()
    for keyword, ptype in KEYWORD_TYPE.items():
        if keyword in label_lower:
            return DISEASE_TYPE_MAP[ptype]
    return "Autres anomalies visuelles"


def estimate_visual_evidence(frame, disease_label):
    evidence = []
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    lab = cv2.cvtColor(frame, cv2.COLOR_BGR2LAB)

    h, s, v = cv2.split(hsv)

    if "healthy" in disease_label.lower():
        green_mask = cv2.inRange(hsv, (35, 30, 30), (85, 255, 255))
        green_ratio = np.count_nonzero(green_mask) / green_mask.size
        evidence.append(f"Ratio de verdure: {green_ratio:.1%}")
        if green_ratio > 0.5:
            evidence.append("Végétation dense et verte")
        else:
            evidence.append("Végétation modérément verte")
        return evidence

    yellow_mask = cv2.inRange(hsv, (20, 50, 50), (35, 255, 255))
    brown_mask = cv2.inRange(hsv, (10, 50, 20), (20, 255, 200))
    yellow_ratio = np.count_nonzero(yellow_mask) / yellow_mask.size
    brown_ratio = np.count_nonzero(brown_mask) / brown_mask.size

    if yellow_ratio > 0.1:
        evidence.append(f"Zones jaunâtres: {yellow_ratio:.1%} de la frame")
    if brown_ratio > 0.05:
        evidence.append(f"Zones brûlées / nécrosées: {brown_ratio:.1%} de la frame")

    sobel = cv2.Sobel(gray, cv2.CV_64F, 1, 1, ksize=3)
    edge_density = np.mean(np.abs(sobel)) / 255.0
    if edge_density > 0.08:
        evidence.append("Texture irrégulière (déformations possibles)")

    mean_green = np.mean(gray)
    if mean_green < 100:
        evidence.append("Feuilles anormalement sombres ou décolorées")
    elif mean_green > 180:
        evidence.append("Feuilles très claires (carence possible)")

    variance = np.var(gray)
    if variance < 500:
        evidence.append("Faible variation de couleur (peu de détails visuels)")

    return evidence if evidence else ["Analyse visuelle standard effectuée"]


def risk_from_confidence(confidence):
    if confidence < 40:
        return "LOW"
    elif confidence < 70:
        return "MEDIUM"
    return "HIGH"


def health_from_label(disease_label):
    if "healthy" in disease_label.lower():
        return "Healthy"
    return "Unhealthy"


def predict_frame(frame_bgr):
    rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    pil_img = Image.fromarray(rgb)
    pil_img = pil_img.resize((IMG_SIZE, IMG_SIZE))
    img_array = np.array(pil_img) / 255.0
    img_array = np.expand_dims(img_array, axis=0)

    preds = model.predict(img_array, verbose=0)
    class_id = int(np.argmax(preds))
    confidence = round(float(np.max(preds)) * 100, 2)
    disease_label = classes[class_id]

    return disease_label, confidence, preds[0]


def recommend_actions(results, disease_labels):
    unique_labels = set(disease_labels)
    unhealthy = [l for l in unique_labels if "healthy" not in l.lower()]
    has_disease = len(unhealthy) > 0

    recommendations = []

    if has_disease:
        for label in unhealthy[:3]:
            label_lower = label.lower()
            if any(w in label_lower for w in ["blight", "rust", "mildew", "rot", "spot", "mold", "scab"]):
                recommendations.append(f"Appliquer un traitement fongicide ({label})")
            elif "bacterial" in label_lower:
                recommendations.append(f"Appliquer un traitement antibactérien ({label})")
            elif "virus" in label_lower or "mosaic" in label_lower:
                recommendations.append(f"Arracher et détruire les plants infectés ({label})")
            elif "mite" in label_lower or "spider" in label_lower:
                recommendations.append(f"Appliquer un acaricide ({label})")
            else:
                recommendations.append(f"Inspecter et traiter les zones affectées ({label})")

    avg_confidence = np.mean([r["confidence"] for r in results]) if results else 0
    high_risk = sum(1 for r in results if r["risk_level"] == "HIGH")
    medium_risk = sum(1 for r in results if r["risk_level"] == "MEDIUM")
    healthy_frames = sum(1 for r in results if r["health_status"] == "Healthy")

    degradation = False
    health_over_time = [r["health_status"] == "Healthy" for r in results]
    if len(health_over_time) > 5:
        recent_healthy = sum(health_over_time[-3:])
        early_healthy = sum(health_over_time[:3])
        if recent_healthy < early_healthy:
            degradation = True

    soil_moisture_stress = any("stress hydrique" in str(r.get("problem_type", "")).lower() or
                                "brûlé" in str(r.get("visual_evidence", "")) for r in results)
    nutrition_stress = any("jaun" in str(r.get("visual_evidence", "")) for r in results)

    if soil_moisture_stress:
        recommendations.append("Augmenter l'irrigation dans les zones critiques")
    else:
        recommendations.append("Maintenir le calendrier d'irrigation actuel")

    if nutrition_stress:
        recommendations.append("Appliquer une fertilisation azotée")

    recommendations.append("Planifier une inspection terrain des zones à risque" if has_disease
                           else "Continuer la surveillance régulière")

    if degradation:
        recommendations.append("ALERTE: Dégradation progressive détectée — intervention urgente recommandée")

    recommendations = list(dict.fromkeys(recommendations))

    return {
        "recommendations": recommendations[:6],
        "summary": {
            "total_frames": len(results),
            "healthy_frames": healthy_frames,
            "unhealthy_frames": len(results) - healthy_frames,
            "high_risk_frames": high_risk,
            "medium_risk_frames": medium_risk,
            "low_risk_frames": len(results) - high_risk - medium_risk,
            "avg_confidence": round(avg_confidence, 2),
            "progressive_degradation": degradation,
            "unique_issues": list(set(r["issue_detected"] for r in results if r["issue_detected"] != "None")),
        },
        "critical_zones": [r["frame_id"] for r in results if r["risk_level"] == "HIGH"],
        "alert": degradation,
        "alert_message": "Dégradation progressive de la santé des plantes détectée. Intervention recommandée." if degradation else "Aucune dégradation progressive détectée.",
    }


@app.route("/analyze-video", methods=["POST"])
def analyze_video():
    if "video" not in request.files:
        return jsonify({"success": False, "message": "No video file uploaded"}), 400

    video_file = request.files["video"]
    if video_file.filename == "":
        return jsonify({"success": False, "message": "No file selected"}), 400

    fps = request.args.get("fps", default=1, type=int)
    if fps < 1:
        fps = 1

    temp_dir = tempfile.mkdtemp()
    video_path = os.path.join(temp_dir, "input_video.mp4")
    video_file.save(video_path)

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return jsonify({"success": False, "message": "Could not open video file"}), 400

    video_fps = cap.get(cv2.CAP_PROP_FPS)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    if video_fps <= 0:
        video_fps = 30

    frame_interval = max(1, int(video_fps / fps))
    results = []
    disease_labels = []
    frame_idx = 0
    analysis_id = 0

    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            if frame_idx % frame_interval != 0:
                frame_idx += 1
                continue

            disease_label, confidence, all_preds = predict_frame(frame)

            if "healthy" in disease_label.lower():
                issue_detected = "None"
                problem_type = "Aucun"
                health_status = "Healthy"
            else:
                issue_detected = disease_label
                problem_type = classify_problem(disease_label)
                health_status = "Unhealthy"

            risk = risk_from_confidence(confidence)
            evidence = estimate_visual_evidence(frame, disease_label)
            timestamp_sec = round(frame_idx / video_fps, 2)

            frame_result = {
                "frame_id": f"FRAME-{analysis_id:04d}",
                "timestamp_sec": timestamp_sec,
                "observation": f"Frame {frame_idx}/{total_frames} ({timestamp_sec}s) — {issue_detected}",
                "health_status": health_status,
                "issue_detected": issue_detected,
                "problem_type": problem_type,
                "risk_level": risk,
                "confidence": confidence,
                "visual_evidence": "; ".join(evidence),
            }
            results.append(frame_result)
            disease_labels.append(disease_label)
            analysis_id += 1
            frame_idx += 1

    finally:
        cap.release()
        try:
            import shutil
            shutil.rmtree(temp_dir)
        except Exception:
            pass

    if not results:
        return jsonify({"success": False, "message": "No frames could be extracted from the video"}), 400

    temporal = recommend_actions(results, disease_labels)

    output = {
        "success": True,
        "video_info": {
            "filename": video_file.filename,
            "total_frames_video": total_frames,
            "frames_analyzed": len(results),
            "analysis_fps": fps,
        },
        "frame_analyses": results,
        "temporal_analysis": temporal,
    }

    return jsonify(output)


@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "model_loaded": True,
        "classes_count": len(classes),
    })


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5100))
    app.run(host="0.0.0.0", port=port, debug=True)
