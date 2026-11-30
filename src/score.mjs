/**
 * Scores a normalized job against a profile of weighted skills and role keywords.
 * Title matches count double — a posting titled "React Engineer" is a better
 * signal than the word "react" buried in a requirements list.
 */
export function scoreJob(job, profile) {
  const title = String(job.title ?? '').toLowerCase();
  const body = String(job.description ?? '').toLowerCase();
  const dept = String(job.department ?? '').toLowerCase();
  const full = `${title} ${dept} ${body}`;

  const matched = new Set();
  let score = 0;

  for (const [skill, weight] of Object.entries(profile.skills ?? {})) {
    if (hasTerm(title, skill)) {
      score += weight * 2;
      matched.add(skill);
    } else if (hasTerm(full, skill)) {
      score += weight;
      matched.add(skill);
    }
  }

  for (const [keyword, weight] of Object.entries(profile.roleKeywords ?? {})) {
    if (hasTerm(title, keyword)) {
      score += weight * 2;
      matched.add(keyword);
    } else if (hasTerm(dept, keyword)) {
      score += weight;
      matched.add(keyword);
    }
  }

  for (const [term, penalty] of Object.entries(profile.seniorityPenalty ?? {})) {
    if (hasTerm(title, term)) score += penalty;
  }

  score += profile.location ? locationFit(job, profile.location) : job.remote ? 6 : 0;

  return {
    score: clamp(Math.round(score), 0, 100),
    matched: [...matched].slice(0, 12),
  };
}

/**
 * Where the job can be done from, against profile.location:
 * only in another country -> penalty; remote (from home) -> bonus; on-site nearby -> neutral; on-site elsewhere -> penalty.
 * shortcut: "another country" is a fixed word list, so a remote role naming an unlisted country still gets the bonus.
 */
export function locationFit(job, where) {
  const loc = String(job.location ?? '').toLowerCase();
  const any = (terms) => (terms ?? []).some((term) => hasTerm(loc, term));
  if (any(where.otherRegions) && !any(where.homeRegions)) return where.otherRegionPenalty ?? 0;
  if (job.remote) return where.remoteBonus ?? 0;
  if (any(where.localAreas)) return 0;
  return where.onsitePenalty ?? 0;
}

/**
 * Whole-word match: "staff" must not hit "Staffing", nor "git" hit "Digital".
 * Uses alphanumeric lookarounds instead of \b so terms like "c++" and "sr." still work.
 */
export function hasTerm(text, term) {
  const escaped = term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`).test(text);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}
