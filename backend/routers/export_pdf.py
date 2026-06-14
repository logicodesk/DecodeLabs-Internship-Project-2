from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from auth.clerk import verify_clerk_token
from pydantic import BaseModel
from typing import Dict, Any
import io
from services.exporter_pdf import PDFExporter

router = APIRouter()
exporter = PDFExporter()

class ExportInput(BaseModel):
    product_name: str
    marketing_package: Dict[str, Any]

@router.post("/export-pdf")
async def export_pdf(
    body: ExportInput,
    user_id: str = Depends(verify_clerk_token),
):
    try:
        pdf_bytes = exporter.export(body.product_name, body.marketing_package)
        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{body.product_name}_campaign.pdf"'}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
