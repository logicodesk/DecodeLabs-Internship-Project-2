import os
import json
from openai import AsyncOpenAI
from models.schemas import CampaignInput, MARKETING_PACKAGE_SCHEMA, MarketingPackage

client = AsyncOpenAI(
    api_key=os.environ.get("OPENROUTER_API_KEY", "dummy"),
    base_url="https://openrouter.ai/api/v1"
)

class PromptCompiler:
    """Compiles campaign inputs into a complete OpenAI prompt."""

    def compile(self, campaign_input: CampaignInput) -> str:
        """Build a prompt from CampaignInput."""
        prompt = f"Product Name: {campaign_input.product_name}\n"
        prompt += f"Product Description: {campaign_input.product_description}\n"
        prompt += f"Platforms: {', '.join([p.value for p in campaign_input.platforms])}\n"
        
        if campaign_input.target_audience: prompt += f"Target Audience: {campaign_input.target_audience}\n"
        if campaign_input.tone: prompt += f"Tone: {campaign_input.tone}\n"
        prompt += f"Content Length: {campaign_input.content_length.value}\n"
        
        if campaign_input.marketing_framework: prompt += f"Marketing Framework: {campaign_input.marketing_framework}\n"
        if campaign_input.primary_goal: prompt += f"Primary Goal: {campaign_input.primary_goal}\n"
        if campaign_input.brand_voice_notes: prompt += f"Brand Voice Notes: {campaign_input.brand_voice_notes}\n"
        if campaign_input.offer_details: prompt += f"Offer Details: {campaign_input.offer_details}\n"
        if campaign_input.benefits: prompt += f"Benefits: {campaign_input.benefits}\n"
        if campaign_input.pain_points: prompt += f"Pain Points: {campaign_input.pain_points}\n"
        if campaign_input.usp: prompt += f"USP: {campaign_input.usp}\n"
        if campaign_input.competitor_style: prompt += f"Competitor Style Inspiration: {campaign_input.competitor_style}\n"
        if campaign_input.words_to_avoid: prompt += f"Words to Avoid: {', '.join(campaign_input.words_to_avoid)}\n"
        if campaign_input.custom_instructions: prompt += f"Custom Instructions: {campaign_input.custom_instructions}\n"
        
        prompt += "\nGenerate the complete marketing package. Return ONLY valid JSON following the required schema exactly."
        return prompt

class AIEngine:
    """Calls OpenAI and parses the structured MarketingPackage response."""
    
    def __init__(self):
        self.compiler = PromptCompiler()

    async def generate(self, campaign_input: CampaignInput) -> MarketingPackage:
        """Call OpenAI and return a MarketingPackage."""
        system_prompt = "You are a Senior Full-Stack Software Architect, SaaS Product Designer, and Marketing Automation Expert. Generate high-converting marketing copy in JSON format."
        user_prompt = self.compiler.compile(campaign_input)
        
        response = await client.chat.completions.create(
            model="openai/gpt-4o-mini",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=campaign_input.temperature,
            top_p=campaign_input.top_p,
            response_format={
                "type": "json_schema",
                "json_schema": MARKETING_PACKAGE_SCHEMA
            }
        )
        content = response.choices[0].message.content
        if not content:
            raise ValueError("No content returned from OpenAI")
            
        data = json.loads(content)
        return MarketingPackage(**data)
