# preprocessor.py

import pandas as pd
import numpy as np
from sklearn.preprocessing import StandardScaler, LabelEncoder


class DataPreprocessor:
    """Handles all data preprocessing and cleaning"""

    def __init__(self):
        self.scaler = StandardScaler()
        self.label_encoders = {}

    def preprocess_pipeline(self, df, is_training=True):
        df_clean = df.copy()

        df_clean = df_clean.drop_duplicates()
        df_clean = self.handle_missing_values(df_clean)
        df_clean = self.remove_outliers(df_clean)
        df_clean = self.feature_engineering(df_clean)
        df_clean = self.encode_categorical(df_clean, is_training)

        features = ['age', 'bmi', 'glucose', 'pregnancies', 'family_diabetes']

        engineered_features = ['glucose_age_ratio', 'bmi_age_ratio']
        for feat in engineered_features:
            if feat in df_clean.columns:
                features.append(feat)

        X = df_clean[features]

        if is_training:
            X_scaled = self.scaler.fit_transform(X)
        else:
            X_scaled = self.scaler.transform(X)

        y = df_clean['diabetes_status'] if 'diabetes_status' in df_clean.columns else None

        return X_scaled, y, features

    def handle_missing_values(self, df):
        numerical_cols = ['age', 'bmi', 'glucose', 'pregnancies']
        for col in numerical_cols:
            if col in df.columns:
                df[col].fillna(df[col].median(), inplace=True)

        if 'family_diabetes' in df.columns:
            df['family_diabetes'].fillna(df['family_diabetes'].mode()[0], inplace=True)

        return df

    def remove_outliers(self, df):
        for col in ['age', 'bmi', 'glucose']:
            if col in df.columns:
                Q1 = df[col].quantile(0.25)
                Q3 = df[col].quantile(0.75)
                IQR = Q3 - Q1

                lower = Q1 - 1.5 * IQR
                upper = Q3 + 1.5 * IQR

                df[col] = df[col].clip(lower, upper)

        return df

    def feature_engineering(self, df):
        if 'glucose' in df.columns and 'age' in df.columns:
            df['glucose_age_ratio'] = df['glucose'] / (df['age'] + 1)

        if 'bmi' in df.columns and 'age' in df.columns:
            df['bmi_age_ratio'] = df['bmi'] / (df['age'] + 1)

        return df

    def encode_categorical(self, df, is_training):
        if 'family_diabetes' in df.columns:
            if is_training:
                le = LabelEncoder()
                df['family_diabetes'] = le.fit_transform(df['family_diabetes'])
                self.label_encoders['family_diabetes'] = le
            else:
                le = self.label_encoders['family_diabetes']
                df['family_diabetes'] = le.transform(df['family_diabetes'])

        return df