from fastapi import APIRouter, Depends
from auth.clerk import verify_clerk_token
from models.schemas import BrandProfileCreate
from pydantic import BaseModel
from typing import List, Optional
from db.client import prisma

router = APIRouter()

class BrandProfileResponse(BaseModel):
    id: str
    brand_name: str
    brand_voice: str
    industry: Optional[str]
    target_audience: Optional[str]
    preferred_tone: Optional[str]

@router.post("/brand-profile", response_model=BrandProfileResponse)
async def create_brand_profile(
    body: BrandProfileCreate,
    user_id: str = Depends(verify_clerk_token),
):
    user = await prisma.users.upsert(
        where={'clerkId': user_id},
        data={
            'create': {'clerkId': user_id, 'email': f"{user_id}@placeholder.com", 'name': 'User'},
            'update': {}
        }
    )
    
    profile = await prisma.brandprofiles.create(
        data={
            'userId': user.id,
            'brandName': body.brand_name,
            'brandVoice': body.brand_voice,
            'industry': body.industry,
            'targetAudience': body.target_audience,
            'preferredTone': body.preferred_tone
        }
    )
    
    return BrandProfileResponse(
        id=profile.id,
        brand_name=profile.brandName,
        brand_voice=profile.brandVoice,
        industry=profile.industry,
        target_audience=profile.targetAudience,
        preferred_tone=profile.preferredTone
    )

@router.get("/brand-profiles", response_model=List[BrandProfileResponse])
async def get_brand_profiles(user_id: str = Depends(verify_clerk_token)):
    user = await prisma.users.find_unique(where={'clerkId': user_id})
    if not user:
        return []
        
    profiles = await prisma.brandprofiles.find_many(where={'userId': user.id})
    return [
        BrandProfileResponse(
            id=p.id,
            brand_name=p.brandName,
            brand_voice=p.brandVoice,
            industry=p.industry,
            target_audience=p.targetAudience,
            preferred_tone=p.preferredTone
        )
        for p in profiles
    ]
