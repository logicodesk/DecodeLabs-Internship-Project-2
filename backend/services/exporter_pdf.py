import io
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from typing import Dict, Any

class PDFExporter:
    def export(self, product_name: str, marketing_package: Dict[str, Any]) -> bytes:
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter)
        styles = getSampleStyleSheet()
        story = []

        title_style = styles['Title']
        h2_style = styles['Heading2']
        normal_style = styles['Normal']

        story.append(Paragraph(f"Marketing Campaign: {product_name}", title_style))
        story.append(Spacer(1, 12))

        # A/B Headlines
        story.append(Paragraph("A/B Headlines", h2_style))
        for hl in marketing_package.get("ab_headlines", []):
            story.append(Paragraph(f"<b>{hl.get('style', '')}:</b> {hl.get('text', '')}", normal_style))
        story.append(Spacer(1, 12))

        # Platform Content
        story.append(Paragraph("Platform Content", h2_style))
        for pc in marketing_package.get("platform_content", []):
            story.append(Paragraph(f"<b>{pc.get('platform', '')}</b>", styles['Heading3']))
            if pc.get('subject_line'):
                story.append(Paragraph(f"Subject: {pc.get('subject_line')}", normal_style))
            
            # Replace newlines with <br/> for ReportLab
            copy_text = pc.get('copy', '').replace('\n', '<br/>')
            story.append(Paragraph(copy_text, normal_style))
            
            if pc.get('hashtags'):
                story.append(Paragraph(f"Hashtags: {' '.join(pc.get('hashtags'))}", normal_style))
            story.append(Spacer(1, 12))

        # CTAs
        story.append(Paragraph("Call-to-Action Suggestions", h2_style))
        for cta in marketing_package.get("cta_suggestions", []):
            story.append(Paragraph(f"- {cta}", normal_style))
        story.append(Spacer(1, 12))

        # Hashtags
        story.append(Paragraph("Hashtags", h2_style))
        story.append(Paragraph(", ".join(marketing_package.get("hashtag_suggestions", [])), normal_style))

        doc.build(story)
        pdf_bytes = buffer.getvalue()
        buffer.close()
        return pdf_bytes
