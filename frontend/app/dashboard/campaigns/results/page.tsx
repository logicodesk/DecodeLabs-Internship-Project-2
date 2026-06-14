"use client";

import { Button } from "@/components/ui/button";
import { Download, Save, CheckCircle } from "lucide-react";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";

interface PlatformContent {
  platform: string;
  copy: string;
  headline: string;
  cta: string;
  hashtags: string[];
}

interface CampaignData {
  productName?: string;
  platforms?: PlatformContent[];
  score?: number;
}

export default function CampaignResults() {
  const searchParams = useSearchParams();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [campaign, setCampaign] = useState<CampaignData>({
    productName: "SmartCopy AI",
    score: 95,
    platforms: [],
  });

  useEffect(() => {
    const stored = sessionStorage.getItem("lastCampaign");
    if (stored) {
      try {
        setCampaign(JSON.parse(stored));
      } catch {}
    }
  }, []);

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      // Safely import modules depending on how they are bundled
      const html2canvasModule = await import("html2canvas");
      const html2canvas = html2canvasModule.default ? html2canvasModule.default : html2canvasModule;

      const jsPDFModule = await import("jspdf");
      const jsPDF = jsPDFModule.default ? jsPDFModule.default : jsPDFModule.jsPDF;

      // We capture the exact UI rendering so emojis and layout are preserved
      const element = document.getElementById("pdf-export-content");
      if (!element) throw new Error("Content not found on page.");

      const canvas = await html2canvas(element, {
        scale: 2, // High resolution
        useCORS: true,
        logging: false,
        backgroundColor: document.documentElement.classList.contains("dark") ? "#0f172a" : "#ffffff",
      });

      const imgData = canvas.toDataURL("image/png");
      
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      
      let heightLeft = pdfHeight;
      let position = 0;
      const pageHeight = pdf.internal.pageSize.getHeight();

      // Add padding to the top for a cleaner look
      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pageHeight;

      // Handle multi-page splits if the content is very long
      while (heightLeft >= 0) {
        position = heightLeft - pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pageHeight;
      }

      const safeName = (campaign.productName || "campaign").replace(/[^a-z0-9]/gi, '-').toLowerCase();
      pdf.save(`${safeName}-marketing-package-${Date.now()}.pdf`);
    } catch (err: any) {
      console.error("PDF export failed:", err);
      alert(`PDF export failed: ${err.message || String(err)}`);
    } finally {
      setExporting(false);
    }
  };

  const handleSaveCampaign = async () => {
    setSaving(true);
    try {
      const existing = JSON.parse(localStorage.getItem("savedCampaigns") || "[]");
      const newEntry = {
        id: Date.now(),
        productName: campaign.productName,
        score: campaign.score,
        platforms: campaign.platforms?.map((p) => p.platform),
        savedAt: new Date().toISOString(),
        data: campaign,
      };
      existing.unshift(newEntry);
      localStorage.setItem("savedCampaigns", JSON.stringify(existing));
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      alert("Failed to save campaign.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Campaign Results</h1>
          <p className="text-slate-500 mt-1">
            {campaign.productName ? `Marketing package for "${campaign.productName}"` : "Your marketing package is ready."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="rounded-full border-indigo-200 hover:bg-indigo-50 dark:border-indigo-900/30 dark:hover:bg-indigo-900/20"
            onClick={handleExportPDF}
            disabled={exporting}
          >
            <Download className="w-4 h-4 mr-2" />
            {exporting ? "Exporting PDF..." : "Export PDF"}
          </Button>
          <Button
            className={`rounded-full text-white transition-all ${saved ? "bg-green-600 hover:bg-green-700" : "bg-indigo-600 hover:bg-indigo-700"}`}
            onClick={handleSaveCampaign}
            disabled={saving || saved}
          >
            {saved ? (
              <><CheckCircle className="w-4 h-4 mr-2" /> Saved!</>
            ) : (
              <><Save className="w-4 h-4 mr-2" /> {saving ? "Saving..." : "Save Campaign"}</>
            )}
          </Button>
        </div>
      </div>

      <div id="pdf-export-content" className="space-y-8 p-4 -m-4">
        {/* Marketing Score */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Overall Marketing Score</h2>
            <p className="text-sm text-slate-500">Based on clarity, persuasiveness, and engagement.</p>
          </div>
          <div className="text-4xl font-bold text-indigo-600 dark:text-indigo-400">
            {campaign.score ?? 95}<span className="text-xl text-slate-400">/100</span>
          </div>
        </div>

        {/* Generated Content */}
        <div className="space-y-6">
          <h2 className="text-2xl font-bold">Platform Content</h2>
          {(campaign.platforms ?? []).map((p, i) => (
            <div
              key={i}
              className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
            >
              <div className="flex justify-between items-center border-b pb-4 dark:border-slate-800">
                <h3 className="font-bold text-lg text-indigo-600 dark:text-indigo-400">{p.platform}</h3>
                <span className="text-sm font-medium text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700">
                  {p.cta}
                </span>
              </div>
              {p.headline && (
                <p className="font-semibold text-lg text-slate-900 dark:text-slate-100">{p.headline}</p>
              )}
              <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-300 leading-relaxed">{p.copy}</p>
              
              {p.hashtags && p.hashtags.length > 0 && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-sm text-indigo-600 dark:text-indigo-400 font-medium">
                    {p.hashtags.join(" ")}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
