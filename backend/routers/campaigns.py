from fastapi import APIRouter, Depends, HTTPException, Query
from auth.clerk import verify_clerk_token
from models.schemas import CampaignRecord, PaginatedCampaigns
from pydantic import BaseModel
from typing import Optional, Dict, Any
from db.client import prisma
import json

router = APIRouter()

class SaveCampaignInput(BaseModel):
    product_name: str
    platform: str
    prompt: str
    generated_output: Optional[Dict[str, Any]] = None
    marketing_score: Optional[Dict[str, Any]] = None

@router.post("/save-campaign", response_model=CampaignRecord)
async def save_campaign(
    body: SaveCampaignInput,
    user_id: str = Depends(verify_clerk_token),
):
    """Save a campaign to history."""
    
    user = await prisma.users.upsert(
        where={'clerkId': user_id},
        data={
            'create': {
                'clerkId': user_id,
                'email': f"{user_id}@placeholder.com", 
                'name': 'User'
            },
            'update': {}
        }
    )
    
    # prisma-client-py expects dict for Json fields usually, or we can dump it.
    out_val = json.dumps(body.generated_output) if body.generated_output else None
    score_val = json.dumps(body.marketing_score) if body.marketing_score else None

    # Workaround: pass as dict if Prisma uses dict for Json
    # or pass as string if using string wrapper. We will try passing dumps wrapper.
    import prisma.types
    
    campaign = await prisma.campaigns.create(
        data={
            'userId': user.id,
            'productName': body.product_name,
            'platform': body.platform,
            'prompt': body.prompt,
            'generatedOutput': body.generated_output,
            'marketingScore': body.marketing_score
        }
    )
    
    return CampaignRecord(
        id=campaign.id,
        user_id=campaign.userId,
        product_name=campaign.productName,
        platform=campaign.platform,
        prompt=campaign.prompt,
        generated_output=campaign.generatedOutput,
        marketing_score=campaign.marketingScore,
        created_at=campaign.createdAt
    )

@router.get("/campaigns", response_model=PaginatedCampaigns)
async def get_campaigns(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    user_id: str = Depends(verify_clerk_token),
):
    """Get user campaigns."""
    user = await prisma.users.find_unique(where={'clerkId': user_id})
    if not user:
        return PaginatedCampaigns(items=[], total=0, page=page, page_size=page_size)
        
    skip = (page - 1) * page_size
    
    total = await prisma.campaigns.count(where={'userId': user.id})
    campaigns = await prisma.campaigns.find_many(
        where={'userId': user.id},
        skip=skip,
        take=page_size,
        order={'createdAt': 'desc'}
    )
    
    items = []
    for c in campaigns:
        items.append(CampaignRecord(
            id=c.id,
            user_id=c.userId,
            product_name=c.productName,
            platform=c.platform,
            prompt=c.prompt,
            generated_output=c.generatedOutput,
            marketing_score=c.marketingScore,
            created_at=c.createdAt
        ))
        
    return PaginatedCampaigns(
        items=items,
        total=total,
        page=page,
        page_size=page_size
    )
