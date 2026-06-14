from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from auth.clerk import verify_clerk_token
from models.schemas import MarketingScore
from services.scorer import Scorer

router = APIRouter()
scorer = Scorer()

class ScoreInput(BaseModel):
    content: str

@router.post("/score", response_model=MarketingScore)
async def score_campaign(
    body: ScoreInput,
    user_id: str = Depends(verify_clerk_token),
):
    """Score generated marketing content."""
    try:
        result = await scorer.score(body.content)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
