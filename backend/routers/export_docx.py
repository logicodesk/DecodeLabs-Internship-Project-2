from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from auth.clerk import verify_clerk_token
from pydantic import BaseModel
from typing import Dict, Any
import io
from services.exporter_docx import DOCXExporter

router = APIRouter()
exporter = DOCXExporter()

class ExportInput(BaseModel):
    product_name: str
    marketing_package: Dict[str, Any]

@router.post("/export-docx")
async def export_docx(
    body: ExportInput,
    user_id: str = Depends(verify_clerk_token),
):
    try:
        docx_bytes = exporter.export(body.product_name, body.marketing_package)
        return StreamingResponse(
            io.BytesIO(docx_bytes),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{body.product_name}_campaign.docx"'}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
