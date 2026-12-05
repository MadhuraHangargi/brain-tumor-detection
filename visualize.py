import torch
import torch.nn.functional as F
import numpy as np
import matplotlib.pyplot as plt
import cv2
import os
from models.unet import UNet # Ensure this path matches your project structure

# ================= CONFIG =================
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
MODEL_PATH = "models/best_flair.pth" # Update with your best modality
SAVE_DIR = "visual_results"
os.makedirs(SAVE_DIR, exist_ok=True)

def visualize_prediction(image_path, model, threshold=0.5):
    # 1. Load and Preprocess Image
    # Assumes image is grayscale MRI
    img_raw = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
    img_resized = cv2.resize(img_raw, (256, 256))
    
    # Normalize (Ensure this matches your training normalization)
    img_input = img_resized / 255.0
    img_tensor = torch.from_numpy(img_input).float().unsqueeze(0).unsqueeze(0).to(DEVICE)

    # 2. Model Prediction
    model.eval()
    with torch.no_grad():
        output = model(img_tensor)
        # Convert logits to probability heatmap
        probs = torch.sigmoid(output).squeeze().cpu().numpy()
    
    # --- NEW CONFIDENCE FORMULA ---
    tumor_mask = probs > threshold
    if np.any(tumor_mask):
        # We average the probability of the pixels the model thinks are tumors
        confidence = np.mean(probs[tumor_mask]) * 100
        prediction_text = "Tumor Detected"
    else:
        # If no tumor, confidence is how sure it is about the background
        confidence = (1 - np.mean(probs)) * 100
        prediction_text = "Healthy"

    tumor_area_pixels = tumor_mask.sum()
    tumor_area_pct = (tumor_area_pixels / probs.size) * 100

    # 4. Generate Heatmap (Jet colormap: Blue > Yellow -> Red)
    # We apply the heatmap to the probability map
    heatmap = cv2.applyColorMap(np.uint8(255 * probs), cv2.COLORMAP_JET)
    heatmap = cv2.cvtColor(heatmap, cv2.COLOR_BGR2RGB)

    # 5. Creating the Visualization
    plt.figure(figsize=(10, 10), facecolor='#000022') # Dark blue background
    plt.imshow(img_resized, cmap='gray') 
    plt.imshow(heatmap, alpha=0.4) 
    
    title_color = 'white' if confidence > 70 else 'red'
    plt.title(f"{prediction_text}\nConfidence: {confidence:.2f}% | Area: {tumor_area_pct:.2f}%", 
              fontsize=16, color=title_color, pad=20)
    plt.axis('off')

    # 6. Adding Doctor Warning if Confidence is low
    if confidence < 70:
        plt.figtext(0.5, 0.02, "⚠️ DOCTOR OPINION REQUIRED: Low Confidence", 
                    ha="center", fontsize=12, color="white", bbox={"facecolor":"red", "alpha":0.8, "pad":5})

    save_path = os.path.join(SAVE_DIR, os.path.basename(image_path))
    plt.savefig(save_path)
    plt.show()

# ================= EXECUTION =================
if __name__ == "__main__":
    # Initialize Model
    model = UNet(1, 1).to(DEVICE)
    model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE))
    
    # Lets Test on a specific scan
    test_image = r"C:\Users\Madhura\OneDrive\Desktop\newproj1\seg_data\flair\val\images\Brats2021_00281_96.png"
    visualize_prediction(test_image, model)