
from faker import Faker
import random
import math
from datetime import datetime

fake = Faker()


class SimulateurDrone:

    def __init__(self):

        self.tick = 0
        self.trame_id = 0
        self.drone_id = "DRONE-01"

        self.zones = [
            "A-1", "A-2", "A-3", "A-4", "A-5",
            "B-1", "B-2", "B-3", "B-4", "B-5",
            "C-1", "C-2", "C-3", "C-4", "C-5",
            "D-1", "D-2", "D-3", "D-4", "D-5",
            "E-1", "E-2", "E-3", "E-4", "E-5"
        ]

        self.maladies = [
            "Late Blight",
            "Powdery Mildew",
            "Rust",
            "Alternaria",
            "Botrytis"
        ]

        self.ravageurs = [
            "Aphid Colony",
            "Colorado Beetle",
            "Whitefly",
            "Thrips"
        ]

    def generer_detection(self):

        if random.random() < 0.65:

            label = random.choice(self.maladies)
            detection_type = "Disease"

        else:

            label = random.choice(self.ravageurs)
            detection_type = "Pest"

        return {
            "label": label,
            "type": detection_type,
            "confidence": random.randint(68, 96),
            "bbox": {
                "x": random.randint(50, 600),
                "y": random.randint(50, 300),
                "width": random.randint(80, 180),
                "height": random.randint(80, 180)
            }
        }

    def generer_trame(self):

        self.tick += 1
        self.trame_id += 1

        temperature = (
            26
            + 5 * math.sin(self.tick / 8)
            + random.gauss(0, 0.8)
        )

        humidite = (
            65
            + 18 * math.cos(self.tick / 10)
            + random.gauss(0, 1.5)
        )

        humidite = max(20, min(100, humidite))

        vent = max(
            0,
            random.gauss(8, 2)
        )

        pression = random.gauss(1013, 4)

        altitude = 42 + random.gauss(0, 1)

        batterie = max(
            5,
            100 - (self.tick * 0.05)
        )

        latitude = (
            33.5731
            + 0.001 * math.sin(self.tick / 15)
        )

        longitude = (
            -7.5898
            + 0.001 * math.cos(self.tick / 15)
        )

        ndvi = round(
            random.uniform(0.2, 0.95),
            2
        )

        if ndvi < 0.40:

            etat_zone = "Critical"

        elif humidite > 75 and temperature > 25:

            etat_zone = "Risk"

        else:

            etat_zone = "Healthy"

        detection = None

        if etat_zone == "Critical":
            detection = self.generer_detection()

        trame = {

            "timestamp": datetime.now().isoformat(),

            "trame_id": self.trame_id,

            "drone_id": self.drone_id,

            "zone": random.choice(self.zones),

            "latitude": round(latitude, 6),

            "longitude": round(longitude, 6),

            "altitude_m": round(altitude, 1),

            "battery_pct": round(batterie, 1),

            "temperature_c": round(temperature, 1),

            "humidity_pct": round(humidite, 1),

            "wind_kmh": round(vent, 1),

            "pressure_hpa": round(pression, 1),

            "ndvi": ndvi,

            "zone_status": etat_zone,

            "detection": detection
        }

        return trame


if __name__ == "__main__":

    simulateur = SimulateurDrone()

    while True:

        trame = simulateur.generer_trame()

        print(trame)

        import time
        time.sleep(1)

