// QR redirect links: https://www.iljuchin.com/qr/<target>/<label>  (docs/qr-links.md)
// Shared by api/qr.js (the redirect) and tools/qr.mjs (the QR code generator).
//
// <target> = where the link goes: one of TARGETS below. Unknown target -> 404.
//   Add or change a target here only; the logic does not change.
// <label>  = the printed material: <kind>-<topic>-<yyyy>-<mm>[-v2]
//   kind   one of KINDS (offer, poster, pdf, article, presentation, card)
//   topic  1 to 3 English words joined by hyphens (fleet, las, six-competencies)
//   yyyy-mm year and month the material was made; optional -v2, -v3 … for a major revision
//   only a-z, 0-9 and hyphens, at most 40 characters, e.g. offer-fleet-2026-12, pdf-ten-tips-2027-02-v2
// An invalid label still redirects, but is counted only in qr:invalid.

const TARGETS = {
  li: { url: 'https://www.linkedin.com/in/iljuchin/', utm: false },
  fb: { url: 'https://www.facebook.com/ilja.skipper/', utm: false },
  web: { url: 'https://www.iljuchin.com/cs', utm: true },
  call: { url: 'https://cal.com/ilja-iljuchin/leadership-at-sea', utm: false },
};

const KINDS = ['offer', 'poster', 'pdf', 'article', 'presentation', 'card'];
const MAX_LABEL_LENGTH = 40;
const LABEL = new RegExp(
  `^(${KINDS.join('|')})-[a-z0-9]+(?:-[a-z0-9]+){0,2}-20\\d{2}-(?:0[1-9]|1[0-2])(?:-v(?:[2-9]|[1-9]\\d))?$`,
);
// Ceiling on distinct target:label pairs with their own counters (stops random labels from piling up keys).
const MAX_LABELS = 200;

function isTarget(target) {
  return typeof target === 'string' && Object.hasOwn(TARGETS, target);
}

function isLabel(label) {
  return typeof label === 'string' && label.length <= MAX_LABEL_LENGTH && LABEL.test(label);
}

// Destination URL for a target, or null for an unknown target.
// Targets with utm: true get utm_source=qr and, for a valid label, utm_medium=<kind>, utm_campaign=<label>.
function destination(target, label) {
  if (!isTarget(target)) return null;
  const { url, utm } = TARGETS[target];
  const out = new URL(url);
  if (utm) {
    out.searchParams.set('utm_source', 'qr');
    if (isLabel(label)) {
      out.searchParams.set('utm_medium', label.split('-')[0]);
      out.searchParams.set('utm_campaign', label);
    }
  }
  return out.toString();
}

module.exports = { TARGETS, KINDS, LABEL, MAX_LABEL_LENGTH, MAX_LABELS, isTarget, isLabel, destination };
