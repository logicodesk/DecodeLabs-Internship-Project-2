import os
import json
from openai import AsyncOpenAI
from models.schemas import MarketingScore, DimensionScore

client = AsyncOpenAI(
    api_key=os.environ.get("OPENROUTER_API_KEY", "dummy"),
    base_url="https://openrouter.ai/api/v1"
)

SCORER_SCHEMA = {
    "name": "marketing_score",
    "strict": True,
    "schema": {
        "type": "object",
        "properties": {
            "clarity": {
                "type": "object",
                "properties": {
                    "score": {"type": "integer"},
                    "explanation": {"type": "string"}
                },
                "required": ["score", "explanation"],
                "additionalProperties": False
            },
            "persuasiveness": {
                "type": "object",
                "properties": {
                    "score": {"type": "integer"},
                    "explanation": {"type": "string"}
                },
                "required": ["score", "explanation"],
                "additionalProperties": False
            },
            "emotional_appeal": {
                "type": "object",
                "properties": {
                    "score": {"type": "integer"},
                    "explanation": {"type": "string"}
                },
                "required": ["score", "explanation"],
                "additionalProperties": False
            },
            "engagement": {
                "type": "object",
                "properties": {
                    "score": {"type": "integer"},
                    "explanation": {"type": "string"}
                },
                "required": ["score", "explanation"],
                "additionalProperties": False
            }
        },
        "required": ["clarity", "persuasiveness", "emotional_appeal", "engagement"],
        "additionalProperties": False
    }
}

class Scorer:
    """Scores generated marketing content across four dimensions."""

    async def score(self, content: str) -> MarketingScore:
        """Call OpenAI and return a MarketingScore."""
        system_prompt = "You are an expert Marketing Analyst. Evaluate the given marketing copy across four dimensions (Clarity, Persuasiveness, Emotional Appeal, Engagement) and assign a score out of 100 for each, along with a brief explanation. Return JSON."
        user_prompt = f"Evaluate the following marketing package:\n\n{content}"
        
        response = await client.chat.completions.create(
            model="openai/gpt-4o-mini",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=0.0,
            response_format={
                "type": "json_schema",
                "json_schema": SCORER_SCHEMA
            }
        )
        res_content = response.choices[0].message.content
        if not res_content:
            raise ValueError("No content returned from OpenAI")
            
        data = json.loads(res_content)
        
        clarity_score = data["clarity"]["score"]
        persuasiveness_score = data["persuasiveness"]["score"]
        emotional_score = data["emotional_appeal"]["score"]
        engagement_score = data["engagement"]["score"]
        
        overall = round((clarity_score + persuasiveness_score + emotional_score + engagement_score) / 4)
        data["overall"] = overall
        
        return MarketingScore(**data)
