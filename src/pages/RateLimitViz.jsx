import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, RotateCcw, Zap, Shield, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

let reqId = 0;

export default function RateLimitViz() {
  const [rate, setRate] = useState(5);           // allowed req/s
  const [burst, setBurst] = useState(10);         // burst size
  const [incomingRate, setIncomingRate] = useState(20); // incoming req/s
  const [running, setRunning] = useState(false);
  const [requests, setRequests] = useState([]);
  const [stats, setStats] = useState({ allowed: 0, blocked: 0, total: 0 });
  const [tokenBucket, setTokenBucket] = useState(10);

  const intervalRef = useRef(null);
  const bucketRef = useRef(burst);
  const statsRef = useRef({ allowed: 0, blocked: 0, total: 0 });

  // refill bucket at `rate` tokens/sec
  const refillRef = useRef(null);

  const reset = () => {
    setRunning(false);
    clearInterval(intervalRef.current);
    clearInterval(refillRef.current);
    setRequests([]);
    setStats({ allowed: 0, blocked: 0, total: 0 });
    statsRef.current = { allowed: 0, blocked: 0, total: 0 };
    bucketRef.current = burst;
    setTokenBucket(burst);
  };

  useEffect(() => {
    bucketRef.current = burst;
    setTokenBucket(burst);
  }, [burst]);

  useEffect(() => {
    if (!running) {
      clearInterval(intervalRef.current);
      clearInterval(refillRef.current);
      return;
    }

    // Refill token bucket
    const refillInterval = Math.floor(1000 / rate);
    refillRef.current = setInterval(() => {
      bucketRef.current = Math.min(burst, bucketRef.current + 1);
      setTokenBucket(bucketRef.current);
    }, refillInterval);

    // Spawn incoming requests
    const spawnInterval = Math.floor(1000 / incomingRate);
    intervalRef.current = setInterval(() => {
      const id = ++reqId;
      const allowed = bucketRef.current > 0;
      if (allowed) bucketRef.current -= 1;
      setTokenBucket(bucketRef.current);

      statsRef.current = {
        allowed: statsRef.current.allowed + (allowed ? 1 : 0),
        blocked: statsRef.current.blocked + (allowed ? 0 : 1),
        total: statsRef.current.total + 1,
      };
      setStats({ ...statsRef.current });
      setRequests(prev => [{ id, allowed, ts: Date.now() }, ...prev].slice(0, 30));
    }, spawnInterval);

    return () => {
      clearInterval(intervalRef.current);
      clearInterval(refillRef.current);
    };
  }, [running, rate, burst, incomingRate]);

  const blockRate = stats.total > 0 ? Math.round((stats.blocked / stats.total) * 100) : 0;

  return (
    <div className="p-6 lg:p-10 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center">
          <Zap className="w-5 h-5 text-orange-400" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-foreground">Rate Limiting Visualizer</h1>
          <p className="text-muted-foreground">See token bucket rate limiting in real time. Adjust request volume and watch Nginx throttle excess traffic.</p>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-card/80 border border-border rounded-2xl p-6 space-y-5">
        <h2 className="font-bold text-foreground text-sm">Nginx Configuration</h2>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Allow Rate</span>
              <code className="text-primary font-mono">rate={rate}r/s</code>
            </div>
            <Slider value={[rate]} onValueChange={([v]) => { setRate(v); reset(); }} min={1} max={50} step={1} />
            <p className="text-[10px] text-muted-foreground">limit_req_zone ... rate={rate}r/s;</p>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Burst Size</span>
              <code className="text-primary font-mono">burst={burst}</code>
            </div>
            <Slider value={[burst]} onValueChange={([v]) => { setBurst(v); reset(); }} min={1} max={50} step={1} />
            <p className="text-[10px] text-muted-foreground">limit_req zone=api burst={burst} nodelay;</p>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Incoming Rate</span>
              <code className="text-orange-400 font-mono">{incomingRate}r/s incoming</code>
            </div>
            <Slider value={[incomingRate]} onValueChange={([v]) => { setIncomingRate(v); reset(); }} min={1} max={100} step={1} />
            <p className="text-[10px] text-muted-foreground">Simulated local request volume</p>
          </div>
        </div>

        <div className="bg-secondary/30 rounded-xl p-3 border border-border">
          <pre className="text-xs font-mono text-foreground/80">{`limit_req_zone $binary_remote_addr zone=api:10m rate=${rate}r/s;\n\nlocation /api/ {\n    limit_req zone=api burst=${burst} nodelay;\n    limit_req_status 429;\n}`}</pre>
        </div>

        <div className="flex gap-3">
          <Button onClick={() => setRunning(r => !r)}
            className={running ? "bg-yellow-600 hover:bg-yellow-700 text-white" : "bg-primary text-primary-foreground"}>
            {running ? <><Pause className="w-4 h-4" /> Pause</> : <><Play className="w-4 h-4" /> Start Requests</>}
          </Button>
          <Button variant="outline" onClick={reset} className="gap-2">
            <RotateCcw className="w-4 h-4" /> Reset
          </Button>
        </div>
      </div>

      {/* Live visualization */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Token bucket */}
        <div className="bg-card/80 border border-border rounded-2xl p-5 space-y-3">
          <h3 className="font-semibold text-foreground text-sm flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" /> Token Bucket
          </h3>
          <div className="flex items-end gap-1 h-16">
            {Array.from({ length: burst }, (_, i) => (
              <motion.div
                key={i}
                className={`flex-1 rounded-sm transition-colors duration-200 ${i < tokenBucket ? "bg-primary" : "bg-secondary/50"}`}
                style={{ height: "100%" }}
                animate={{ opacity: i < tokenBucket ? 1 : 0.3 }}
              />
            ))}
          </div>
          <p className="text-xs text-muted-foreground text-center">
            <span className="text-primary font-mono font-bold">{tokenBucket}</span> / {burst} tokens available
          </p>
          <p className="text-[10px] text-muted-foreground">
            Tokens refill at <span className="text-primary">{rate}/sec</span>. Each request costs 1 token. Empty = 429.
          </p>
        </div>

        {/* Stats */}
        <div className="bg-card/80 border border-border rounded-2xl p-5 space-y-4">
          <h3 className="font-semibold text-foreground text-sm flex items-center gap-2">
            <Zap className="w-4 h-4 text-orange-400" /> Live Stats
          </h3>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="text-xl font-bold font-mono text-foreground">{stats.total}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Total</p>
            </div>
            <div>
              <p className="text-xl font-bold font-mono text-primary">{stats.allowed}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Allowed</p>
            </div>
            <div>
              <p className="text-xl font-bold font-mono text-red-400">{stats.blocked}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Blocked</p>
            </div>
          </div>
          {/* Progress bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>Block rate</span>
              <span className={blockRate > 50 ? "text-primary" : "text-red-400"}>{blockRate}%</span>
            </div>
            <div className="h-2 bg-secondary/50 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-primary rounded-full"
                animate={{ width: `${blockRate}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
          </div>
          {incomingRate > rate && (
            <div className="flex items-center gap-2 text-[10px] text-orange-400 bg-orange-500/10 border border-orange-500/20 rounded-lg p-2">
              <AlertTriangle className="w-3 h-3 flex-shrink-0" />
              Incoming rate ({incomingRate}r/s) exceeds allowed rate ({rate}r/s). Nginx is blocking excess requests.
            </div>
          )}
        </div>
      </div>

      {/* Request stream */}
      <div className="bg-card/80 border border-border rounded-2xl p-5 space-y-3">
        <h3 className="font-semibold text-foreground text-sm">Request Stream</h3>
        <div className="flex flex-wrap gap-1.5 max-h-40 overflow-hidden">
          <AnimatePresence>
            {requests.map(req => (
              <motion.div
                key={req.id}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.15 }}
                className={`w-6 h-6 rounded flex items-center justify-center text-[10px] font-bold border flex-shrink-0 ${
                  req.allowed
                    ? "bg-primary/20 border-primary/30 text-primary"
                    : "bg-red-500/20 border-red-500/30 text-red-400"
                }`}
                title={req.allowed ? "200 OK" : "429 Too Many Requests"}
              >
                {req.allowed ? "OK" : "429"}
              </motion.div>
            ))}
          </AnimatePresence>
          {requests.length === 0 && (
            <p className="text-xs text-muted-foreground py-4 w-full text-center">Hit Start Requests to begin simulation</p>
          )}
        </div>
        <div className="flex gap-4 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-primary/30 border border-primary/30" /> 200 OK - passed</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-500/30 border border-red-500/30" /> 429 - blocked</span>
        </div>
      </div>
    </div>
  );
}
