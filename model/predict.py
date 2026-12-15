import joblib
import pandas as pd
import shap
from app.schema.user_input import UserInput


ml_model = {}

def load_models():
    ml_model["model"] = joblib.load("model/credit_risk.pkl")
    ml_model["threshold"] = joblib.load("model/credit_risk_threshold.pkl")


def clear_models():
    ml_model.clear()


# SHAP: find which inputs pushed the risk up or down
def get_factors(input_df: pd.DataFrame) -> list:
    # start every column with 0
    totals = {}
    for column in input_df.columns:
        totals[column] = 0.0

    # the calibrated model has 5 smaller models inside it
    for fold in ml_model["model"].calibrated_classifiers_:
        preprocessor = fold.estimator.named_steps["preprocesor"]
        xgb = fold.estimator.named_steps["classifier"]

        explainer = shap.TreeExplainer(xgb)
        shap_values = explainer.shap_values(preprocessor.transform(input_df))[0]
        names = preprocessor.get_feature_names_out()

        # a name looks like "cat__loan_grade_B", so match it to "loan_grade"
        for name, value in zip(names, shap_values):
            for column in input_df.columns:
                if column in name:
                    totals[column] += float(value) / 5

    # biggest effect first, keep the top 5
    ordered = sorted(totals, key=lambda column: abs(totals[column]), reverse=True)

    factors = []
    for column in ordered[:5]:
        factors.append({"feature": column, "impact": round(totals[column], 4)})
    return factors


def predict_credit_risk(data: UserInput) -> dict:
    input_df = pd.DataFrame([data.model_dump()])
    input_df["loan_percent_income"] = (input_df["loan_amnt"] / input_df["person_income"]).round(2)

    probability = float(ml_model["model"].predict_proba(input_df)[:, 1][0])
    threshold = float(ml_model["threshold"])
    prediction = int(probability >= threshold)

    return {
        "default_probability": round(probability, 4),
        "default_prediction": prediction,
        "threshold": round(threshold, 4),
        "result": (
            "High default risk" if prediction == 1 else "Low default risk"
        ),
        "factors": get_factors(input_df),
    }