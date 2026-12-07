# Credit Risk Prediction

A web app that estimates how likely a borrower is to default on a loan. It uses a calibrated XGBoost model, served through FastAPI, with a front end built in HTML, CSS and JavaScript.

## Features

- Predicts default probability and labels the applicant as high or low risk
- Checks every input with Pydantic, including logic checks (for example, employment length must make sense for the person's age)
- Checks the API response against a fixed schema
- Uses calibrated probabilities and a tuned decision threshold
- Shows the top reasons behind each prediction using SHAP

## Tech stack

Python, pandas, scikit-learn, XGBoost, SHAP, FastAPI, Pydantic, HTML, CSS, JavaScript

## Data

32,581 loan records with 11 input features. The target is `loan_status` (1 = default). About 22% of borrowers defaulted, so the classes are imbalanced.

Cleaning removed duplicate rows and impossible ages and employment lengths. This left 32,409 rows. Missing values are filled inside the model pipeline, and `loan_percent_income` is recalculated from loan amount and income.

## How the model was built

1. Exploratory data analysis
2. 80/20 stratified train-test split
3. Preprocessing inside scikit-learn pipelines (imputing, scaling, one-hot encoding)
4. Logistic Regression as the baseline
5. XGBoost with class weighting, tuned with randomized search (150 candidates, 5-fold cross-validation)
6. Sigmoid probability calibration
7. Decision threshold chosen by best F1 score on out-of-fold training predictions

## Results

5-fold cross-validation on the training data (XGBoost before tuning):

| Model | ROC-AUC | F1 |
|---|---|---|
| Logistic Regression | 0.87 | 0.64 |
| XGBoost | 0.95 | 0.81 |

Test set (6,482 rows):

| Model | ROC-AUC | Precision | Recall | F1 |
|---|---|---|---|---|
| Logistic Regression | 0.87 | 0.54 | 0.78 | 0.64 |
| Tuned XGBoost | 0.95 | 0.83 | 0.82 | 0.82 |
| Calibrated XGBoost (threshold 0.63) | 0.95 | 0.96 | 0.76 | 0.85 |

The final model raises few false alarms (44) but misses about 1 in 4 defaulters (345). Calibration lowered the Brier score from 0.063 to 0.055 on training data.

## What drives the predictions

According to SHAP, the strongest factors are income, loan amount as a share of income, interest rate and home ownership. Lower income, a larger loan compared to income and a higher interest rate push the risk up.

## Limitations

Loan grade and interest rate are usually set by a lender after judging risk, so the model partly relies on that judgement. Without these two columns, test ROC-AUC drops from 0.95 to 0.91 (tuned XGBoost).

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Check that the API is running |
| POST | `/predict` | Get a default risk prediction |
| GET | `/` | Web interface |

Example request:

```json
{
  "person_age": 30,
  "person_income": 60000,
  "person_home_ownership": "RENT",
  "person_emp_length": 5,
  "loan_intent": "EDUCATION",
  "loan_grade": "B",
  "loan_amnt": 10000,
  "loan_int_rate": 11.5,
  "loan_percent_income": 0.17,
  "cb_person_default_on_file": "N",
  "cb_person_cred_hist_length": 6
}
```

The response has these fields: `default_probability`, `default_prediction` (0 or 1), `threshold`, `result` ("High default risk" or "Low default risk") and `factors` (the top five SHAP reasons).

## Run it locally

```bash
git clone https://github.com/shahabahmad7/credit-risk-prediction.git
cd credit-risk-prediction
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000 for the app, or http://127.0.0.1:8000/docs for the API docs.

## Tests

```bash
python -m pytest
```

## Next steps

- Add Docker support
- Deploy the app

## Disclaimer

This is a learning project. It should not be used to make real lending decisions.

## Author

Shahab
