import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Globe, Loader2 } from "lucide-react";
import { motion } from "framer-motion";

export default function ScannerForm({ onScan, isScanning }) {
  const [url, setUrl] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!url.trim()) return;
    let cleanUrl = url.trim();
    if (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) {
      cleanUrl = "https://" + cleanUrl;
    }
    onScan(cleanUrl);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative"
    >
      <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-accent/5 to-primary/5 rounded-2xl blur-xl" />
      <div className="relative bg-card/80 backdrop-blur-sm border border-border rounded-2xl p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
            <Globe className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground">Nginx Security Scanner</h2>
            <p className="text-sm text-muted-foreground">
              Paste a URL to analyze Nginx reverse proxy security configuration
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="pl-11 h-12 bg-secondary/50 border-border text-foreground placeholder:text-muted-foreground font-mono text-sm"
            />
          </div>
          <Button
            type="submit"
            disabled={isScanning || !url.trim()}
            className="h-12 px-8 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
          >
            {isScanning ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Scanning...
              </>
            ) : (
              "Scan"
            )}
          </Button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {["https://example.com", "https://nginx.org", "https://cloudflare.com"].map((ex) => (
            <button
              key={ex}
              onClick={() => setUrl(ex)}
              className="text-xs px-3 py-1.5 rounded-full bg-secondary/50 text-muted-foreground hover:text-foreground border border-border hover:border-primary/30 transition-all font-mono"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}