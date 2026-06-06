import pandas as pd
import joblib

from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder

df = pd.read_csv("dataset/agriculture_risk_dataset.csv")

soil_encoder = LabelEncoder()
crop_encoder = LabelEncoder()

df["soil_type"] = soil_encoder.fit_transform(df["soil_type"])
df["crop_type"] = crop_encoder.fit_transform(df["crop_type"])

X = df[[
    "temperature",
    "humidity",
    "rainfall",
    "soil_type",
    "crop_type"
]]

targets = [
    "disease_risk",
    "pest_risk",
    "water_stress",
    "nutrition_deficit"
]

print(df.head())
print(df.columns.tolist())
for target in targets:
    print("\n", target)
    print(df[target].value_counts())

    encoder = LabelEncoder()

    y = encoder.fit_transform(df[target])

    X_train, X_test, y_train, y_test = train_test_split(
        X, y,
        test_size=0.2,
        random_state=42
    )

    model = RandomForestClassifier(
        n_estimators=100,
        random_state=42
    )

    model.fit(X_train, y_train)

    score = model.score(X_test, y_test)

    print(target, "accuracy =", score)

    joblib.dump(model, f"{target}_model.pkl")
    joblib.dump(encoder, f"{target}_encoder.pkl")

joblib.dump(soil_encoder, "soil_encoder.pkl")
joblib.dump(crop_encoder, "crop_encoder.pkl")

print("All models saved")