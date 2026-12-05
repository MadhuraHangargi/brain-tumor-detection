import torch
import torch.nn as nn
import numpy as np
import os
import pandas as pd
from tqdm import tqdm
from PIL import Image
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms
from skimage.measure import regionprops, label
from skimage import morphology
import scipy.ndimage as ndimage
# --- 1. DATASET CLASS ---
class BrainDataset(Dataset):
    def __init__(self, image_dir, mask_dir, img_size):
        self.image_dir, self.mask_dir = image_dir, mask_dir
        self.images = sorted([f for f in os.listdir(image_dir) if f.endswith(('.png', '.jpg', '.jpeg'))])
        self.transform = transforms.Compose([
            transforms.Resize((img_size, img_size)),
            transforms.ToTensor()
        ])
    def __len__(self): return len(self.images)
    def __getitem__(self, i):
        img = self.transform(Image.open(os.path.join(self.image_dir, self.images[i])).convert("L"))
        mask = self.transform(Image.open(os.path.join(self.mask_dir, self.images[i])).convert("L"))
        return img, (mask > 0.5).float()

# --- 2. ARCHITECTURE (Matches your trained .pth files) ---
def double_conv(in_c, out_c):
    return nn.Sequential(
        nn.Conv2d(in_c, out_c, 3, padding=1), nn.BatchNorm2d(out_c), nn.ReLU(True),
        nn.Conv2d(out_c, out_c, 3, padding=1), nn.BatchNorm2d(out_c), nn.ReLU(True)
    )

class UNet(nn.Module):
    def __init__(self, in_c=1, out_c=1):
        super().__init__()
        self.enc1 = double_conv(in_c, 64); self.enc2 = double_conv(64, 128)
        self.enc3 = double_conv(128, 256); self.enc4 = double_conv(256, 512)
        self.pool = nn.MaxPool2d(2); self.bottleneck = double_conv(512, 1024)
        self.up4 = nn.ConvTranspose2d(1024, 512, 2, 2); self.dec4 = double_conv(1024, 512)
        self.up3 = nn.ConvTranspose2d(512, 256, 2, 2); self.dec3 = double_conv(512, 256)
        self.up2 = nn.ConvTranspose2d(256, 128, 2, 2); self.dec2 = double_conv(256, 128)
        self.up1 = nn.ConvTranspose2d(128, 64, 2, 2); self.dec1 = double_conv(128, 64)
        self.final_conv = nn.Conv2d(64, out_c, 1) # Matches your .pth keys

    def forward(self, x):
        e1 = self.enc1(x); e2 = self.enc2(self.pool(e1)); e3 = self.enc3(self.pool(e2)); e4 = self.enc4(self.pool(e3))
        b = self.bottleneck(self.pool(e4))
        d4 = self.dec4(torch.cat((e4, self.up4(b)), 1)); d3 = self.dec3(torch.cat((e3, self.up3(d4)), 1))
        d2 = self.dec2(torch.cat((e2, self.up2(d3)), 1)); d1 = self.dec1(torch.cat((e1, self.up1(d2)), 1))
        return self.final_conv(d1)
def main():
    DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    BASE_DIR = r"C:\Users\Madhura\OneDrive\Desktop\newproj1"
    ROOT_DATA = os.path.join(BASE_DIR, "seg_data")
    MODEL_DIR = os.path.join(BASE_DIR, "models")
    MODS = ["t1ce", "t1", "t2", "flair"]
    
    # --- 1. SET THIS TO FALSE TO SEE PURE THRESHOLD IMPACT ---
    APPLY_CLEANING = False 

    results = []
    print("\n" + "═"*90 + "\n📉 STANDARD CNN (SNN) PIXEL-LEVEL CONFUSION ANALYSIS\n" + "═"*90)
    
    for mod in MODS:
        model_path = os.path.join(MODEL_DIR, f"best_{mod}.pth")
        if not os.path.exists(model_path): continue
            
        model = UNet().to(DEVICE)
        model.load_state_dict(torch.load(model_path, map_location=DEVICE))
        model.eval() 
        
        loader = DataLoader(BrainDataset(os.path.join(ROOT_DATA, mod, "val", "images"), 
                                         os.path.join(ROOT_DATA, mod, "val", "masks"), 256), batch_size=1)
        
        m_tp, m_tn, m_fp, m_fn = 0, 0, 0, 0
        total_predicted_area = 0 
        tumor_slices_count = 0    
        max_modality_diameter = 0
        
        with torch.no_grad():
            for img, mask in tqdm(loader, desc=f"Scanning {mod.upper()}"):
                img, mask = img.to(DEVICE), mask.to(DEVICE)
                mask = mask.squeeze()
                
                #if mask.sum() == 0:
                    #m_tn += mask.numel()
                    #continue
                
                # Inference
                out = torch.sigmoid(model(img)).squeeze()

                # --- 2. THRESHOLD SETTINGS ---
                thresholds = {
                    'T1CE': 0.70, 'T1': 0.40, 'T2': 0.68, 'FLAIR': 0.70 #0.40 was 60
                }
                active_thresh = thresholds.get(mod.upper(), 0.50)
                
                # Apply Threshold (Raw)
                pred_np = (out > active_thresh).cpu().numpy().astype(bool)
                
                # Track Area BEFORE cleaning for maximum sensitivity to threshold
                current_area = np.sum(pred_np)
                total_predicted_area += current_area
                tumor_slices_count += 1
                
                # Optional Cleaning
                if APPLY_CLEANING:
                    # If threshold is high, binary_fill_holes "cancels" the threshold effect
                    # If threshold is low, remove_small_objects "cancels" the threshold effect
                    pred_np = morphology.remove_small_objects(pred_np, min_size=100)
                    pred_np = ndimage.binary_fill_holes(pred_np)
                
                pred = torch.from_numpy(pred_np).float().to(DEVICE)
                
                # Track Diameter (Per Image)
                props = regionprops(label(pred_np))
                if props:
                    current_dia = max(p.major_axis_length for p in props)
                    if current_dia > max_modality_diameter:
                        max_modality_diameter = current_dia
                
                # Pixel Metrics
                m_tp += (pred * mask).sum().item()
                m_tn += ((1-pred) * (1-mask)).sum().item()
                m_fp += (pred * (1-mask)).sum().item()
                m_fn += ((1-pred) * mask).sum().item()

        # --- 3. FINAL CALCULATIONS PER MODALITY ---
        avg_area = total_predicted_area / (tumor_slices_count + 1e-8)
        total_pixels = m_tp + m_tn + m_fp + m_fn + 1e-8
        acc = (m_tp + m_tn) / total_pixels
        prec = m_tp / (m_tp + m_fp + 1e-8)
        rec = m_tp / (m_tp + m_fn + 1e-8)
        dice = (2 * m_tp) / (2 * m_tp + m_fp + m_fn + 1e-8)

        # Added avg_area to the list (11 items total)
        results.append([
            mod.upper(), int(m_tp), int(m_tn), int(m_fp), int(m_fn), 
            acc, prec, rec, dice, round(max_modality_diameter, 2), int(avg_area)
        ])

    # --- 4. OUTPUT MASTER TABLE (Updated Headers) ---
    df = pd.DataFrame(results, columns=[
        'Modality', 'TP', 'TN', 'FP', 'FN', 
        'Accuracy', 'Precision', 'Recall', 'Dice', 'Max Dia', 'Avg Area'
    ])
    
    print("\n" + "="*120 + "\n📊 STANDARD SNN MASTER REPORT\n" + "="*120)
    print(df.to_string(index=False, formatters={
        'Accuracy': '{:,.2%}'.format, 'Precision': '{:,.2%}'.format, 
        'Recall': '{:,.2%}'.format, 'Dice': '{:,.2%}'.format
    }))
# --- 3. MAIN ENGINE ---
# def main():
#     DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
#     BASE_DIR = r"C:\Users\Madhura\OneDrive\Desktop\newproj1"
#     ROOT_DATA = os.path.join(BASE_DIR, "seg_data")
#     MODEL_DIR = os.path.join(BASE_DIR, "models")
#     MODS = ["t1ce", "t1", "t2", "flair"]
    
#     results = []
#     print("\n" + "═"*90 + "\n📉 STANDARD CNN (SNN) PIXEL-LEVEL CONFUSION ANALYSIS\n" + "═"*90)
    
#     for mod in MODS:
#         model_path = os.path.join(MODEL_DIR, f"best_{mod}.pth")
#         if not os.path.exists(model_path):
#             print(f"⚠️ Skipping {mod}: Model file not found.")
#             continue
            
#         model = UNet().to(DEVICE)
#         model.load_state_dict(torch.load(model_path, map_location=DEVICE))
#         model.eval() # Deterministic (No Dropout)
        
#         img_path = os.path.join(ROOT_DATA, mod, "val", "images")
#         mask_path = os.path.join(ROOT_DATA, mod, "val", "masks")
#         if not os.path.exists(img_path): continue
            
#         loader = DataLoader(BrainDataset(img_path, mask_path, 256), batch_size=1)
#         m_tp, m_tn, m_fp, m_fn = 0, 0, 0, 0
        
#         total_predicted_area = 0  # <--- Add this to track total area
#         tumor_slices_count = 0    # <--- Track how many slices actually had tumors
#         max_modality_diameter = 0
        
#         with torch.no_grad():
#             for img, mask in tqdm(loader, desc=f"Scanning {mod.upper()}"):
#                 img, mask = img.to(DEVICE), mask.to(DEVICE)
#                 mask = mask.squeeze()
#                 if mask.sum() == 0:
#                     m_tn += mask.numel()
#                     continue
#                 out = torch.sigmoid(model(img)).squeeze()
#                 #out = torch.stack([torch.sigmoid(model(img)) for _ in range(10)]).mean(0).squeeze()
#                 #pred = (torch.sigmoid(model(img)) > 0.5).float().squeeze()
#                 thresholds = {
#                     'T1CE': 0.70,  # Keeping your Best 94.5% Recall
#                     'T1': 0.58,    # Sensitive for T1 # before it was 65, 55, 75,70
#                     'T2': 0.60,    # High threshold to kill T2 fluid noise #before it was 75, 55 now 50, now 65, now 60
#                     'FLAIR': 0.70  # High threshold for FLAIR # perfect rightnow
#                 }
#                 active_thresh = thresholds.get(mod.upper(), 0.50)
                
#                 pred_np = (out > active_thresh).cpu().numpy().astype(bool)
                
#                 current_area = np.sum(pred_np)
#                 total_predicted_area += current_area
#                 tumor_slices_count += 1
                
#                 if APPLY_CLEANING:
#                     pred_np = morphology.remove_small_objects(pred_np, min_size=100)
#                     pred_np = ndimage.binary_fill_holes(pred_np)
#                 #pred_np = morphology.remove_small_objects(pred_np, min_size=100) # Clean Accuracy
#                 #pred_np = ndimage.binary_fill_holes(pred_np) # Fix Recall
#                 pred = torch.from_numpy(pred_np).float().to(DEVICE)
                
#                 #pred = (out > active_thresh).float()
#                 props = regionprops(label(pred_np))
#                 if props:
#                     current_dia = max(p.major_axis_length for p in props)
#                     if current_dia > max_modality_diameter:
#                         max_modality_diameter = current_dia
#                 #mask = mask.squeeze()
                
#                 m_tp += (pred * mask).sum().item()
#                 m_tn += ((1-pred) * (1-mask)).sum().item()
#                 m_fp += (pred * (1-mask)).sum().item()
#                 m_fn += ((1-pred) * mask).sum().item()
#         labeled_pred = label(pred_np)
#         props = regionprops(labeled_pred)
        
#         tumor_diameter = 0
#         if props:
#             # Takes the largest diameter found in the final slice processed
#             tumor_diameter = max(p.major_axis_length for p in props)
        
#         tumor_area = m_tp
#         # Calculate metrics from pixel totals
#         avg_area = total_predicted_area / (tumor_slices_count + 1e-8)
#         total_pixels = m_tp + m_tn + m_fp + m_fn + 1e-8
#         acc = (m_tp + m_tn) / total_pixels
#         prec = m_tp / (m_tp + m_fp + 1e-8)
#         rec = m_tp / (m_tp + m_fn + 1e-8)
#         dice = (2 * m_tp) / (2 * m_tp + m_fp + m_fn + 1e-8)
#         # Aggregating for the table
#         results.append([
#             mod.upper(), int(m_tp), int(m_tn), int(m_fp), int(m_fn), 
#             acc, prec, rec, dice, round(max_modality_diameter, 2), int(avg_area)
#         ])
#     # 4. OUTPUT MASTER TABLE
#     df = pd.DataFrame(results, columns=[
#         'Modality', 'TP', 'TN', 'FP', 'FN', 
#         'Accuracy', 'Precision', 'Recall', 'Dice', 'Max Dia(px)'
#     ])
#     print("\n" + "="*110 + "\n📊 STANDARD SNN MASTER REPORT WITH TUMOR METRICS\n" + "="*110)
#     print(df.to_string(index=False, formatters={
#         'Accuracy': '{:,.2%}'.format, 
#         'Precision': '{:,.2%}'.format, 
#         'Recall': '{:,.2%}'.format,
#         'Dice': '{:,.2%}'.format
#     }))
    #print("\n" + "="*100 + "\n📊 STANDARD SNN RAW PIXEL REPORT\n" + "="*100)
    #print(df.to_string(index=False, formatters={'Accuracy': '{:,.2%}'.format, 'Precision': '{:,.2%}'.format, 'Recall': '{:,.2%}'.format}))
    
    save_path = os.path.join(BASE_DIR, "newproj1", "standard_cnn_research_data")
    os.makedirs(save_path, exist_ok=True)
    df.to_csv(os.path.join(save_path, "snn_confusion_results.csv"), index=False)
    print(f"\n✅ Results saved to: {save_path}")

if __name__ == "__main__":
    main()