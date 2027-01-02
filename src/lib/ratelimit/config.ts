/**
 * Rate limit configurations for different API endpoints
 * All limits are applied per IP address
 */
export const RATE_LIMITS = {
  /**
   * AI image identification endpoint
   * Restricted because Pl@ntNet allows 500 identifications a day in total
   */
  identify: {
    requests: 10,
    window: "1 h",
    description: "AI image identification (shares a daily Pl@ntNet quota)",
  },
  /**
   * Species biodiversity data fetching from iNaturalist
   * Moderate limit to prevent API abuse while allowing reasonable usage
   */
  species: {
    requests: 60,
    window: "1 m",
    description: "Species biodiversity data fetching",
  },
  /**
   * iNaturalist image fetching
   * Moderate limit to balance bandwidth and user experience
   */
  images: {
    requests: 30,
    window: "1 m",
    description: "iNaturalist image fetching",
  },
  /**
   * Random tree selection endpoint
   * Higher limit for light operations
   */
  random: {
    requests: 100,
    window: "1 m",
    description: "Random tree selection",
  },
  /**
   * Search analytics recording
   * Generous limit — lightweight writes, one per search action
   */
  search: {
    requests: 60,
    window: "1 m",
    description: "Search analytics recording",
  },
  /**
   * Virtual classroom reads, joins and progress updates
   * High on purpose: a whole school usually shares one IP address
   */
  classroom: {
    requests: 600,
    window: "1 m",
    description: "Virtual classroom reads and progress updates",
  },
  /**
   * New virtual classrooms
   */
  classroomCreate: {
    requests: 20,
    window: "1 h",
    description: "New virtual classrooms",
  },
  /**
   * Default rate limit for general API endpoints
   * Applied to endpoints without specific rate limits
   */
  default: {
    requests: 100,
    window: "1 m",
    description: "General API endpoints",
  },
  /**
   * Admin authentication attempts
   * Strict limit to prevent brute-force attacks
   */
  admin: {
    requests: 5,
    window: "15 m",
    description: "Admin authentication attempts (anti-brute-force)",
  },
} as const;
