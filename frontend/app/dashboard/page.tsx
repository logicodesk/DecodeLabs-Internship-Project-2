"use client";

import { Button } from "@/components/ui/button";
import { PlusCircle, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface SavedCampaign {
  id: number;
  productName: string;
  score: number;
  platforms: string[];
  savedAt: string;
  data: any;
}

export default function Dashboard() {
  const [campaigns, setCampaigns] = useState<SavedCampaign[]>([]);
  const [stats, setStats] = useState({
    totalCampaigns: 0,
    totalGenerations: 0,
    mostUsedPlatform: "-",
    avgScore: 0
  });

  useEffect(() => {
    const saved = localStorage.getItem("savedCampaigns");
    if (saved) {
      try {
        const parsed: SavedCampaign[] = JSON.parse(saved);
        // Sort newest first
        const sorted = parsed.sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
        setCampaigns(sorted);
        
        const platformsCount: Record<string, number> = {};
        let totalPlat = 0;
        let totalScore = 0;
        
        parsed.forEach(c => {
           c.platforms.forEach(p => {
              platformsCount[p] = (platformsCount[p] || 0) + 1;
              totalPlat++;
           });
           totalScore += c.score || 0;
        });
        
        let mostUsed = "-";
        let max = 0;
        for (const [p, count] of Object.entries(platformsCount)) {
           if (count > max) { max = count; mostUsed = p; }
        }
        
        setStats({
           totalCampaigns: parsed.length,
           totalGenerations: totalPlat,
           mostUsedPlatform: mostUsed,
           avgScore: parsed.length ? Math.round(totalScore / parsed.length) : 0
        });
        
      } catch (err) {
        console.error(err);
      }
    }
  }, []);

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  const recent = campaigns.slice(0, 3);

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Welcome to your SmartCopy AI dashboard.
          </p>
        </div>
        <Link href="/dashboard/campaigns/new">
          <Button className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-full px-6">
            <PlusCircle className="w-4 h-4 mr-2" />
            New Campaign
          </Button>
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Campaigns</p>
          <h3 className="text-3xl font-bold mt-2">{stats.totalCampaigns}</h3>
          <p className="text-xs text-slate-500 mt-1">Saved overall</p>
        </div>
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Content Blocks</p>
          <h3 className="text-3xl font-bold mt-2">{stats.totalGenerations}</h3>
          <p className="text-xs text-slate-500 mt-1">Across all platforms</p>
        </div>
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Most Used Platform</p>
          <h3 className="text-3xl font-bold mt-2 truncate">{stats.mostUsedPlatform}</h3>
          <p className="text-xs text-slate-500 mt-1">Highest generation volume</p>
        </div>
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Avg Marketing Score</p>
          <h3 className="text-3xl font-bold mt-2">{stats.avgScore}/100</h3>
          <p className="text-xs text-slate-500 mt-1">Based on AI evaluation</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-semibold text-lg">Recent Campaigns</h3>
            <Link href="/dashboard/history" className="text-sm text-indigo-600 hover:underline flex items-center">
              View all <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
          </div>
          <div className="space-y-4 flex-1">
            {recent.length === 0 ? (
              <div className="text-center py-8 text-slate-500 flex-1 flex items-center justify-center h-full">
                No campaigns yet. Generate your first one!
              </div>
            ) : (
              recent.map((c, i) => (
                <div key={i} className="flex justify-between items-center p-4 rounded-lg border border-slate-100 dark:border-slate-800">
                  <div className="overflow-hidden">
                    <p className="font-medium truncate">{c.productName || "Unknown"}</p>
                    <p className="text-xs text-slate-500 truncate">{c.platforms.join(", ")} • {timeAgo(c.savedAt)}</p>
                  </div>
                  <div className="text-right pl-4">
                    <p className="font-bold text-indigo-600 dark:text-indigo-400">{c.score}</p>
                    <p className="text-xs text-slate-500">Score</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-indigo-600 text-white shadow-sm flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
          <div className="relative z-10">
            <h3 className="font-semibold text-xl mb-2">Ready to scale?</h3>
            <p className="text-indigo-100 mb-6">
              Create a new brand profile to keep your messaging consistent across all your generated campaigns.
            </p>
          </div>
          <div className="relative z-10">
            <Link href="/dashboard/brand-profiles">
              <Button variant="secondary" className="bg-white text-indigo-600 hover:bg-slate-100 rounded-full w-full sm:w-auto">
                Create Brand Profile
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
