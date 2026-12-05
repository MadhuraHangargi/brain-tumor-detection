import pandas as pd
import os

# 1. Setup paths
modalities = ['flair', 't1', 't1ce', 't2']
dfs = []

# 2. Gather all the data
for m in modalities:
    path = f"./Audit_Report_{m}/audit_log_{m}.csv"
    if os.path.exists(path):
        temp_df = pd.read_csv(path)[['File', 'Result', 'Accuracy']]
        temp_df.columns = ['File', f'{m}_Result', f'{m}_Acc']
        dfs.append(temp_df)

# 3. Merge everything into one clean table
from functools import reduce
master_df = reduce(lambda left, right: pd.merge(left, right, on='File', how='outer'), dfs)

# 4. Add the Ethics Status Logic
def check_ethics(row):
    results = [str(row[f'{m}_Result']) for m in modalities if f'{m}_Result' in row]
    if 'MISS' in results: return "❌ HIGH RISK: MISS DETECTED"
    if 'FAIL' in results: return "⚠️ ATTENTION: LOW ACCURACY"
    return "✅ VERIFIED"

master_df['Ethics_Status'] = master_df.apply(check_ethics, axis=1)

# 5. EXPORT TO REAL EXCEL
output_file = "BRAIN_AI_MASTER_REPORT.xlsx"
master_df.to_excel(output_file, index=False)

print(f"✨ Success! Your clean Excel report is ready: {output_file}")