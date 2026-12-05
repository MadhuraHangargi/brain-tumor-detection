import os
import torch
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from PIL import Image
from train_unet import UNet, calculate_metrics # Ensure these are accessible

# --- CONFIGURATION ---
MODALITY = "t2" # Change to T1, T2, etc.
MODEL_PATH = f"./models/best_{MODALITY.lower()}.pth"
TEST_IMG_DIR = f"./seg_data/{MODALITY}/test/images"
TEST_MASK_DIR = f"./seg_data/{MODALITY}/test/masks"
REPORT_DIR = f"./Audit_Report_{MODALITY}"
os.makedirs(REPORT_DIR, exist_ok=True)

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# --- LOAD MODEL ---
model = UNet().to(DEVICE)
model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE))
model.eval()

audit_data = []

print(f"🚀 Starting Consolidated Audit for {MODALITY}...")

for filename in os.listdir(TEST_IMG_DIR):
    if filename.endswith(".png"):
        img_path = os.path.join(TEST_IMG_DIR, filename)
        mask_path = os.path.join(TEST_MASK_DIR, filename)
        
        # 1. Load & Preprocess
        raw_img = Image.open(img_path).convert("L").resize((256, 256))
        img_arr = np.array(raw_img) / 255.0
        img_tensor = torch.from_numpy(img_arr).float().unsqueeze(0).unsqueeze(0).to(DEVICE)
        
        raw_mask = Image.open(mask_path).convert("L").resize((256, 256))
        mask_arr = (np.array(raw_mask) / 255.0 > 0.5).astype(np.float32)
        mask_tensor = torch.from_numpy(mask_arr).unsqueeze(0).unsqueeze(0).to(DEVICE)

        # 2. Prediction & Metrics
        with torch.no_grad():
            output = model(img_tensor)
            prob_map = torch.sigmoid(output).squeeze().cpu().numpy()
            
            # Use your fixed calculate_metrics function
            acc, sens, prec, cm = calculate_metrics(output, mask_tensor)
            tn, fp, fn, tp = cm

        # 3. Log Hard Numbers
        status = "PASS" if acc > 0.85 else "FAIL"
        if fn > 100: status = "MISS" # High False Negatives
        
        audit_data.append({
            "File": filename,
            "Accuracy": round(acc * 100, 2),
            "Sensitivity": round(sens * 100, 2),
            "Precision": round(prec * 100, 2),
            "False_Positives": fp,
            "False_Negatives": fn,
            "Result": status
        })

        # 4. Generate Visual Heatmap Comparison
        fig, axes = plt.subplots(1, 3, figsize=(15, 5))
        axes[0].imshow(img_arr, cmap='gray')
        axes[0].set_title("Original MRI")
        
        axes[1].imshow(img_arr, cmap='gray')
        axes[1].imshow(mask_arr, cmap='Reds', alpha=0.4)
        axes[1].set_title("Ground Truth (Expert)")
        
        axes[2].imshow(img_arr, cmap='gray')
        im = axes[2].imshow(prob_map, cmap='jet', alpha=0.5)
        axes[2].set_title(f"AI Prediction (Acc: {acc*100:.1f}%)")
        
        for ax in axes: ax.axis('off')
        
        # Add a colorbar to the heatmap to show confidence
        plt.colorbar(im, ax=axes[2], fraction=0.046, pad=0.04)
        
        plt.savefig(os.path.join(REPORT_DIR, f"visual_{filename}"))
        plt.close()

# 5. Save Final CSV
df = pd.DataFrame(audit_data)
df.to_csv(os.path.join(REPORT_DIR, f"audit_log_{MODALITY}.csv"), index=False)

print(f"\n✅ AUDIT COMPLETE")
print(f"📂 Visuals and CSV saved to: {REPORT_DIR}")
print("-" * 30)
print(df["Result"].value_counts())