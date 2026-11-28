#!/bin/sh
# Re-print the Risk Policy PDFs from their HTML sources in docs/risk-policy/
# (A4, no browser header/footer). Needs Google Chrome (headless).
# Usage: sh scripts/risk_policy_pdf.sh        (run from the repository root)
set -e
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
if [ ! -x "$CHROME" ]; then
  echo "risk_policy_pdf: Google Chrome not found" >&2
  exit 1
fi
OUT="${OUT:-assets/docs}"
for lang in en cs; do
  "$CHROME" --headless=new --disable-gpu --no-pdf-header-footer --blink-settings=preferredColorScheme=1 \
    --virtual-time-budget=3000 --print-to-pdf="$OUT/risk-policy-$lang.pdf" \
    "file://$(pwd)/docs/risk-policy/risk-policy-$lang.html" >/dev/null 2>&1
  echo "risk_policy_pdf: $OUT/risk-policy-$lang.pdf"
done
