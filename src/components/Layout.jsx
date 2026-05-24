import { Outlet, Link, useLocation } from "react-router-dom";
import { Shield, FileText, Lock, Settings, Server, Home, Menu, X, Skull, Zap, Globe, Radar, ScrollText, FileCode2, Terminal } from "lucide-react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const navGroups = [
  {
    title: "Main",
    items: [{ path: "/", label: "Dashboard", icon: Home }],
  },
  {
    title: "Test & Prove",
    items: [
      { path: "/real-test", label: "Website Scanner", icon: Globe },
      { path: "/validation-probes", label: "Validation Probes", icon: Radar },
      { path: "/one-click-vuln-runner", label: "One-Click Runner", icon: Zap },
    ],
  },
  {
    title: "Lab Operations",
    items: [
      { path: "/vuln-lab", label: "Vuln Lab", icon: Skull },
      { path: "/live-lab-logs", label: "Live Logs", icon: ScrollText },
      { path: "/lab-config-editor", label: "Config Editor", icon: FileCode2 },
    ],
  },
  {
    title: "Build & Learn",
    items: [
      { path: "/config-generator", label: "Config Generator", icon: Settings },
      { path: "/security-headers", label: "Security Headers", icon: Shield },
      { path: "/ssl-tls-guide", label: "SSL/TLS Guide", icon: Lock },
      { path: "/nginx-docs", label: "Nginx Docs", icon: FileText },
      { path: "/command-tests", label: "Test Commands", icon: Terminal },
    ],
  },
];

export default function Layout() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 border-r border-border bg-card/50 backdrop-blur-sm fixed h-full z-30">
        <div className="p-6 border-b border-border">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
              <Server className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="font-bold text-foreground text-sm tracking-tight">NginxGuard</h1>
              <p className="text-[10px] text-muted-foreground tracking-widest uppercase">Nginx Lab</p>
            </div>
          </Link>
        </div>
        <nav className="flex-1 p-4 space-y-5 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">
                {group.title}
              </p>
              {group.items.map((item) => {
                const active = location.pathname === item.path || (location.pathname === "/scanner" && item.path === "/real-test");
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                      active
                        ? "bg-primary/10 text-primary border border-primary/20"
                        : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                    }`}
                  >
                    <item.icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="p-4 border-t border-border">
          <div className="px-3 py-2 rounded-lg bg-primary/5 border border-primary/10">
            <p className="text-[10px] text-primary/70 uppercase tracking-widest font-medium">Status</p>
            <div className="flex items-center gap-2 mt-1">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <span className="text-xs text-foreground">System Online</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-card/90 backdrop-blur-md border-b border-border">
        <div className="flex items-center justify-between p-4">
          <Link to="/" className="flex items-center gap-2">
            <Server className="w-5 h-5 text-primary" />
            <span className="font-bold text-sm">NginxGuard</span>
          </Link>
          <button onClick={() => setMobileOpen(!mobileOpen)} className="text-foreground">
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
        <AnimatePresence>
          {mobileOpen && (
            <motion.nav
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-border"
            >
              <div className="max-h-[calc(100vh-4rem)] overflow-y-auto p-3 space-y-4">
                {navGroups.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">
                      {group.title}
                    </p>
                    {group.items.map((item) => {
                      const active = location.pathname === item.path || (location.pathname === "/scanner" && item.path === "/real-test");
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm ${
                            active ? "bg-primary/10 text-primary" : "text-muted-foreground"
                          }`}
                        >
                          <item.icon className="w-4 h-4" />
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>

      {/* Main Content */}
      <main className="flex-1 lg:ml-64 min-h-screen">
        <div className="pt-16 lg:pt-0">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
