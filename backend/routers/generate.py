from fastapi import APIRouter, Depends, HTTPException
from auth.clerk import verify_clerk_token
from models.schemas import CampaignInput, MarketingPackage
from services.ai_engine import AIEngine

router = APIRouter()
ai_engine = AIEngine()

@router.post("/generate", response_model=MarketingPackage)
async def generate_campaign(
    body: CampaignInput,
    user_id: str = Depends(verify_clerk_token),
):
    """Generate marketing copy for a campaign."""
    try:
        package = await ai_engine.generate(body)
        return package
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
