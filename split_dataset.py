import os
import random
import shutil
from collections import defaultdict

# ---- PATHS ----
IMG_DIR = r"C:\Users\Madhura\OneDrive\Desktop\newproj1\data\BraTS2021_Training_Data\nii_check\images"
MASK_DIR = r"C:\Users\Madhura\OneDrive\Desktop\newproj1\data\BraTS2021_Training_Data\nii_check\masks"
BASE_OUTPUT = r"C:\Users\Madhura\OneDrive\Desktop\newproj1\seg_data"

random.seed(42)

# 1. Group images by Case ID (e.g., BraTS2021_00000)
all_files = os.listdir(IMG_DIR)
case_to_files = defaultdict(list)

for f in all_files:
    # Extracts the Case ID by taking everything before the last underscore
    case_id = "_".join(f.split("_")[:-1])
    case_to_files[case_id].append(f)

# 2. Split the unique Case IDs
unique_cases = list(case_to_files.keys())
random.shuffle(unique_cases)

total_cases = len(unique_cases)
train_idx = int(0.7 * total_cases)
val_idx = int(0.85 * total_cases)

case_splits = {
    "train": unique_cases[:train_idx],
    "val": unique_cases[train_idx:val_idx],
    "test": unique_cases[val_idx:]
}

# 3. Create directories and copy files
for split, cases in case_splits.items():
    img_split_path = os.path.join(BASE_OUTPUT, split, "images")
    mask_split_path = os.path.join(BASE_OUTPUT, split, "masks")
    
    os.makedirs(img_split_path, exist_ok=True)
    os.makedirs(mask_split_path, exist_ok=True)

    print(f"Copying {split} split ({len(cases)} cases)...")

    for case in cases:
        for file_name in case_to_files[case]:
            # Copy Image
            shutil.move(os.path.join(IMG_DIR, file_name), 
                        os.path.join(img_split_path, file_name))
            # Copy Mask
            shutil.move(os.path.join(MASK_DIR, file_name), 
                        os.path.join(mask_split_path, file_name))

print("\n--- Dataset split completed successfully! ---")
print(f"Total Unique Cases: {total_cases}")
print(f"Train: {len(case_splits['train'])} | Val: {len(case_splits['val'])} | Test: {len(case_splits['test'])}")