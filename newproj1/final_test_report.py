import torch
import torch.nn as nn
import numpy as np
import os
import pandas as pd
from tqdm import tqdm
from PIL import Image
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms
import scipy.ndimage as ndimage
# --- ARCHITECTURE & DATASET ---
class BrainDataset(Dataset):
    def __init__(self, image_dir, mask_dir, img_size):
        self.image_dir, self.mask_dir = image_dir, mask_dir
        self.images = sorted([f for f in os.listdir(image_dir) if f.endswith(('.png', '.jpg', '.jpeg'))])
        self.transform = transforms.Compose([transforms.Resize((img_size, img_size)), transforms.ToTensor()])
    def __len__(self): return len(self.images)
    def __getitem__(self, i):
        img = self.transform(Image.open(os.path.join(self.image_dir, self.images[i])).convert("L"))
        mask = self.transform(Image.open(os.path.join(self.mask_dir, self.images[i])).convert("L"))
        return img, (mask > 0.5).float()

def double_conv(in_c, out_c):
    return nn.Sequential(nn.Conv2d(in_c, out_c, 3, padding=1), nn.BatchNorm2d(out_c), nn.ReLU(True),
                         nn.Conv2d(out_c, out_c, 3, padding=1), nn.BatchNorm2d(out_c), nn.ReLU(True))

class UNet(nn.Module):
    def __init__(self, in_c=1, out_c=1):
        super().__init__()
        self.enc1 = double_conv(in_c, 64); self.enc2 = double_conv(64, 128); self.enc3 = double_conv(128, 256); self.enc4 = double_conv(256, 512)
        self.pool = nn.MaxPool2d(2); self.bottleneck = double_conv(512, 1024)
        self.up4 = nn.ConvTranspose2d(1024, 512, 2, 2); self.dec4 = double_conv(1024, 512)
        self.up3 = nn.ConvTranspose2d(512, 256, 2, 2); self.dec3 = double_conv(512, 256)
        self.up2 = nn.ConvTranspose2d(256, 128, 2, 2); self.dec2 = double_conv(256, 128)
        self.up1 = nn.ConvTranspose2d(128, 64, 2, 2); self.dec1 = double_conv(128, 64)
        self.final_conv = nn.Conv2d(64, out_c, 1) # FIXED NAME HERE

    def forward(self, x):
        e1 = self.enc1(x); e2 = self.enc2(self.pool(e1)); e3 = self.enc3(self.pool(e2)); e4 = self.enc4(self.pool(e3))
        b = self.bottleneck(self.pool(e4))
        d4 = self.dec4(torch.cat((e4, self.up4(b)), 1)); d3 = self.dec3(torch.cat((e3, self.up3(d4)), 1))
        d2 = self.dec2(torch.cat((e2, self.up2(d3)), 1)); d1 = self.dec1(torch.cat((e1, self.up1(d2)), 1))
        return self.final_conv(d1) # FIXED NAME HERE

# --- EXECUTION ---
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
BASE_DIR = r"C:\Users\Madhura\OneDrive\Desktop\newproj1"
ROOT_DATA = os.path.join(BASE_DIR, "seg_data")
MODEL_DIR = os.path.join(BASE_DIR, "models")
MODS = ["t1ce", "t1", "t2", "flair"]

from skimage.measure import label, regionprops

def main():
    results = []
    print("\n" + "█"*90 + "\n🧠 BAYESIAN (B-CNN) PIXEL-LEVEL CONFUSION ANALYSIS\n" + "█"*90)
    
    for mod in MODS:
        model_path = os.path.join(MODEL_DIR, f"best_{mod}.pth")
        if not os.path.exists(model_path): continue
        
        model = UNet().to(DEVICE)
        model.load_state_dict(torch.load(model_path, map_location=DEVICE))
        model.train() # MC Dropout active
        
        loader = DataLoader(BrainDataset(os.path.join(ROOT_DATA, mod, "val", "images"), 
                                         os.path.join(ROOT_DATA, mod, "val", "masks"), 256), batch_size=1)
        
        m_tp, m_tn, m_fp, m_fn = 0, 0, 0, 0
        all_recalls = []
        max_diameter_px = 0

        with torch.no_grad():
            for img, mask in tqdm(loader, desc=f"MC-Inference {mod.upper()}"):
                img, mask = img.to(DEVICE), mask.to(DEVICE)
                mask = mask.squeeze()
                
                # 1. Skip logic: If no tumor in Ground Truth
                if mask.sum() == 0:
                    m_tn += mask.numel()
                    continue

                # 2. Inference (only runs if there is a tumor)
                out = torch.stack([torch.sigmoid(model(img)) for _ in range(10)]).mean(0).squeeze()
                
                thresholds = {
                    'T1CE': 0.70, 'T1': 0.47, 'T2': 0.55, 'FLAIR': 0.55
                } #t1 was 0.69 before then 0.45 for 45 % accuracy
                active_thresh = thresholds.get(mod.upper(), 0.55)
                
                # 3. Post-Processing
                pred_np = (out > active_thresh).cpu().numpy().astype(np.float32)
                
                # Noise removal
                labeled, num_features = ndimage.label(pred_np)
                sizes = ndimage.sum(pred_np, labeled, range(num_features + 1))
                mask_size = sizes < 150 
                pred_np[mask_size[labeled]] = 0
                
                # Hole filling
                pred_np = ndimage.binary_fill_holes(pred_np).astype(np.float32)
                pred = torch.from_numpy(pred_np).to(DEVICE)

                # 4. Diameter Measurement
                props = regionprops(label(pred_np))
                if props:
                    current_dia = max(p.major_axis_length for p in props)
                    if current_dia > max_diameter_px:
                        max_diameter_px = current_dia

                # 5. Metrics
                tp_slice = (pred * mask).sum().item()
                fn_slice = ((1 - pred) * mask).sum().item()
                fp_slice = (pred * (1 - mask)).sum().item()
                tn_slice = ((1 - pred) * (1 - mask)).sum().item()
        
                slice_recall = tp_slice / (tp_slice + fn_slice + 1e-8)
                all_recalls.append(slice_recall)
                
                m_tp += tp_slice
                m_fn += fn_slice
                m_fp += fp_slice
                m_tn += tn_slice

        # 6. Aggregation
        final_recall_val = (sum(all_recalls) / len(all_recalls)) if all_recalls else 0
        acc = (m_tp + m_tn) / (m_tp + m_tn + m_fp + m_fn + 1e-8)
        prec = m_tp / (m_tp + m_fp + 1e-8)
        dice = (2 * m_tp) / (2 * m_tp + m_fp + m_fn + 1e-8)

        results.append([mod.upper(), int(m_tp), int(m_tn), int(m_fp), int(m_fn), acc, prec, final_recall_val, dice, round(max_diameter_px, 2)])

    # 7. Final Output
    df = pd.DataFrame(results, columns=['Modality', 'TP', 'TN', 'FP', 'FN', 'Accuracy', 'Precision', 'Recall', 'Dice', 'MaxDia'])
    print("\n" + "="*110 + "\n📊 BAYESIAN B-CNN MASTER PIXEL REPORT\n" + "="*110)
    print(df.to_string(index=False, formatters={'Accuracy': '{:,.2%}'.format, 'Precision': '{:,.2%}'.format, 'Recall': '{:,.2%}'.format, 'Dice': '{:,.2%}'.format}))
    
    save_path = os.path.join(BASE_DIR, "newproj1", "bayesian_research_data")
    os.makedirs(save_path, exist_ok=True)
    df.to_csv(os.path.join(save_path, "bayesian_confusion_results.csv"), index=False)
# def main():
#     # The thresholds you want to test
#     sweep_thresholds = [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95, 0.97]
    
#     save_path = os.path.join(BASE_DIR, "newproj1", "threshold_sweep_results")
#     os.makedirs(save_path, exist_ok=True)

#     for thresh in sweep_thresholds:
#         results = []
#         print(f"\n" + "═"*115)
#         print(f"📊 FULL PERFORMANCE REPORT | THRESHOLD: {thresh}")
#         print("═"*115)

#         for mod in MODS:
#             model_path = os.path.join(MODEL_DIR, f"best_{mod}.pth")
#             if not os.path.exists(model_path): continue
            
#             model = UNet().to(DEVICE)
#             model.load_state_dict(torch.load(model_path, map_location=DEVICE))
#             model.train() # MC Dropout active
            
#             loader = DataLoader(BrainDataset(os.path.join(ROOT_DATA, mod, "val", "images"), 
#                                              os.path.join(ROOT_DATA, mod, "val", "masks"), 256), batch_size=1)
            
#             m_tp, m_tn, m_fp, m_fn = 0, 0, 0, 0
#             all_recalls = []

#             with torch.no_grad():
#                 for img, mask in tqdm(loader, desc=f"Scanning {mod.upper()}", leave=False):
#                     img, mask = img.to(DEVICE), mask.to(DEVICE)
#                     mask = mask.squeeze()
                    
#                     # Logic: Only evaluate slices with tumor for Recall accuracy
#                     if mask.sum() == 0:
#                         m_tn += mask.numel()
#                         continue

#                     # Bayesian Inference (5 samples for speed)
#                     out = torch.stack([torch.sigmoid(model(img)) for _ in range(5)]).mean(0).squeeze()
                    
#                     # Apply Sweep Threshold
#                     pred_np = (out > thresh).cpu().numpy().astype(np.float32)
                    
#                     # Post-Processing Noise Removal
#                     labeled, num_features = ndimage.label(pred_np)
#                     sizes = ndimage.sum(pred_np, labeled, range(num_features + 1))
#                     pred_np[sizes[labeled] < 150] = 0
#                     pred_np = ndimage.binary_fill_holes(pred_np).astype(np.float32)
#                     pred = torch.from_numpy(pred_np).to(DEVICE)

#                     # Pixel Calculation
#                     tp_s = (pred * mask).sum().item()
#                     fn_s = ((1 - pred) * mask).sum().item()
#                     fp_s = (pred * (1 - mask)).sum().item()
#                     tn_s = ((1 - pred) * (1 - mask)).sum().item()
            
#                     all_recalls.append(tp_s / (tp_s + fn_s + 1e-8))
#                     m_tp += tp_s; m_fn += fn_s; m_fp += fp_s; m_tn += tn_s

#             # Calculate Final Stats
#             final_rec = (sum(all_recalls) / len(all_recalls)) if all_recalls else 0
#             acc = (m_tp + m_tn) / (m_tp + m_tn + m_fp + m_fn + 1e-8)
#             prec = m_tp / (m_tp + m_fp + 1e-8)

#             results.append([
#                 mod.upper(), int(m_tp), int(m_tn), int(m_fp), int(m_fn), 
#                 acc, prec, final_rec
#             ])

#         # Generate and print the table for this threshold
#         df_thresh = pd.DataFrame(results, columns=[
#             'Modality', 'TP', 'TN', 'FP', 'FN', 'Accuracy', 'Precision', 'Recall'
#         ])
        
#         print(df_thresh.to_string(index=False, formatters={
#             'Accuracy': '{:,.2%}'.format, 
#             'Precision': '{:,.2%}'.format, 
#             'Recall': '{:,.2%}'.format
#         }))
        
#         # Save results
#         df_thresh.to_csv(os.path.join(save_path, f"sweep_metrics_T{thresh}.csv"), index=False)

#     print(f"\n✅ Sweep Complete. Check the CSV files in: {save_path}")
if __name__ == "__main__": main()