import os
import torch
from torch.utils.data import Dataset
from PIL import Image
import numpy as np
from torchvision import transforms
from torchvision.transforms import InterpolationMode
import random
import torchvision.transforms.functional as TF

class BrainDataset(Dataset):
    def __init__(self, image_dir, mask_dir, img_size, augment=False):
        self.augment = augment
        self.image_dir = image_dir #loads img file path
        self.mask_dir = mask_dir
        self.images = sorted(os.listdir(image_dir))# sort then by numbers

        self.image_transform = transforms.Compose([
            transforms.Resize((img_size, img_size)),
            transforms.ToTensor()
        ])

        self.mask_transform = transforms.Compose([
            transforms.Resize((img_size, img_size), interpolation=InterpolationMode.NEAREST),#nearest because the masks are always binary - yes or no 0 and 1 if not masks gets blurry
            transforms.ToTensor()
        ])

    def __len__(self):
        return len(self.images)

    def __getitem__(self, index):
        img_name = self.images[index]
        img_path = os.path.join(self.image_dir, img_name)
        mask_path = os.path.join(self.mask_dir, img_name)

        # Open as Grayscale (L)
        image = Image.open(img_path).convert("L")
        mask = Image.open(mask_path).convert("L")
        if self.augment:
            if random.random() > 0.5:
                image = TF.hflip(image)
                mask = TF.hflip(mask)
            if random.random() > 0.5:
                image = TF.vflip(image)
                mask = TF.vflip(mask)
            angle = random.uniform(-5, 5)
            image = TF.rotate(image, angle)
            mask = TF.rotate(mask, angle, interpolation=InterpolationMode.NEAREST)
        
        image = self.image_transform(image)
        mask = self.mask_transform(mask)
            
        # Ensure mask is a float tensor (0.0 or 1.0) for BCE loss
 
        mask = (mask > 0.5).float()
        
        return image, mask