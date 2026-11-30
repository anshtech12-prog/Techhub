import https from "node:https";
import tls from "node:tls";

type TlsWithSystemCa = typeof tls & {
  getCACertificates?: (type?: "default" | "system" | "bundled") => string[];
  setDefaultCACertificates?: (certs: string[]) => void;
};

let cachedAgent: https.Agent | null | undefined;
let systemCaLoaded = false;

/**
 * Loads OS/Windows trusted root certificates into Node.js's default TLS store
 * when supported (Node >= 22.15).
 */
export function ensureSystemCACertificates(): void {
  if (systemCaLoaded) return;
  systemCaLoaded = true;

  try {
    const tlsApi = tls as TlsWithSystemCa;
    if (
      typeof tlsApi.getCACertificates === "function" &&
      typeof tlsApi.setDefaultCACertificates === "function"
    ) {
      const defaultCerts = tlsApi.getCACertificates("default");
      const systemCerts = tlsApi.getCACertificates("system");
      if (systemCerts.length > 0) {
        tlsApi.setDefaultCACertificates([...defaultCerts, ...systemCerts]);
      }
    }
  } catch {
    // Non-fatal: keep Node's default certificate store.
  }
}

/**
 * Returns an https.Agent configured with both Node's default CAs and the OS
 * system root CAs (when supported by Node >= 22.15). Unlike global fetch()
 * inside Next.js (whose undici dispatcher may initialize before route code
 * runs), passing this agent to node:https guarantees the combined CA list is
 * used while keeping full TLS certificate verification enabled.
 */
function getSystemHttpsAgent(): https.Agent | undefined {
  if (cachedAgent !== undefined) {
    return cachedAgent ?? undefined;
  }

  try {
    const tlsApi = tls as TlsWithSystemCa;
    if (typeof tlsApi.getCACertificates === "function") {
      const defaultCerts = tlsApi.getCACertificates("default");
      const systemCerts = tlsApi.getCACertificates("system");
      if (systemCerts.length > 0) {
        cachedAgent = new https.Agent({
          ca: [...defaultCerts, ...systemCerts],
          keepAlive: true,
        });
        return cachedAgent;
      }
    }
  } catch {
    // Fall back to default agent.
  }

  cachedAgent = null;
  return undefined;
}

export interface HttpsResponse {
  ok: boolean;
  status: number;
  text: () => Promise<string>;
  json: <T = unknown>() => Promise<T>;
}

/**
 * Performs an HTTPS request using node:https with the system CA-aware agent.
 * Full TLS certificate verification remains strictly enforced.
 */
export function secureHttpsRequest(
  url: string,
  options: {
    method?: "GET" | "POST";
    headers?: Record<string, string>;
    body?: string;
    timeoutMs?: number;
  } = {}
): Promise<HttpsResponse> {
  ensureSystemCACertificates();
  const agent = getSystemHttpsAgent();

  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: options.method ?? "GET",
        headers: options.headers,
        agent,
        timeout: options.timeoutMs ?? 15000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer | string) => {
          chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
        });
        res.on("end", () => {
          const raw = Buffer.concat(chunks).toString("utf8");
          const status = res.statusCode ?? 0;
          resolve({
            ok: status >= 200 && status < 300,
            status,
            text: async () => raw,
            json: async <T = unknown>() => JSON.parse(raw) as T,
          });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("HTTPS request timed out"));
    });
    req.on("error", reject);

    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}
