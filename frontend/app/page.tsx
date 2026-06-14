import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, LayoutDashboard, Target, BarChart3, History, FileDown } from "lucide-react";
import { SignInButton, SignUpButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";

export default async function Home() {
  const { userId } = await auth();

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-50">
      {/* Navbar */}
      <header className="px-6 lg:px-14 h-20 flex items-center border-b border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 backdrop-blur-md sticky top-0 z-50">
        <Link className="flex items-center justify-center" href="/">
          <Sparkles className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
          <span className="ml-2 text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400">
            SmartCopy AI
          </span>
        </Link>
        <nav className="ml-auto flex gap-4 sm:gap-6 items-center">
          <Link className="text-sm font-medium hover:text-indigo-600 transition-colors" href="#features">
            Features
          </Link>
          {userId ? (
            <Link href="/dashboard">
              <Button variant="default" className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-full px-6">
                Dashboard
              </Button>
            </Link>
          ) : (
            <>
              <SignInButton>
                <Button variant="ghost" className="hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full px-6">Log in</Button>
              </SignInButton>
              <SignUpButton>
                <Button className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-full px-6">Sign Up Free</Button>
              </SignUpButton>
            </>
          )}
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="w-full py-24 md:py-32 lg:py-48 flex justify-center text-center px-4 md:px-6 relative overflow-hidden">
          {/* Background decoration */}
          <div className="absolute top-0 -translate-y-12 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-indigo-500/20 blur-[120px] rounded-full pointer-events-none" />
          
          <div className="container px-4 md:px-6 max-w-5xl z-10">
            <div className="flex flex-col items-center space-y-8">
              <div className="inline-flex items-center rounded-full border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1 text-sm font-medium text-indigo-800 dark:text-indigo-300">
                <span className="flex h-2 w-2 rounded-full bg-indigo-600 mr-2 animate-pulse"></span>
                SmartCopy AI 2.0 is here
              </div>
              <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
                Generate High-Converting <br className="hidden md:block"/>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">Marketing Content</span> in Seconds
              </h1>
              <p className="mx-auto max-w-[700px] text-lg md:text-xl text-slate-600 dark:text-slate-400">
                Create LinkedIn posts, Instagram captions, emails, CTAs, hashtags, and complete multi-platform campaigns using advanced AI.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
                {userId ? (
                  <Link href="/dashboard">
                    <Button size="lg" className="h-14 px-8 text-base bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-lg shadow-indigo-200 dark:shadow-none transition-all hover:scale-105">
                      Go to Dashboard <ArrowRight className="ml-2 h-5 w-5" />
                    </Button>
                  </Link>
                ) : (
                  <SignUpButton>
                    <Button size="lg" className="h-14 px-8 text-base bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-lg shadow-indigo-200 dark:shadow-none transition-all hover:scale-105">
                      Start Free Trial <ArrowRight className="ml-2 h-5 w-5" />
                    </Button>
                  </SignUpButton>
                )}
                <Link href="#features">
                  <Button size="lg" variant="outline" className="h-14 px-8 text-base rounded-full border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all w-full">
                    Watch Demo
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="w-full py-20 md:py-32 bg-white dark:bg-slate-900 flex justify-center border-t border-slate-200 dark:border-slate-800">
          <div className="container px-4 md:px-6 max-w-6xl">
            <div className="flex flex-col items-center justify-center space-y-4 text-center mb-16">
              <h2 className="text-3xl font-bold tracking-tighter md:text-4xl/tight">
                Everything you need to scale your marketing
              </h2>
              <p className="max-w-[900px] text-slate-500 dark:text-slate-400 md:text-xl/relaxed lg:text-base/relaxed xl:text-xl/relaxed">
                SmartCopy AI provides a comprehensive suite of tools designed to streamline your content creation process and maximize engagement.
              </p>
            </div>
            
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {[
                { icon: Sparkles, title: "AI Copy Generation", desc: "Generate highly persuasive copy using proven marketing frameworks like AIDA and PAS." },
                { icon: LayoutDashboard, title: "Multi-Platform Campaigns", desc: "Create tailored content for LinkedIn, Twitter, Instagram, and Email all at once." },
                { icon: Target, title: "Brand Voice Memory", desc: "Save and reuse your brand's unique voice and tone to maintain consistency across all content." },
                { icon: BarChart3, title: "Marketing Analytics", desc: "Analyze your campaign performance with detailed scoring on clarity, persuasiveness, and engagement." },
                { icon: History, title: "Campaign History", desc: "Access, search, and reuse all your previously generated marketing campaigns from the dashboard." },
                { icon: FileDown, title: "Export to PDF & DOCX", desc: "Download beautiful, ready-to-share PDF or DOCX reports of your marketing campaigns." },
              ].map((feature, i) => (
                <div key={i} className="flex flex-col items-start p-8 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
                  <div className="p-3 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 mb-6">
                    <feature.icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold mb-2">{feature.title}</h3>
                  <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                    {feature.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="w-full py-12 px-4 md:px-6 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col md:flex-row justify-between items-center text-sm text-slate-500 dark:text-slate-400">
        <p>© 2026 SmartCopy AI. All rights reserved.</p>
        <div className="flex gap-6 mt-4 md:mt-0">
          <Link className="hover:text-indigo-600 transition-colors" href="#">Terms of Service</Link>
          <Link className="hover:text-indigo-600 transition-colors" href="#">Privacy Policy</Link>
        </div>
      </footer>
    </div>
  );
}
