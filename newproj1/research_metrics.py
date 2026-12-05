import torch
import torch.nn as nn
import numpy as np
import os
import pandas as pd
import cv2
from tqdm import tqdm
import sys

# 1. THE EXACT UNET ARCHITECTURE (Matched to your state_dict)
def double_conv(in_c, out_c):
    return nn.Sequential(
        nn.Conv2d(in_c, out_c, kernel_size=3, padding=1),
        nn.BatchNorm2d(out_c),
        nn.ReLU(inplace=True),
        nn.Conv2d(out_c, out_c, kernel_size=3, padding=1),
        nn.BatchNorm2d(out_c),
        nn.ReLU(inplace=True)
    )

class UNet(nn.Module):
    def __init__(self, in_channels=1, out_channels=1):
        super(UNet, self).__init__()
        self.enc1 = double_conv(in_channels, 64)
        self.enc2 = double_conv(64, 128)
        self.enc3 = double_conv(128, 256)
        self.enc4 = double_conv(256, 512)
        self.pool = nn.MaxPool2d(2)
        self.bottleneck = double_conv(512, 1024)
        self.up4 = nn.ConvTranspose2d(1024, 512, kernel_size=2, stride=2)
        self.dec4 = double_conv(1024, 512)
        self.up3 = nn.ConvTranspose2d(512, 256, kernel_size=2, stride=2)
        self.dec3 = double_conv(512, 256)
        self.up2 = nn.ConvTranspose2d(256, 128, kernel_size=2, stride=2)
        self.dec2 = double_conv(256, 128)
        self.up1 = nn.ConvTranspose2d(128, 64, kernel_size=2, stride=2)
        self.dec1 = double_conv(128, 64)
        self.final_conv = nn.Conv2d(64, out_channels, kernel_size=1)

    def forward(self, x):
        e1 = self.enc1(x); e2 = self.enc2(self.pool(e1)); e3 = self.enc3(self.pool(e2)); e4 = self.enc4(self.pool(e3))
        b = self.bottleneck(self.pool(e4))
        d4 = self.dec4(torch.cat((e4, self.up4(b)), dim=1))
        d3 = self.dec3(torch.cat((e3, self.up3(d4)), dim=1))
        d2 = self.dec2(torch.cat((e2, self.up2(d3)), dim=1))
        d1 = self.dec1(torch.cat((e1, self.up1(d2)), dim=1))
        return self.final_conv(d1)

# 2. SETUP PATHS
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
MODALITY = ["t1ce", "t1", "t2", "flair"]
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.abspath(os.path.join(CURRENT_DIR, '..', 'models', f'best_{MODALITY}.pth'))
DATA_DIR = r"C:\Users\Madhura\OneDrive\Desktop\newproj1\seg_data"
TEST_IMG_DIR = os.path.join(DATA_DIR, MODALITY, "val", "images")
TEST_MASK_DIR = os.path.join(DATA_DIR, MODALITY, "val", "masks")

def calculate_metrics(pred, target):
    pred = (pred > 0.5).float()
    tp = (pred * target).sum().item()
    fp = (pred * (1 - target)).sum().item()
    fn = ((1 - pred) * target).sum().item()
    tn = ((1 - pred) * (1 - target)).sum().item()
    
    dice = (2 * tp) / (2 * tp + fp + fn + 1e-8)
    iou = tp / (tp + fp + fn + 1e-8)
    precision = tp / (tp + fp + 1e-8)
    recall = tp / (tp + fn + 1e-8)
    accuracy = (tp + tn) / (tp + tn + fp + fn + 1e-8)
    return [dice, iou, precision, recall, accuracy]

def main():
    if not os.path.exists(MODEL_PATH):
        print(f"❌ ERROR: Model not found at {MODEL_PATH}"); return

    model = UNet(1, 1).to(DEVICE)
    model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE), strict=False)
    model.eval()

    all_metrics = []
    images = os.listdir(TEST_IMG_DIR)
    print(f"🔬 Calculating AI Metrics for {len(images)} samples...")

    with torch.no_grad():
        for img_name in tqdm(images):
            img = cv2.imread(os.path.join(TEST_IMG_DIR, img_name), cv2.IMREAD_GRAYSCALE)
            mask = cv2.imread(os.path.join(TEST_MASK_DIR, img_name), cv2.IMREAD_GRAYSCALE)
            if img is None or mask is None: continue
            
            img_t = torch.from_numpy(cv2.resize(img, (256, 256))).float().unsqueeze(0).unsqueeze(0).to(DEVICE) / 255.0
            mask_t = torch.from_numpy(cv2.resize(mask, (256, 256))).float().to(DEVICE) / 255.0
            mask_t = (mask_t > 0.5).float()

            output = torch.sigmoid(model(img_t)).squeeze()
            all_metrics.append(calculate_metrics(output, mask_t))
            

    avg = np.mean(all_metrics, axis=0)
    df = pd.DataFrame([avg], columns=['Dice Score', 'IoU', 'Precision', 'Recall', 'Accuracy'])
    print("\n" + "="*40 + "\n📊 FINAL RESEARCH RESULTS\n" + "="*40)
    print(df.to_string(index=False))
    df.to_csv(f"research_results_{MODALITY}.csv", index=False)

if __name__ == "__main__":
    main()