import os
import cv2
import numpy as np
import random
import shutil
from glob import glob

SRC_IMAGES_DIR = "dataset_drone"
SRC_LABELS_DIR = "dataset_drone/labels"
OUTPUT_DIR = "datasets/drone-agriculture"

TRAIN_RATIO = 0.8
VAL_RATIO = 0.2

AUGMENTATIONS_PER_IMAGE = 40

TARGET_SIZE = 640

OUTPUT_IMAGE_EXT = ".jpg"

CLASS_NAMES = ["malade", "sain", "sol_nu", "mauvaise_herbe"]


def augment_image(image):
    augs = [image]

    h, w = image.shape[:2]

    # 1. Horizontal flip
    flipped = cv2.flip(image, 1)
    augs.append(flipped)

    # 2. Rotation ±15°
    for angle in [10, -10, 15, -15]:
        M = cv2.getRotationMatrix2D((w / 2, h / 2), angle, 1.0)
        rotated = cv2.warpAffine(image, M, (w, h), borderMode=cv2.BORDER_REFLECT)
        augs.append(rotated)

    # 3. Brightness
    for factor in [0.7, 0.85, 1.15, 1.3]:
        hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV).astype(np.float32)
        hsv[:, :, 2] = np.clip(hsv[:, :, 2] * factor, 0, 255)
        bright = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)
        augs.append(bright)

    # 4. Contrast
    for alpha in [0.6, 0.8, 1.2, 1.4]:
        contrasted = cv2.convertScaleAbs(image, alpha=alpha, beta=0)
        augs.append(contrasted)

    # 5. Gaussian blur
    for ksize in [(3, 3), (5, 5)]:
        blurred = cv2.GaussianBlur(image, ksize, 0)
        augs.append(blurred)

    # 6. Noise
    noise = np.random.randint(0, 50, image.shape, dtype=np.uint8)
    noisy = cv2.add(image, noise)
    augs.append(noisy)

    return augs


def transform_bbox(bbox, aug_type, img_w, img_h):
    x_center, y_center, bw, bh = bbox
    return bbox


def copy_labels(src_label_path, dst_label_path):
    if os.path.exists(src_label_path):
        shutil.copy2(src_label_path, dst_label_path)
        return True
    return False


def main():
    os.makedirs(f"{OUTPUT_DIR}/train/images", exist_ok=True)
    os.makedirs(f"{OUTPUT_DIR}/train/labels", exist_ok=True)
    os.makedirs(f"{OUTPUT_DIR}/val/images", exist_ok=True)
    os.makedirs(f"{OUTPUT_DIR}/val/labels", exist_ok=True)

    image_paths = sorted(glob(f"{SRC_IMAGES_DIR}/*.jpg") + glob(f"{SRC_IMAGES_DIR}/*.jpeg") + glob(f"{SRC_IMAGES_DIR}/*.png"))

    if not image_paths:
        print(f"[ERROR] Aucune image trouvée dans {SRC_IMAGES_DIR}/")
        print("Place d'abord tes 5 images dans dataset_drone/")
        return

    print(f"[INFO] {len(image_paths)} image(s) trouvée(s) dans {SRC_IMAGES_DIR}/")

    all_samples = []

    for img_path in image_paths:
        base = os.path.splitext(os.path.basename(img_path))[0]
        label_path = f"{SRC_LABELS_DIR}/{base}.txt"

        if not os.path.exists(label_path):
            print(f"[WARN] Annotation manquante pour {img_path} — ignorée")
            continue

        image = cv2.imread(img_path)
        if image is None:
            print(f"[WARN] Impossible de lire {img_path}")
            continue

        h, w = image.shape[:2]

        if h > TARGET_SIZE or w > TARGET_SIZE:
            scale = TARGET_SIZE / max(h, w)
            new_w, new_h = int(w * scale), int(h * scale)
            image = cv2.resize(image, (new_w, new_h))
            h, w = image.shape[:2]

        with open(label_path) as f:
            labels = [line.strip() for line in f if line.strip()]

        variants = augment_image(image)

        for idx, variant in enumerate(variants):
            vh, vw = variant.shape[:2]
            scale_x = vw / max(w, 1)
            scale_y = vh / max(h, 1)

            out_name = f"{base}_aug{idx:03d}"
            out_img = f"{OUTPUT_DIR}/train/images/{out_name}{OUTPUT_IMAGE_EXT}"
            out_label = f"{OUTPUT_DIR}/train/labels/{out_name}.txt"

            cv2.imwrite(out_img, variant, [cv2.IMWRITE_JPEG_QUALITY, 90])

            scaled_labels = []
            for label_line in labels:
                parts = label_line.strip().split()
                if len(parts) != 5:
                    continue
                cls_id = parts[0]
                xc, yc, bw, bh = map(float, parts[1:])
                xc = xc * scale_x
                yc = yc * scale_y
                bw = bw * scale_x
                bh = bh * scale_y
                xc = max(0.0, min(1.0, xc))
                yc = max(0.0, min(1.0, yc))
                bw = max(0.001, min(1.0, bw))
                bh = max(0.001, min(1.0, bh))
                scaled_labels.append(f"{cls_id} {xc:.6f} {yc:.6f} {bw:.6f} {bh:.6f}")

            with open(out_label, "w") as f:
                f.write("\n".join(scaled_labels))

            all_samples.append((out_img, out_label))

    random.shuffle(all_samples)
    n = len(all_samples)
    n_val = int(n * VAL_RATIO)

    for i, (img_src, lbl_src) in enumerate(all_samples):
        base = os.path.basename(img_src)
        base_label = os.path.basename(lbl_src)

        if i < n_val:
            dst_dir = f"{OUTPUT_DIR}/val"
        else:
            dst_dir = f"{OUTPUT_DIR}/train"

        shutil.move(img_src, f"{dst_dir}/images/{base}")
        shutil.move(lbl_src, f"{dst_dir}/labels/{base_label}")

    train_count = len(glob(f"{OUTPUT_DIR}/train/images/*{OUTPUT_IMAGE_EXT}"))
    val_count = len(glob(f"{OUTPUT_DIR}/val/images/*{OUTPUT_IMAGE_EXT}"))

    print(f"\n[SUCCESS] Dataset créé dans {OUTPUT_DIR}/")
    print(f"  Train: {train_count} images")
    print(f"  Val:   {val_count} images")
    print(f"  Classes: {', '.join(CLASS_NAMES)}")
    print(f"\nTu peux maintenant lancer : python train_yolo.py")


if __name__ == "__main__":
    main()
