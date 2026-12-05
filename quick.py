import matplotlib.pyplot as plt
import seaborn as sns
import numpy as np

# Data from your actual project logs
# [True Negatives, False Positives]
# [False Negatives, True Positives]
# Note: Based on your TN (3,823,873) and TP (31,682) counts
cm = np.array([[3823873, 15000],  # Healthy correctly/incorrectly identified
               [9374, 31682]])    # Tumors missed (FN) vs correctly found (TP)

def plot_quick_cm(matrix):
    plt.figure(figsize=(7, 6))
    
    # Using 'Greens' for a professional medical look
    sns.heatmap(matrix, annot=True, fmt='d', cmap='Greens', 
                xticklabels=['Healthy', 'Tumor'], 
                yticklabels=['Healthy', 'Tumor'],
                cbar=False)
    
    plt.title('Training Results: Confusion Matrix', fontsize=14, pad=20)
    plt.xlabel('AI Predicted Diagnosis', fontsize=12)
    plt.ylabel('Actual Medical Truth', fontsize=12)
    
    # Add a note about the high TN count (Brain pixels are mostly healthy)
    plt.annotate('High TN due to pixel-wise accuracy', xy=(0.5, -0.15), 
                 xycoords='axes fraction', ha='center', fontsize=10, color='gray')
    
    plt.show()

plot_quick_cm(cm)