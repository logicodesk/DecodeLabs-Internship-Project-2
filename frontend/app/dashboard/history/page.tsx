"use client";

import { Button } from "@/components/ui/button";
import { Search, Filter, Trash2, Eye } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface SavedCampaign {
  id: number;
  productName: string;
  score: number;
  platforms: string[];
  savedAt: string;
  data: any; // Full campaign payload
}

export default function CampaignHistory() {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState<SavedCampaign[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("savedCampaigns");
    if (saved) {
      try {
        setCampaigns(JSON.parse(saved));
      } catch (err) {
        console.error("Failed to parse saved campaigns", err);
      }
    }
  }, []);

  const handleDelete = (id: number) => {
    const updated = campaigns.filter(c => c.id !== id);
    setCampaigns(updated);
    localStorage.setItem("savedCampaigns", JSON.stringify(updated));
  };

  const handleView = (campaign: SavedCampaign) => {
    sessionStorage.setItem("lastCampaign", JSON.stringify(campaign.data));
    router.push("/dashboard/campaigns/results");
  };

  const filteredCampaigns = campaigns.filter(c => 
    (c.productName || "Unknown Product").toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.platforms.some(p => p.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Campaign History</h1>
          <p className="text-slate-500 mt-1">View and manage your past generated campaigns.</p>
        </div>
      </div>

      <div className="flex gap-4 items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search campaigns..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <Button variant="outline" className="rounded-full">
          <Filter className="w-4 h-4 mr-2" /> Filter
        </Button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {campaigns.length === 0 ? (
          <div className="text-center py-20 text-slate-500">
            <p>No saved campaigns yet.</p>
            <Button 
              className="mt-4 bg-indigo-600 text-white rounded-full hover:bg-indigo-700"
              onClick={() => router.push("/dashboard/campaigns/new")}
            >
              Generate Your First Campaign
            </Button>
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="text-center py-20 text-slate-500">
            <p>No campaigns match your search.</p>
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-6 py-4 font-medium">Product Name</th>
                <th className="px-6 py-4 font-medium">Platforms</th>
                <th className="px-6 py-4 font-medium">Score</th>
                <th className="px-6 py-4 font-medium">Date Saved</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredCampaigns.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="px-6 py-4 font-medium">{c.productName || "Unknown Product"}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {c.platforms.map(p => (
                         <span key={p} className="px-2 py-1 bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800/50 rounded-md text-xs whitespace-nowrap">
                           {p}
                         </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-indigo-600 dark:text-indigo-400 font-bold">{c.score}/100</td>
                  <td className="px-6 py-4 text-slate-500">
                    {new Date(c.savedAt).toLocaleDateString(undefined, {
                      year: 'numeric', month: 'short', day: 'numeric',
                      hour: '2-digit', minute:'2-digit'
                    })}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="text-slate-500 hover:text-indigo-600"
                        onClick={() => handleView(c)}
                      >
                        <Eye className="w-4 h-4 mr-1" /> View
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="text-slate-500 hover:text-red-600"
                        onClick={() => handleDelete(c.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
