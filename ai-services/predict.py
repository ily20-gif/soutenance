from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing import image
import numpy as np
import json

# Load model once
model = load_model("plant_disease_model.h5")

with open("class_indices.json") as f:
    class_indices = json.load(f)

classes = {v: k for k, v in class_indices.items()}


def predict_image(file):

    img = image.load_img(file, target_size=(128, 128))
    img = image.img_to_array(img)

    img = np.expand_dims(img, axis=0)
    img = img / 255.0

    prediction = model.predict(img, verbose=0)

    class_id = np.argmax(prediction)

    disease = classes[class_id]
    confidence = round(float(np.max(prediction)) * 100, 2)

    return {
        "disease": disease,
        "confidence": confidence
    }