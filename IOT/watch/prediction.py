import argparse
import json
import os

import numpy as np
import pandas as pd
import shap
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import MinMaxScaler


def load_training_data(dataset_path: str):
    if not os.path.exists(dataset_path):
        raise FileNotFoundError(
            f"heart.csv not found at '{dataset_path}'. "
            "Please place your heart dataset (with columns trestbps, chol, thalach, target) "
            "next to prediction.py."
        )

    data = pd.read_csv(dataset_path)

    required_cols = {"trestbps", "chol", "thalach", "target"}
    missing = required_cols - set(data.columns)
    if missing:
        raise ValueError(
            f"heart.csv is missing required columns: {', '.join(sorted(missing))}"
        )

    # Fill missing cholesterol values defensively
    if data["chol"].isnull().sum() > 0:
        data["chol"].fillna(data["chol"].median(), inplace=True)

    features = data[["trestbps", "chol", "thalach"]].copy()
    outcome = data["target"].astype(int)

    # Augment with synthetic high-cholesterol, lower-heart-rate
    # cases so the model sees a wider range of risky profiles.
    features, outcome = augment_high_cholesterol_cases(features, outcome)

    return features, outcome


def augment_high_cholesterol_cases(
    features: pd.DataFrame,
    outcome: pd.Series,
    n_samples: int = 200,
    random_state: int = 42,
):
    """Programmatically add synthetic high-cholesterol heart-disease cases.

    This does **not** change heart.csv on disk; it only augments the
    in-memory training data so that the classifier sees more examples
    of very high cholesterol combined with plausible vitals.
    """

    rng = np.random.RandomState(random_state)

    # Cholesterol: sample well above the 75th percentile up to a high range.
    chol_q75 = float(features["chol"].quantile(0.75))
    chol_max = max(float(features["chol"].max()), 400.0)
    chol_high_min = max(chol_q75, 260.0)
    chol_high_max = chol_max + 100.0
    chol_syn = rng.uniform(chol_high_min, chol_high_max, size=n_samples)

    # Resting BP: slightly elevated around the existing distribution.
    trest_mean = float(features["trestbps"].mean())
    trest_std = float(features["trestbps"].std() or 1.0)
    trest_syn = rng.normal(trest_mean + 10.0, trest_std, size=n_samples)
    trest_syn = np.clip(trest_syn, 90.0, 220.0)

    # Max heart rate: somewhat lower than typical healthy maximum.
    thalach_low = float(features["thalach"].quantile(0.10))
    thalach_med = float(features["thalach"].quantile(0.50))
    thalach_syn = rng.uniform(thalach_low, thalach_med, size=n_samples)

    synthetic = pd.DataFrame(
        {
            "trestbps": trest_syn,
            "chol": chol_syn,
            "thalach": thalach_syn,
        }
    )

    features_aug = pd.concat([features, synthetic], ignore_index=True)
    outcome_aug = pd.concat(
        [outcome, pd.Series(1, index=range(len(outcome), len(outcome) + n_samples))],
        ignore_index=True,
    )

    return features_aug, outcome_aug


def train_model(features: pd.DataFrame, outcome: pd.Series):
    # Log transform skewed features
    skewed = ["chol", "thalach"]
    features = features.copy()
    features[skewed] = features[skewed].apply(lambda x: np.log(x + 1))

    # Scale to [0, 1]
    scaler = MinMaxScaler()
    numerical = ["trestbps", "chol", "thalach"]
    features[numerical] = scaler.fit_transform(features[numerical])

    X_train, X_test, y_train, y_test = train_test_split(
        features, outcome, test_size=0.2, random_state=42
    )

    # Slightly deeper, more trees, and class-balanced to better
    # capture high-risk patterns (especially at high cholesterol).
    model = RandomForestClassifier(
        max_depth=6,
        n_estimators=200,
        random_state=42,
        class_weight="balanced",
    )
    model.fit(X_train, y_train)

    train_acc = float(model.score(X_train, y_train))
    test_acc = float(model.score(X_test, y_test))

    return model, scaler, train_acc, test_acc


def aggregate_watch_features(bp_csv_path: str, hr_csv_path: str, window: int = 20):
    """Aggregate recent blood pressure and heart rate into model features.

    - trestbps: mean Systolic from last `window` rows of blood_pressure.csv
    - thalach:  max BPM from last `window` rows of heart_rate.csv
    """

    if not os.path.exists(bp_csv_path):
        raise FileNotFoundError(f"Blood pressure CSV not found at '{bp_csv_path}'")
    if not os.path.exists(hr_csv_path):
        raise FileNotFoundError(f"Heart rate CSV not found at '{hr_csv_path}'")

    # blood_pressure.csv: has header `Timestamp,Date,Time,Systolic,Diastolic`
    df_bp = pd.read_csv(bp_csv_path).tail(window)
    if "Systolic" not in df_bp.columns:
        raise ValueError("Expected column 'Systolic' in blood_pressure.csv")

    avg_bp = float(df_bp["Systolic"].mean())

    # heart_rate.csv: written WITHOUT header by logger, but server analytics
    # treat it as if header were: Timestamp,Date,Time,BPM
    # So we load with explicit column names.
    df_hr = pd.read_csv(
        hr_csv_path,
        header=None,
        names=["Timestamp", "Date", "Time", "BPM"],
    ).tail(window)

    if "BPM" not in df_hr.columns:
        raise ValueError("Expected BPM values in heart_rate.csv (4th column)")

    max_hr = float(df_hr["BPM"].max())

    return avg_bp, max_hr


def build_input_row(avg_bp: float, max_hr: float, cholesterol: float) -> pd.DataFrame:
    return pd.DataFrame(
        {
            "trestbps": [avg_bp],
            "chol": [cholesterol],
            "thalach": [max_hr],
        }
    )


def predict_with_explanation(
    model: RandomForestClassifier,
    scaler: MinMaxScaler,
    input_data: pd.DataFrame,
):
    # Transform using same pipeline as training
    transformed = input_data.copy()

    # Log transform same features as training
    transformed[["chol", "thalach"]] = transformed[["chol", "thalach"]].apply(
        lambda x: np.log(x + 1)
    )

    # Ensure column order for scaler
    scaler_cols = list(scaler.feature_names_in_)
    transformed[scaler_cols] = scaler.transform(transformed[scaler_cols])

    # Ensure model input column order
    model_cols = list(model.feature_names_in_)
    transformed = transformed[model_cols]

    # Predict probability of class 1 (disease)
    prob = float(model.predict_proba(transformed)[0][1])

    # Base risk bands from model probability
    if prob < 0.30:
        risk = "Low Risk"
    elif prob <= 0.60:
        risk = "Medium Risk"
    else:
        risk = "High Risk"

    # Domain-inspired override: extremely high cholesterol should not
    # be classified as "Low Risk" even if model probability is modest.
    raw_chol = float(input_data["chol"].iloc[0])
    if raw_chol >= 380:
        risk = "High Risk"
    elif raw_chol >= 320 and risk == "Low Risk":
        risk = "Medium Risk"

    # SHAP explanation
    explainer = shap.TreeExplainer(model)
    shap_values = explainer.shap_values(transformed)

    # For binary classification we care about the positive class (index 1 if present)
    target_index = 1 if getattr(model, "n_classes_", 2) > 1 else 0

    # Normalise shap_values structure across SHAP versions
    if isinstance(shap_values, list):
        # Older SHAP versions return a list [class0, class1, ...]
        shap_values_target = np.array(shap_values[target_index])
    else:
        # Newer versions may return an ndarray; handle common shapes
        shap_arr = np.array(shap_values)
        if shap_arr.ndim == 3:
            # (samples, classes, features) -> pick target class
            shap_values_target = shap_arr[:, target_index, :]
        else:
            # (samples, features) or any other shape we treat directly
            shap_values_target = shap_arr

    # Normalise expected_value: can be scalar, list, or ndarray
    expected = explainer.expected_value
    if isinstance(expected, (list, np.ndarray)):
        expected_arr = np.array(expected).reshape(-1)
        if len(expected_arr) > 1:
            base_value = float(expected_arr[target_index])
        else:
            base_value = float(expected_arr[0])
    else:
        base_value = float(expected)

    if shap_values_target.ndim > 1:
        contrib = shap_values_target[0, :]
    else:
        contrib = shap_values_target

    contrib = contrib.astype(float).tolist()

    feature_names = model_cols
    feature_values = transformed.iloc[0].astype(float).tolist()

    feature_explanations = [
        {
            "name": name,
            "value": val,
            "shapValue": sv,
        }
        for name, val, sv in zip(feature_names, feature_values, contrib)
    ]

    return {
        "probability": prob,
        "riskClass": risk,
        "baseValue": base_value,
        "features": feature_explanations,
    }


def main():
    parser = argparse.ArgumentParser(
        description="Heart disease risk prediction with SHAP explanation",
    )
    parser.add_argument("--bp", required=True, help="Path to blood_pressure.csv")
    parser.add_argument("--hr", required=True, help="Path to heart_rate.csv")
    parser.add_argument(
        "--chol",
        required=True,
        type=float,
        help="User-provided cholesterol value (mg/dl)",
    )
    parser.add_argument(
        "--dataset",
        default=None,
        help=(
            "Optional path to heart.csv. If not provided, the script looks for "
            "'heart.csv' in the same folder as prediction.py."
        ),
    )

    args = parser.parse_args()

    script_dir = os.path.dirname(os.path.abspath(__file__))
    dataset_path = args.dataset or os.path.join(script_dir, "heart.csv")

    try:
        # 1. Load and train model
        features, outcome = load_training_data(dataset_path)
        model, scaler, train_acc, test_acc = train_model(features, outcome)

        # 2. Aggregate recent smartwatch data
        avg_bp, max_hr = aggregate_watch_features(args.bp, args.hr)

        # 3. Build model input
        input_row = build_input_row(avg_bp, max_hr, args.chol)

        # 4. Predict + explain
        explanation = predict_with_explanation(model, scaler, input_row)

        response = {
            "success": True,
            "model": {
                "trainAccuracy": train_acc,
                "testAccuracy": test_acc,
                "featuresUsed": ["trestbps", "chol", "thalach"],
            },
            "inputs": {
                "aggregatedFromWatch": {
                    "avgSystolic": avg_bp,
                    "maxHeartRate": max_hr,
                },
                "user": {
                    "chol": args.chol,
                },
            },
            "prediction": explanation,
        }

        print(json.dumps(response))
    except Exception as exc:
        error_response = {
            "success": False,
            "error": str(exc),
        }
        print(json.dumps(error_response))
        # Non-zero exit so the Node backend can treat it as failure
        raise


if __name__ == "__main__":
    main()
