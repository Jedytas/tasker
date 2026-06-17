import os
import logging
import threading
from fastapi import FastAPI, HTTPException
from .schemas import PredictRequest, PredictResponse, TrainRequest, TrainResponse
from .model import predict_single, train_personal_memory, train_global_model, build_dataframe, GLOBAL_MODEL_PATH, reset_personal_memory
from .training import train_user_from_api
from .seed_data import get_seed_tasks

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Task Time Estimation ML Service",
    description="CatBoost microservice: global base model + per-user personalization",
    version="2.0.0",
)


def _train_seed_in_background():
    if os.path.exists(GLOBAL_MODEL_PATH):
        logger.info("Global model exists, skipping seed training.")
        return
    logger.info("No global model found. Training on seed dataset (background)...")
    try:
        seed_tasks = get_seed_tasks()
        df = build_dataframe(seed_tasks)
        result = train_global_model(df)
        logger.info(f"Seed model trained: {result}")
    except Exception as e:
        logger.warning(f"Failed to train seed model: {e}")


@app.on_event("startup")
async def startup_seed_model():
    t = threading.Thread(target=_train_seed_in_background, daemon=True)
    t.start()


@app.get("/health")
async def health():
    return {"status": "ok", "service": "ml-task-estimator"}


@app.post("/predict", response_model=PredictResponse)
async def predict(req: PredictRequest):
    try:
        features = {
            "category": req.category,
            "priority": req.priority,
            "title": req.title,
            "description": req.description,
            "title_length": req.title_length,
            "description_length": req.description_length,
            "has_deadline": req.has_deadline,
            "days_until_deadline": req.days_until_deadline,
            "day_of_week": req.day_of_week,
            "hour_of_day": req.hour_of_day,
        }
        result = predict_single(features, user_id=req.user_id)
        return PredictResponse(**result)
    except Exception as e:
        logger.error(f"Prediction error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/train", response_model=TrainResponse)
async def train(req: TrainRequest):
    try:
        result = await train_user_from_api(req.api_base_url, req.auth_token, req.user_id)
        return TrainResponse(**result)
    except Exception as e:
        logger.error(f"Training error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/train-global", response_model=TrainResponse)
async def train_global(tasks: list[dict]):
    try:
        if not tasks:
            return TrainResponse(status="no_data", samples_used=0, mae=None, mape=None)
        df = build_dataframe(tasks)
        result = train_global_model(df)
        return TrainResponse(**result)
    except Exception as e:
        logger.error(f"Global training error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/train-personal/{user_id}", response_model=TrainResponse)
async def train_personal(user_id: str, tasks: list[dict]):
    try:
        if not tasks:
            return TrainResponse(status="no_data", samples_used=0, mae=None, mape=None)
        result = train_personal_memory(user_id, tasks)
        return TrainResponse(**result)
    except Exception as e:
        logger.error(f"Personal training error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/personalization/{user_id}")
async def delete_personalization(user_id: str):
    try:
        deleted = reset_personal_memory(user_id)
        return {"status": "deleted" if deleted else "not_found", "user_id": user_id}
    except Exception as e:
        logger.error(f"Personalization reset error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("ML_PORT", "8000"))
    uvicorn.run("ml_service.main:app", host="0.0.0.0", port=port, reload=True)
