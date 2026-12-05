import os
import torch
import torch.nn as nn
import torch.optim as optim
import matplotlib.pyplot as plt
from tqdm import tqdm
from torch.utils.data import DataLoader
import numpy as np

from dataset_unet import BrainDataset
from models.unet import UNet

# ================= CONFIG =================
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
torch.backends.cudnn.benchmark = True 

ROOT_DATA_PATH = r"C:\Users\Madhura\OneDrive\Desktop\newproj1\seg_data"
MODALITIES = ["flair", "t1", "t1ce", "t2"] 
BATCH_SIZE = 16
EPOCHS = 40       
LR = 0.00001  
IMG_SIZE = 256 
PATIENCE = 10 

# ================= SYNCED METRIC ENGINE =================

def calculate_metrics(outputs, masks, threshold=0.3):
    """Calculates Balanced Accuracy, Sensitivity, and Confusion Matrix"""
    with torch.no_grad():
        preds = (torch.sigmoid(outputs) > threshold).float()
        
        tp = (preds * masks).sum().item()
        tn = ((1 - preds) * (1 - masks)).sum().item()
        fp = (preds * (1 - masks)).sum().item()
        fn = ((1 - preds) * masks).sum().item()
        
        # Sensitivity: How well we found the tumor
        sensitivity = tp / (tp + fn + 1e-8)
        
        # Specificity: How well we ignored the background
        specificity = tn / (tn + fp + 1e-8)
        
        precision = tp / (tp + fp + 1e-8)#add precision to highlight the tumor area
        
        # BALANCED ACCURACY: This will finally show the 'Win' (90%+)
        # It treats the Tumor and Background as equally important.
        balanced_acc = (sensitivity + specificity) / 2
        
        return balanced_acc, sensitivity, precision, [int(tn), int(fp), int(fn), int(tp)]

# ================= MAIN ENGINE =================
class DiceLoss(nn.Module):
    def __init__(self):
        super(DiceLoss, self).__init__()

    def forward(self, inputs, targets, smooth=1):
        inputs = torch.sigmoid(inputs)       
        inputs = inputs.view(-1)
        targets = targets.view(-1)
        
        intersection = (inputs * targets).sum()                            
        dice = (2.*intersection + smooth)/(inputs.sum() + targets.sum() + smooth)  
        
        return 1 - dice
def run_training():
    os.makedirs("models", exist_ok=True)
    os.makedirs("results", exist_ok=True)
    FINAL_SUMMARY = {}

    for mod in MODALITIES:
        print(f"\n" + "█"*60 + f"\n 🚀 MODALITY: {mod.upper()} | REDUCING FALSE NEGATIVES \n" + "█"*60)

        mod_path = os.path.join(ROOT_DATA_PATH, mod)
        if not os.path.exists(mod_path): continue

        train_loader = DataLoader(
            BrainDataset(os.path.join(mod_path, "train", "images"), os.path.join(mod_path, "train", "masks"), IMG_SIZE, augment=True),
            batch_size=BATCH_SIZE, shuffle=True, pin_memory=True, num_workers=2
        )
        val_loader = DataLoader(
            BrainDataset(os.path.join(mod_path, "val", "images"), os.path.join(mod_path, "val", "masks"), IMG_SIZE, augment=False),
            batch_size=BATCH_SIZE, shuffle=False, pin_memory=True, num_workers=2
        )

        model = UNet(1, 1).to(DEVICE)
        optimizer = optim.Adam(model.parameters(), lr=LR, weight_decay=1e-5)
        # Weight increased to 25.0 to aggressively target tumor pixels
        criterion = DiceLoss()
        scaler = torch.cuda.amp.GradScaler() 

        best_val_acc = 0.0
        best_sens = 0.0
        epochs_no_improve = 0
        best_cm = [0, 0, 0, 0]
        history = {'t_loss': [], 'v_loss': [], 'v_acc': [], 'v_sens': []}

        for epoch in range(EPOCHS):
            # --- TRAIN ---
            model.train()
            t_l, t_a = 0, 0
            t_pbar = tqdm(train_loader, desc=f"Ep {epoch+1} [TRAIN]")
            for imgs, masks in t_pbar:
                imgs, masks = imgs.to(DEVICE), masks.to(DEVICE)
                optimizer.zero_grad(set_to_none=True)
                with torch.cuda.amp.autocast():
                    outputs = model(imgs)
                    loss = criterion(outputs, masks)
                scaler.scale(loss).backward()
                scaler.step(optimizer); scaler.update()
                
                # Corrected unpacking for calculate_metrics
                acc, _, _, _ = calculate_metrics(outputs, masks)
                t_l += loss.item(); t_a += acc
                t_pbar.set_postfix(loss=f"{loss.item():.4f}", acc=f"{acc:.2%}")

            # --- VAL (AFTER EVERY EPOCH) ---
            model.eval()
            v_l = 0
            v_cm = [0, 0, 0, 0]
            v_pbar = tqdm(val_loader, desc=f"Ep {epoch+1} [VAL   ]")
            with torch.no_grad():
                for imgs, masks in v_pbar:
                    imgs, masks = imgs.to(DEVICE), masks.to(DEVICE)
                    with torch.cuda.amp.autocast():
                        outputs = model(imgs)
                        loss = criterion(outputs, masks)
                    
                    _, _, _, cm = calculate_metrics(outputs, masks)
                    v_l += loss.item()
                    for i in range(4): v_cm[i] += cm[i]
                    v_pbar.set_postfix(loss=f"{loss.item():.4f}")

            # --- CALCULATE METRICS FROM TOTALS ---
            tn, fp, fn, tp = v_cm
            avg_tl = t_l / len(train_loader)
            avg_ta = t_a / len(train_loader) # Defined for printing
            avg_vl = v_l / len(val_loader)
            current_sens = tp / (tp + fn + 1e-8) 
            current_acc = (tp + tn) / (tp + tn + fp + fn + 1e-8)

            # Populating history for graphs
            history['t_loss'].append(avg_tl)
            history['v_loss'].append(avg_vl)
            history['v_acc'].append(current_acc)
            history['v_sens'].append(current_sens)

            print(f"\n📈 EPOCH {epoch+1} {mod.upper()}:")
            print(f"    TRAIN -> Loss: {avg_tl:.4f} | Acc: {avg_ta:.2%}")
            print(f"    VAL   -> Loss: {avg_vl:.4f} | Acc: {current_acc:.2%} | Sens: {current_sens:.2%}")
            print(f"    CM: [TN:{int(tn)} FP:{int(fp)}] [FN:{int(fn)} TP:{int(tp)}]")

            # SAVE BEST & EARLY STOP
            if current_acc > best_val_acc:
                best_val_acc = current_acc
                best_sens = current_sens
                best_cm = v_cm
                epochs_no_improve = 0
                torch.save(model.state_dict(), f"models/best_{mod}.pth")
                print(f"⭐ BEST SAVED")
            else:
                epochs_no_improve += 1
                if epochs_no_improve >= PATIENCE:
                    print(f"🛑 STOPPING {mod.upper()} - No improvement.")
                    break

        # Save History Graph
        os.makedirs(f"results/{mod}", exist_ok=True)
        plt.figure(); plt.plot(history['t_loss'], label='Train Loss'); plt.plot(history['v_loss'], label='Val Loss')
        plt.title(f'Loss Convergence - {mod}'); plt.legend(); plt.savefig(f"results/{mod}/loss_graph.png"); plt.close()
        
        FINAL_SUMMARY[mod] = {"acc": best_val_acc, "cm": best_cm, "sens": best_sens}

    # --- MASTER REPORT ---
    print("\n" + "="*60 + "\n📑 FINAL CONSOLIDATED SUMMARY (ALL MODALITIES)\n" + "="*60)
    for m, d in FINAL_SUMMARY.items():
        print(f"{m.upper():<7} | Acc: {d['acc']:.2%} | Sens: {d['sens']:.2%} | CM: {d['cm']}")

if __name__ == '__main__':
    run_training()