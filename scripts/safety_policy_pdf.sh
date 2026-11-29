#!/bin/sh
# Re-print the Safety Policy PDFs from their HTML sources in docs/safety-policy/
# (A4, no browser header/footer). Needs Google Chrome (headless).
# Usage: sh scripts/safety_policy_pdf.sh        (run from the repository root)
set -e
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
if [ ! -x "$CHROME" ]; then
  echo "safety_policy_pdf: Google Chrome not found" >&2
  exit 1
fi
OUT="${OUT:-assets/docs}"
for lang in en cs; do
  "$CHROME" --headless=new --disable-gpu --no-pdf-header-footer --blink-settings=preferredColorScheme=1 \
    --virtual-time-budget=3000 --print-to-pdf="$OUT/safety-policy-$lang.pdf" \
    "file://$(pwd)/docs/safety-policy/safety-policy-$lang.html" >/dev/null 2>&1
  echo "safety_policy_pdf: $OUT/safety-policy-$lang.pdf"
done
