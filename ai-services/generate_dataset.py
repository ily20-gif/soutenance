import pandas as pd
import random

data = []

soil_types = ["Clay", "Loamy", "Sandy", "Calcareous"]
crop_types = ["Tomato", "Wheat", "Corn", "Grape", "Potato"]

for _ in range(5000):

    temperature = round(random.uniform(5, 45), 1)
    humidity = round(random.uniform(10, 100), 1)
    rainfall = round(random.uniform(0, 300), 1)

    soil_type = random.choice(soil_types)
    crop_type = random.choice(crop_types)

    # Disease Risk
    if humidity > 70 and temperature > 20 and rainfall > 50:
        disease_risk = "High"
    elif humidity > 60:
        disease_risk = "Medium"
    else:
        disease_risk = "Low"

    # Pest Risk
    if temperature > 28 and humidity < 50:
        pest_risk = "High"
    elif temperature > 24:
        pest_risk = "Medium"
    else:
        pest_risk = "Low"

    # Water Stress
    if rainfall < 20 and soil_type == "Sandy":
        water_stress = "High"
    elif rainfall < 50:
        water_stress = "Medium"
    else:
        water_stress = "Low"

    # Nutrition Deficit
    if soil_type == "Calcareous" and crop_type in ["Tomato", "Grape"]:
        nutrition_deficit = "High"
    elif soil_type == "Calcareous":
        nutrition_deficit = "Medium"
    else:
        nutrition_deficit = "Low"

    data.append([
        temperature,
        humidity,
        rainfall,
        soil_type,
        crop_type,
        disease_risk,
        pest_risk,
        water_stress,
        nutrition_deficit
    ])

df = pd.DataFrame(data, columns=[
    "temperature",
    "humidity",
    "rainfall",
    "soil_type",
    "crop_type",
    "disease_risk",
    "pest_risk",
    "water_stress",
    "nutrition_deficit"
])

df.to_csv("agriculture_risk_dataset.csv", index=False)

print("Dataset generated successfully!")
print(df.head())