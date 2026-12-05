import os
import nibabel as nib
import numpy as np
from PIL import Image
import random

# ---------------- CONFIG ----------------

SOURCE_DIR = r"C:\Users\Madhura\OneDrive\Desktop\newproj1\data\BraTS2021_Training_Data"
OUTPUT_BASE = r"C:\Users\Madhura\OneDrive\Desktop\newproj1\modal_png"

MODALITIES = ["flair", "t1", "t1ce", "t2"]
MAX_SLICES_PER_MODALITY = 400

random.seed(42)

# ------------- HELPER FUNCTION -------------

def save_slice(volume, slice_idx, save_path):
    slice_img = volume[:, :, slice_idx]

    # Normalize to 0–255
    slice_img = (slice_img - slice_img.min()) / (slice_img.max() - slice_img.min() + 1e-8)
    slice_img = (slice_img * 255).astype(np.uint8)

    Image.fromarray(slice_img).save(save_path)


# ------------- CREATE OUTPUT FOLDERS -------------

for mod in MODALITIES:
    os.makedirs(os.path.join(OUTPUT_BASE, mod, "images"), exist_ok=True)
    os.makedirs(os.path.join(OUTPUT_BASE, mod, "masks"), exist_ok=True)


# ------------- COLLECT ALL TUMOR SLICES -------------

patients = sorted(os.listdir(SOURCE_DIR))

print(f"Found {len(patients)} patients\n")

for mod in MODALITIES:

    print(f"Processing modality: {mod}")

    all_tumor_slices = []

    for patient in patients:

        p_path = os.path.join(SOURCE_DIR, patient)

        seg_path = os.path.join(p_path, f"{patient}_seg.nii.gz")
        mod_path = os.path.join(p_path, f"{patient}_{mod}.nii.gz")

        if not os.path.exists(seg_path) or not os.path.exists(mod_path):
            continue

        seg_data = nib.load(seg_path).get_fdata()

        # Find tumor slices
        slice_sums = np.sum(seg_data, axis=(0, 1))
        tumor_indices = np.where(slice_sums > 0)[0]

        for idx in tumor_indices:
            all_tumor_slices.append((patient, idx))

    print(f"Total tumor slices found: {len(all_tumor_slices)}")

    # Randomly select up to 400 slices
    selected = random.sample(
        all_tumor_slices,
        min(MAX_SLICES_PER_MODALITY, len(all_tumor_slices))
    )

    print(f"Saving {len(selected)} slices for {mod}\n")

    for patient, slice_idx in selected:

        p_path = os.path.join(SOURCE_DIR, patient)

        seg_path = os.path.join(p_path, f"{patient}_seg.nii.gz")
        mod_path = os.path.join(p_path, f"{patient}_{mod}.nii.gz")

        seg_data = nib.load(seg_path).get_fdata()
        vol_data = nib.load(mod_path).get_fdata()

        # Save image
        save_slice(
            vol_data,
            slice_idx,
            os.path.join(
                OUTPUT_BASE,
                mod,
                "images",
                f"{patient}_{slice_idx}.png"
            )
        )

        # Save mask
        save_slice(
            seg_data,
            slice_idx,
            os.path.join(
                OUTPUT_BASE,
                mod,
                "masks",
                f"{patient}_{slice_idx}.png"
            )
        )

print("\nExtraction complete.")