"use client";

import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Sparkles, AlertCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";

export default function NewCampaign() {
  const router = useRouter();
  const { getToken } = useAuth();
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [productName, setProductName] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [tone, setTone] = useState("Professional");
  
  // Need to handle multiple platforms properly
  const [platforms, setPlatforms] = useState<string[]>(["LinkedIn"]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // 1. Get Clerk auth token to authenticate with our Python backend
      const token = await getToken();
      if (!token) throw new Error("Authentication error. Please log in again.");

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      
      // 2. Call the actual Python backend to generate AI content via OpenRouter
      const res = await fetch(`${apiUrl}/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          product_name: productName,
          product_description: productDescription,
          target_audience: targetAudience || null,
          tone: tone,
          platforms: platforms,
          content_length: "Medium"
        })
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Generation failed: ${errText}`);
      }

      // 3. Parse the MarketingPackage returned by the AI Engine
      const generatedData = await res.json();
      
      // 4. Also optionally get a marketing score from the backend
      let score = 95; // default fallback
      try {
        const scoreRes = await fetch(`${apiUrl}/score`, {
          method: "POST",
          headers: {
             "Content-Type": "application/json",
             "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({
             content: JSON.stringify(generatedData)
          })
        });
        if (scoreRes.ok) {
           const scoreData = await scoreRes.json();
           score = scoreData.overall;
        }
      } catch (e) {
        console.warn("Failed to generate marketing score, using default.", e);
      }
      
      // 5. Format it so the Results page can render it
      const formattedCampaign = {
        productName: productName,
        score: score,
        platforms: generatedData.platform_content.map((p: any) => ({
          platform: p.platform,
          headline: generatedData.ab_headlines?.[0]?.text || "", // Use the first generated headline
          copy: p.copy,
          cta: generatedData.cta_suggestions?.[0] || "Learn More",
          hashtags: p.hashtags || generatedData.hashtag_suggestions?.slice(0, 5) || [],
        }))
      };

      // 6. Save to sessionStorage and navigate
      sessionStorage.setItem("lastCampaign", JSON.stringify(formattedCampaign));
      router.push("/dashboard/campaigns/results");
      
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An unknown error occurred");
      setLoading(false);
    }
  };

  const handlePlatformChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const values = Array.from(e.target.selectedOptions, option => option.value);
    setPlatforms(values);
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">New Campaign</h1>
        <p className="text-slate-500 mt-1">Fill out the details below to generate your marketing package using AI.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8 bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        
        {error && (
          <div className="p-4 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg flex items-start gap-3 text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        <div className="space-y-4">
          <h2 className="text-xl font-semibold border-b pb-2">Product Information</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Product Name *</label>
              <input 
                required 
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none" 
                placeholder="e.g. SmartCopy AI" 
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Target Audience</label>
              <input 
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none" 
                placeholder="e.g. Marketing Managers" 
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium">Product Description *</label>
              <textarea 
                required 
                rows={4} 
                value={productDescription}
                onChange={(e) => setProductDescription(e.target.value)}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none" 
                placeholder="Describe what your product does..." 
              />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold border-b pb-2">Campaign Settings</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Platforms</label>
              <select 
                multiple 
                value={platforms}
                onChange={handlePlatformChange}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent h-24 focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                <option value="LinkedIn">LinkedIn</option>
                <option value="Twitter/X">Twitter/X</option>
                <option value="Instagram">Instagram</option>
                <option value="Facebook">Facebook</option>
                <option value="Email">Email</option>
              </select>
              <p className="text-xs text-slate-500">Hold Ctrl/Cmd to select multiple</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Tone</label>
              <select 
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                <option>Professional</option>
                <option>Casual</option>
                <option>Humorous</option>
                <option>Urgent</option>
              </select>
            </div>
          </div>
        </div>

        <Button disabled={loading} type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-full py-6 text-lg shadow-lg shadow-indigo-200 dark:shadow-none transition-all duration-200">
          {loading ? (
            <span className="flex items-center">
              <span className="animate-spin mr-2 h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span>
              Generating AI Campaign...
            </span>
          ) : (
            <span className="flex items-center">
              <Sparkles className="mr-2 h-5 w-5" /> Generate Campaign
            </span>
          )}
        </Button>
      </form>
    </div>
  );
}
