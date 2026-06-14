from fastapi import APIRouter, Depends
from auth.clerk import verify_clerk_token
from models.schemas import AnalyticsResponse
from db.client import prisma
import json
from collections import defaultdict

router = APIRouter()

@router.get("/analytics", response_model=AnalyticsResponse)
async def get_analytics(user_id: str = Depends(verify_clerk_token)):
    user = await prisma.users.find_unique(where={'clerkId': user_id})
    if not user:
        return AnalyticsResponse(
            total_campaigns=0,
            campaigns_per_platform={},
            average_marketing_score=0.0,
            most_used_tone=None,
            most_used_framework=None,
            score_over_12_weeks=[]
        )
        
    campaigns = await prisma.campaigns.find_many(where={'userId': user.id})
    
    total_campaigns = len(campaigns)
    platforms = defaultdict(int)
    total_score = 0
    scored_count = 0
    
    for c in campaigns:
        platforms[c.platform] += 1
        if c.marketingScore:
            try:
                score_data = json.loads(c.marketingScore) if isinstance(c.marketingScore, str) else c.marketingScore
                if isinstance(score_data, dict) and "overall" in score_data:
                    total_score += score_data["overall"]
                    scored_count += 1
            except:
                pass
                
    avg_score = total_score / scored_count if scored_count > 0 else 0.0
    
    return AnalyticsResponse(
        total_campaigns=total_campaigns,
        campaigns_per_platform=dict(platforms),
        average_marketing_score=round(avg_score, 1),
        most_used_tone="Professional", # Mocked for now
        most_used_framework="AIDA", # Mocked for now
        score_over_12_weeks=[]
    )
