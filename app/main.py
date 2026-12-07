from fastapi import FastAPI, HTTPException
from contextlib import asynccontextmanager
from app.schema.user_input import UserInput
from app.schema.prediction_response import CreditRiskOutput
from model.predict import load_models, clear_models, predict_credit_risk
from fastapi.staticfiles import StaticFiles
import logging

logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    load_models()
    yield
    clear_models()
app = FastAPI(lifespan= lifespan)


@app.get("/health")
def health_check():
    return{
        "status" : "Ok"
    }

@app.post("/predict", response_model=CreditRiskOutput)
def predict(data : UserInput):
    try:
        prediction_result = predict_credit_risk(data)
        return prediction_result
    except Exception:
        logger.exception("Prediction failed")
        raise HTTPException(status_code=500, detail="Prediction failed")

app.mount("/", StaticFiles(directory = "app/static", html = True), name = "static")