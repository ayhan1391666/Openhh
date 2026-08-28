"use strict";
/**
 * ╔══════════════════════════════════════════════════════════════════════╗
 * ║         Nyx Panel — Smart Load Balancer Service                     ║
 * ║  Health-based intelligent inbound scoring & traffic distribution    ║
 * ║  Ensures subscription links always deliver the best server first    ║
 * ║  Developed by Cynet Security Team (cynetx.ir)                      ║
 * ╚══════════════════════════════════════════════════════════════════════╝
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadBalancer = void 0;
const tls_1 = __importDefault(require("tls"));
const net_1 = __importDefault(require("net"));
// ─── Real Port & TLS Health Test ──────────────────────────────────────────────
function testLocalInboundPort(port, timeoutMs = 1500) {
    return new Promise(resolve => {
        const s = net_1.default.connect({ host: '127.0.0.1', port, timeout: timeoutMs }, () => {
            s.destroy();
            resolve(true);
        });
        s.on('error', () => { s.destroy(); resolve(false); });
        s.on('timeout', () => { s.destroy(); resolve(false); });
    });
}
function testInboundTls(sni, timeoutMs = 3500) {
    return new Promise(resolve => {
        const t0 = Date.now();
        const sock = tls_1.default.connect({ host: sni, port: 443, servername: sni, rejectUnauthorized: false, timeout: timeoutMs }, () => { const ms = Date.now() - t0; sock.destroy(); resolve({ healthy: true, latencyMs: ms }); });
        sock.on('error', err => { sock.destroy(); resolve({ healthy: false, latencyMs: Date.now() - t0, error: err.message }); });
        sock.on('timeout', () => { sock.destroy(); resolve({ healthy: false, latencyMs: timeoutMs, error: 'TLS Timeout' }); });
    });
}
function calcInboundScore(healthy, latencyMs, cf, uptime) {
    if (!healthy)
        return 0;
    let base;
    if (latencyMs < 80)
        base = 100;
    else if (latencyMs < 180)
        base = 92;
    else if (latencyMs < 350)
        base = 80;
    else if (latencyMs < 600)
        base = 62;
    else if (latencyMs < 1000)
        base = 42;
    else
        base = 22;
    // Uptime weight: a server with 95%+ uptime gets a bonus
    const uptimeBonus = uptime >= 95 ? 8 : uptime >= 80 ? 4 : uptime >= 60 ? 0 : -5;
    // Recent stability penalty
    const stabilityPenalty = cf === 0 ? 3 : 0;
    return Math.max(0, Math.min(100, base + uptimeBonus + stabilityPenalty));
}
// ─── Load Balancer Class ──────────────────────────────────────────────────────
class LoadBalancerService {
    healthMap = new Map();
    intervalTimer = null;
    isRunning = false;
    /** Run a full health check on all enabled inbounds (verifying process port & TLS) */
    async refreshHealth(prisma) {
        let inbounds = [];
        try {
            inbounds = await prisma.inbound.findMany({
                where: { enabled: true },
                select: { id: true, remark: true, port: true, sni: true }
            });
        }
        catch {
            return; // DB not ready yet, skip silently
        }
        if (inbounds.length === 0)
            return;
        const results = await Promise.allSettled(inbounds.map(async (ib) => {
            const sni = ib.sni || 'ebanking.banksepah.ir';
            // 1. First test if Xray process is actually listening on the local port
            const isPortListening = await testLocalInboundPort(ib.port, 1200);
            let result;
            if (!isPortListening) {
                result = { healthy: false, latencyMs: 9999, error: 'Xray Inbound Port Not Listening' };
            }
            else {
                result = await testInboundTls(sni, 3000);
            }
            const prev = this.healthMap.get(ib.id);
            const checksTotal = (prev?.checksTotal ?? 0) + 1;
            const checksHealthy = (prev?.checksHealthy ?? 0) + (result.healthy ? 1 : 0);
            const cf = result.healthy ? 0 : (prev?.consecutiveFailures ?? 0) + 1;
            const cs = result.healthy ? (prev?.consecutiveSuccesses ?? 0) + 1 : 0;
            const uptime = Math.round((checksHealthy / checksTotal) * 100);
            const score = calcInboundScore(result.healthy, result.latencyMs, cf, uptime);
            const health = {
                id: ib.id,
                remark: ib.remark,
                port: ib.port,
                sni,
                latencyMs: result.latencyMs,
                healthy: result.healthy,
                score,
                lastChecked: new Date(),
                consecutiveFailures: cf,
                consecutiveSuccesses: cs,
                uptime,
                checksTotal,
                checksHealthy
            };
            this.healthMap.set(ib.id, health);
            return health;
        }));
        const healthy = results.filter(r => r.status === 'fulfilled' && r.value.healthy).length;
        console.log(`[Load Balancer] ⚖️ Health check done: ${healthy}/${inbounds.length} inbounds healthy`);
    }
    /**
     * Sort an array of inbound-like objects by their health score (best first).
     * Objects without a health entry get a neutral score of 50 (not penalised).
     * Generic so it works with any Prisma result type.
     */
    sortInbounds(inbounds) {
        return [...inbounds].sort((a, b) => {
            const sa = this.healthMap.get(a.id)?.score ?? 50;
            const sb = this.healthMap.get(b.id)?.score ?? 50;
            return sb - sa;
        });
    }
    /** Ordered list of inbound IDs, best health first */
    getSortedIds() {
        return Array.from(this.healthMap.values())
            .sort((a, b) => b.score - a.score)
            .map(h => h.id);
    }
    /** All inbound health data sorted by score */
    getAllHealth() {
        return Array.from(this.healthMap.values()).sort((a, b) => b.score - a.score);
    }
    getHealth(id) {
        return this.healthMap.get(id);
    }
    startMonitoring(prisma, intervalMs = 30000) {
        if (this.isRunning)
            return;
        this.isRunning = true;
        console.log('[Load Balancer] ⚖️ Smart load balancer started — inbound health refresh every 30s');
        // Delay first check so DB is fully ready
        setTimeout(() => this.refreshHealth(prisma).catch(() => { }), 8000);
        this.intervalTimer = setInterval(() => this.refreshHealth(prisma).catch(() => { }), intervalMs);
    }
    stopMonitoring() {
        if (this.intervalTimer) {
            clearInterval(this.intervalTimer);
            this.intervalTimer = null;
        }
        this.isRunning = false;
    }
}
exports.loadBalancer = new LoadBalancerService();
