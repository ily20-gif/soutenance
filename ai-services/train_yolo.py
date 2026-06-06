import os
from ultralytics import YOLO

DATASET_PATH = "datasets/drone-agriculture/data.yaml"
MODEL_OUTPUT_DIR = "models"
EPOCHS = 50
BATCH = 8
IMG_SIZE = 640


def main():
    os.makedirs(MODEL_OUTPUT_DIR, exist_ok=True)

    if not os.path.exists(DATASET_PATH):
        print(f"[ERROR] Fichier dataset introuvable : {DATASET_PATH}")
        print("Exécute d'abord : python augment_dataset.py")
        return

    train_count = len(os.listdir("datasets/drone-agriculture/train/images"))
    val_count = len(os.listdir("datasets/drone-agriculture/val/images"))

    if train_count == 0 or val_count == 0:
        print("[ERROR] Le dataset est vide. Exécute d'abord : python augment_dataset.py")
        return

    print("=" * 60)
    print("  Entraînement YOLOv8n - Dataset Drone Agricole")
    print("=" * 60)
    print(f"  Images train: {train_count}")
    print(f"  Images val:   {val_count}")
    print(f"  Classes:      4 (malade, sain, sol_nu, mauvaise_herbe)")
    print(f"  Époques:      {EPOCHS}")
    print(f"  Batch:        {BATCH}")
    print(f"  Image size:   {IMG_SIZE}")
    print("=" * 60)

    model = YOLO("yolov8n.pt")

    results = model.train(
        data=DATASET_PATH,
        epochs=EPOCHS,
        batch=BATCH,
        imgsz=IMG_SIZE,
        patience=20,
        seed=42,
        device="cpu",
        workers=0,
        verbose=True,
    )

    best_model_path = "runs/detect/train/weights/best.pt"
    if os.path.exists(best_model_path):
        os.makedirs(MODEL_OUTPUT_DIR, exist_ok=True)
        final_path = os.path.join(MODEL_OUTPUT_DIR, "best.pt")
        import shutil
        shutil.copy2(best_model_path, final_path)
        print(f"\n[SUCCESS] Modèle sauvegardé : {final_path}")

        import glob
        for f in glob.glob("runs/detect/train/weights/*.pt"):
            print(f"  - {f}")

        print("\nLe modèle custom sera automatiquement utilisé par yolo_service.py")
    else:
        print(f"\n[WARN] best.pt introuvable dans runs/detect/train/weights/")
        print("Vérifie les logs d'entraînement ci-dessus.")


if __name__ == "__main__":
    main()
