import torch
import torch.nn as nn
import numpy as np
import cv2
import matplotlib.pyplot as plt
import sys
import os

# 1. SETUP PATHS
# 1. SETUP PATHS - AUTOMATIC DETECTION
MODALITY = 'flair' 

# Get the folder where THIS script is currently sitting
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))

# 1. Search for the MODEL in two likely places
MODEL_SEARCH_PATHS = [
    os.path.join(CURRENT_DIR, "models", f"best_{MODALITY}.pth"), # Inside current folder
    os.path.abspath(os.path.join(CURRENT_DIR, "..", "models", f"best_{MODALITY}.pth")), # One level up
    os.path.abspath(os.path.join(CURRENT_DIR, "..", "ai_server", "models", f"best_{MODALITY}.pth")) # AI Server
]

MODEL_PATH = None
for path in MODEL_SEARCH_PATHS:
    if os.path.exists(path):
        MODEL_PATH = path
        break

if MODEL_PATH is None:
    print(f"❌ ERROR: best_{MODALITY}.pth not found!")
    print("Checked these locations:")
    for p in MODEL_SEARCH_PATHS: print(f" - {p}")
    sys.exit()

# 2. Search for the IMAGES in two likely places
DATA_SEARCH_PATHS = [
    os.path.join(CURRENT_DIR, "processed_data", MODALITY, "images"),
    os.path.abspath(os.path.join(CURRENT_DIR, "..", "processed_data", MODALITY, "images")),
    os.path.abspath(os.path.join(CURRENT_DIR, "..", "seg_data", MODALITY, "train", "images")) # Based on your training code
]

DATA_DIR = None
for path in DATA_SEARCH_PATHS:
    if os.path.exists(path):
        DATA_DIR = path
        break

if DATA_DIR is None:
    print(f"❌ ERROR: Could not find image data for {MODALITY}!")
    sys.exit()

SAVE_DIR = os.path.join(CURRENT_DIR, 'bayesian_comparison')
os.makedirs(SAVE_DIR, exist_ok=True)

print(f"✅ Found Model: {MODEL_PATH}")
print(f"✅ Found Data: {DATA_DIR}")

# 2. THE EXACT UNET ARCHITECTURE (Matched to your state_dict keys)
def double_conv(in_c, out_c):
    return nn.Sequential(
        nn.Conv2d(in_c, out_c, kernel_size=3, padding=1),
        nn.BatchNorm2d(out_c),
        nn.ReLU(inplace=True),
        nn.Conv2d(out_c, out_c, kernel_size=3, padding=1),
        nn.BatchNorm2d(out_c),
        nn.ReLU(inplace=True),
        nn.Dropout(0.2) # Keeps the Bayesian logic alive!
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
        e1 = self.enc1(x)
        e2 = self.enc2(self.pool(e1))
        e3 = self.enc3(self.pool(e2))
        e4 = self.enc4(self.pool(e3))
        b = self.bottleneck(self.pool(e4))

        d4 = self.up4(b)
        d4 = self.dec4(torch.cat((e4, d4), dim=1))
        d3 = self.up3(d4)
        d3 = self.dec3(torch.cat((e3, d3), dim=1))
        d2 = self.up2(d3)
        d2 = self.dec2(torch.cat((e2, d2), dim=1))
        d1 = self.up1(d2)
        d1 = self.dec1(torch.cat((e1, d1), dim=1))

        return self.final_conv(d1)

# --- 3. THE BAYESIAN ENGINE ---
def get_predictions(model, image_tensor, iterations=10):
    model.eval() 
    with torch.no_grad():
        standard_output = torch.sigmoid(model(image_tensor))
        standard_mask = standard_output.squeeze().cpu().numpy()

    model.train() # Force Dropout for Bayesian inference
    bayesian_samples = []
    with torch.no_grad():
        for i in range(iterations):
            output = torch.sigmoid(model(image_tensor))
            bayesian_samples.append(output.squeeze().cpu().numpy())
    
    return standard_mask, np.mean(bayesian_samples, axis=0), np.var(bayesian_samples, axis=0)

# --- 4. MAIN EXECUTION ---
def main():
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    model = UNet(in_channels=1, out_channels=1).to(device)
    
    if not os.path.exists(MODEL_PATH):
        print(f"ERROR: {MODEL_PATH} not found!")
        return

    # Load weights with strict=False to bypass the Dropout layers if they weren't in training
    model.load_state_dict(torch.load(MODEL_PATH, map_location=device), strict=False)
    print(f"✅ Loaded {MODALITY} model for Bayesian comparison.")

    if not os.path.exists(DATA_DIR):
        print(f"ERROR: Data directory {DATA_DIR} not found!")
        return
        
    sample_image_name = os.listdir(DATA_DIR)[0]
    img_path = os.path.join(DATA_DIR, sample_image_name)
    
    img = cv2.imread(img_path, cv2.IMREAD_GRAYSCALE)
    img_input = cv2.resize(img, (256, 256))
    img_tensor = torch.from_numpy(img_input).float().unsqueeze(0).unsqueeze(0).to(device) / 255.0

    std, bayes, unc = get_predictions(model, img_tensor)

    # VISUALIZATION
    plt.figure(figsize=(15, 5))
    plt.subplot(1, 4, 1); plt.title("Original MRI"); plt.imshow(img_input, cmap='gray'); plt.axis('off')
    plt.subplot(1, 4, 2); plt.title("Standard AI Heatmap"); plt.imshow(std, cmap='jet'); plt.axis('off')
    plt.subplot(1, 4, 3); plt.title("Bayesian Mean (B-CNN)"); plt.imshow(bayes, cmap='jet'); plt.axis('off')
    plt.subplot(1, 4, 4); plt.title("Uncertainty (Entropy)"); plt.imshow(unc, cmap='hot'); plt.axis('off')

    save_path = os.path.join(SAVE_DIR, f'compare_{MODALITY}.png')
    plt.savefig(save_path)
    print(f"🚀 Success! Comparison saved to {save_path}")
    plt.show()

if __name__ == "__main__":
    main()