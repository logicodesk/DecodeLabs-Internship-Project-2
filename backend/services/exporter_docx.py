import io
from docx import Document
from typing import Dict, Any

class DOCXExporter:
    def export(self, product_name: str, marketing_package: Dict[str, Any]) -> bytes:
        doc = Document()
        doc.add_heading(f"Marketing Campaign: {product_name}", 0)

        # A/B Headlines
        doc.add_heading("A/B Headlines", level=1)
        for hl in marketing_package.get("ab_headlines", []):
            p = doc.add_paragraph()
            p.add_run(f"{hl.get('style', '')}: ").bold = True
            p.add_run(hl.get('text', ''))

        # Platform Content
        doc.add_heading("Platform Content", level=1)
        for pc in marketing_package.get("platform_content", []):
            doc.add_heading(pc.get('platform', ''), level=2)
            if pc.get('subject_line'):
                p = doc.add_paragraph()
                p.add_run("Subject: ").bold = True
                p.add_run(pc.get('subject_line'))
            
            doc.add_paragraph(pc.get('copy', ''))
            
            if pc.get('hashtags'):
                p = doc.add_paragraph()
                p.add_run("Hashtags: ").bold = True
                p.add_run(" ".join(pc.get('hashtags')))

        # CTAs
        doc.add_heading("Call-to-Action Suggestions", level=1)
        for cta in marketing_package.get("cta_suggestions", []):
            doc.add_paragraph(f"• {cta}")

        # Hashtags
        doc.add_heading("Hashtags", level=1)
        doc.add_paragraph(", ".join(marketing_package.get("hashtag_suggestions", [])))

        buffer = io.BytesIO()
        doc.save(buffer)
        docx_bytes = buffer.getvalue()
        buffer.close()
        return docx_bytes
