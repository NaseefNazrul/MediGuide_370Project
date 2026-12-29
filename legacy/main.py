from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from ml import SymptomClassifier

classifier = SymptomClassifier()


@asynccontextmanager
async def lifespan(app: FastAPI):
    classifier.load()
    yield


app = FastAPI(title="MediGuide API", lifespan=lifespan)


class SymptomRequest(BaseModel):
    patient_id: int | None = None
    symptoms: str = Field(..., min_length=3, max_length=1000)
    top_k: int = Field(default=3, ge=1, le=5)


@app.post("/api/diagnose")
def diagnose_symptoms(payload: SymptomRequest):
    try:
        result = classifier.predict(payload.symptoms, top_k=payload.top_k)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    # Next step: query your DB using result["recommended_specialization"]
    # and result["predicted_disease"]
    return result