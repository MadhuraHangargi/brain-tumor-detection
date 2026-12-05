import os #folderpaths
import random #shuffle
import shutil #move

BASE_INPUT = r"C:\Users\Madhura\OneDrive\Desktop\newproj1\modal_png"
BASE_OUTPUT = r"C:\Users\Madhura\OneDrive\Desktop\newproj1\seg_data"

MODALITIES = ["flair", "t1", "t1ce", "t2"]

random.seed(42)

for mod in MODALITIES:

    print(f"\nSplitting {mod}")

    img_dir = os.path.join(BASE_INPUT, mod, "images") #create path
    mask_dir = os.path.join(BASE_INPUT, mod, "masks")

    images = sorted(os.listdir(img_dir)) #arrange line wises
    random.shuffle(images)

    total = len(images)
    train_split = int(0.7 * total)  #split train
    val_split = int(0.85 * total) #split test

    splits = {
        "train": images[:train_split],
        "val": images[train_split:val_split],
        "test": images[val_split:]
    }

    for split in splits:

        os.makedirs(os.path.join(BASE_OUTPUT, mod, split, "images"), exist_ok=True)
        os.makedirs(os.path.join(BASE_OUTPUT, mod, split, "masks"), exist_ok=True)

        for img_name in splits[split]:

            shutil.move(
                os.path.join(img_dir, img_name),
                os.path.join(BASE_OUTPUT, mod, split, "images", img_name)
            )

            shutil.move(
                os.path.join(mask_dir, img_name),
                os.path.join(BASE_OUTPUT, mod, split, "masks", img_name)
            )

    print(f"{mod} → Total: {total}")
    print(f"Train: {len(splits['train'])}")
    print(f"Val: {len(splits['val'])}")
    print(f"Test: {len(splits['test'])}")

print("\nSplitting complete.")