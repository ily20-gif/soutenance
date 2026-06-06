from flask import Flask, request, jsonify
from flask_cors import CORS
from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing import image
import numpy as np
import json
from PIL import Image

app = Flask(__name__)
CORS(app)

model = load_model("plant_disease_model.h5")

with open("class_indices.json") as f:
    class_indices = json.load(f)

classes = {v: k for k, v in class_indices.items()}

@app.route('/predict', methods=['POST'])
def predict():

    if 'image' not in request.files:
        return jsonify({
            "success": False,
            "message": "No image uploaded"
        }), 400

    file = request.files['image']

    if file.filename == '':
        return jsonify({
            "success": False,
            "message": "No file selected"
        }), 400

    img = Image.open(file.stream)
    img = img.resize((128, 128))
    img = np.array(img)
    img = np.expand_dims(img, axis=0)
    img = img / 255.0

    print("File received:", file.filename)
    print("Classes:", classes)

    prediction = model.predict(img)

    class_id = np.argmax(prediction)
    confidence = round(float(np.max(prediction)) * 100, 2)


    print("Prediction:", prediction)
    print("Class ID:", class_id)
    print("Disease:", classes[class_id])
    print("Confidence:", confidence)
    return jsonify({
        "success": True,
        "disease": classes[class_id],
        "confidence": confidence
    })

if __name__ == "__main__":
    app.run(port=5000, debug=True)