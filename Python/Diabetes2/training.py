# training.py

import pandas as pd
import joblib
from sklearn.ensemble import RandomForestClassifier
from preprocessor import DataPreprocessor

# Load dataset
df = pd.read_csv("synthetic_training_data.csv")

# Preprocessing
preprocessor = DataPreprocessor()
X, y, features = preprocessor.preprocess_pipeline(df, is_training=True)

# Train model
model = RandomForestClassifier()
model.fit(X, y)

# Save EVERYTHING needed for inference
joblib.dump({
    "model": model,
    "preprocessor": preprocessor,
    "features": features
}, "diabetes_model.pkl")

print("✅ Model saved successfully")