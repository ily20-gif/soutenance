from flask import Flask, request, jsonify
from flask_cors import CORS
import joblib
import numpy as np

app = Flask(__name__)
CORS(app)

# Models
disease_model = joblib.load("disease_risk_model.pkl")
pest_model = joblib.load("pest_risk_model.pkl")
water_model = joblib.load("water_stress_model.pkl")
nutrition_model = joblib.load("nutrition_deficit_model.pkl")

# Encoders
disease_encoder = joblib.load("disease_risk_encoder.pkl")
pest_encoder = joblib.load("pest_risk_encoder.pkl")
water_encoder = joblib.load("water_stress_encoder.pkl")
nutrition_encoder = joblib.load("nutrition_deficit_encoder.pkl")

soil_encoder = joblib.load("soil_encoder.pkl")
crop_encoder = joblib.load("crop_encoder.pkl")


@app.route("/predict-risk", methods=["POST"])
def predict_risk():
    print(request.json)
    print("Soil classes:", soil_encoder.classes_)
    print("Crop classes:", crop_encoder.classes_)
    data = request.json

    sample = np.array([[
        float(data["temperature"]),
        float(data["humidity"]),
        float(data["rainfall"]),
        soil_encoder.transform([data["soil_type"]])[0],
        crop_encoder.transform([data["crop_type"]])[0]
    ]])

    disease = disease_encoder.inverse_transform(
        disease_model.predict(sample)
    )[0]

    pest = pest_encoder.inverse_transform(
        pest_model.predict(sample)
    )[0]

    water = water_encoder.inverse_transform(
        water_model.predict(sample)
    )[0]

    nutrition = nutrition_encoder.inverse_transform(
        nutrition_model.predict(sample)
    )[0]

    if disease == "High":
        recommendations = [
            "Apply preventive fungicide immediately",
            "Monitor crops twice daily",
            "Improve field drainage",
            "Increase spacing between plants"
        ]

    elif disease == "Medium":
        recommendations = [
            "Inspect crops every 2 days",
            "Monitor humidity levels",
            "Remove affected leaves if detected"
        ]

    else:  
        recommendations = [
            "Continue regular monitoring",
            "Maintain irrigation schedule",
            "Follow standard fertilization practices"
        ]

    print("INPUT:", sample)

    print("Disease =", disease)
    print("Pest =", pest)
    print("Water =", water)
    print("Nutrition =", nutrition)

    return jsonify({
        "disease_risk": disease,
        "pest_risk": pest,
        "water_stress": water,
        "nutrition_deficit": nutrition,
        "recommendations": recommendations
    })


if __name__ == "__main__":
    app.run(port=5001, debug=True)