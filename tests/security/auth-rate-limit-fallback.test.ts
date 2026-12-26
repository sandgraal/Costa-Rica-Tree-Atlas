/**
 * Admin login must survive a Redis outage without losing brute-force
 * protection: attempts fall back to the in-memory limit rather than throwing
 * (locks admins out) or being allowed unchecked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { limit, ratelimitOptions } = vi.hoisted(() => ({
  limit: vi.fn(),
  ratelimitOptions: vi.fn(),
}));

vi.mock("@upstash/redis", () => ({ Redis: { fromEnv: () => ({}) } }));
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow = () => ({});
    limit = limit;
    constructor(options: unknown) {
      ratelimitOptions(options);
    }
  },
}));

const requestFrom = (ip: string) => ({
  headers: { get: (name: string) => (name === "x-real-ip" ? ip : null) },
});

describe("admin login rate limit when Redis is configured", () => {
  let checkAuthRateLimit: (typeof import("@/lib/auth/rate-limit"))["checkAuthRateLimit"];

  beforeEach(async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.invalid");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    limit.mockReset();
    // Fresh module: the circuit breaker and attempt counters are module state.
    vi.resetModules();
    ({ checkAuthRateLimit } = await import("@/lib/auth/rate-limit"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("allows 5 attempts and blocks the 6th when Redis is unreachable", async () => {
    limit.mockRejectedValue(new TypeError("fetch failed"));
    const request = requestFrom("203.0.113.1");

    for (let attempt = 1; attempt <= 5; attempt++) {
      expect((await checkAuthRateLimit(request)).success).toBe(true);
    }
    const sixth = await checkAuthRateLimit(request);
    expect(sixth.success).toBe(false);
    expect(sixth.reset).toBeGreaterThan(Date.now());

    // Limits stay per IP.
    const other = await checkAuthRateLimit(requestFrom("203.0.113.2"));
    expect(other.success).toBe(true);
  });

  it("logs the failure and stops waiting on Redis after the first one", async () => {
    limit.mockRejectedValue(new TypeError("fetch failed"));

    await checkAuthRateLimit(requestFrom("203.0.113.1"));
    await checkAuthRateLimit(requestFrom("203.0.113.1"));

    expect(limit).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalled();
  });

  it("falls back within 2 seconds when Redis hangs", async () => {
    vi.useFakeTimers();
    limit.mockReturnValue(new Promise(() => {}));

    const pending = checkAuthRateLimit(requestFrom("203.0.113.1"));
    await vi.advanceTimersByTimeAsync(2000);

    expect(await pending).toMatchObject({ success: true, remaining: 4 });
    // Upstash's built-in timeout allows requests; it must stay off.
    expect(ratelimitOptions).toHaveBeenLastCalledWith(
      expect.objectContaining({ timeout: 0 })
    );
  });

  it("returns to Redis once it recovers", async () => {
    vi.useFakeTimers();
    limit.mockRejectedValueOnce(new TypeError("fetch failed"));
    await checkAuthRateLimit(requestFrom("203.0.113.1"));

    await vi.advanceTimersByTimeAsync(60_001);
    limit.mockResolvedValue({ success: false, remaining: 0, reset: 123 });

    expect(await checkAuthRateLimit(requestFrom("203.0.113.1"))).toEqual({
      success: false,
      remaining: 0,
      reset: 123,
    });
  });
});
