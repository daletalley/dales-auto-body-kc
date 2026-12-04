#!/usr/bin/env bash
# Rebuilds the demo pages from the live portal so the demo always runs the same app.
# Run from the repo root: bash demo/build.sh
set -euo pipefail
cd "$(dirname "$0")/.."
sed -e 's#<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@[^"]*"></script>#<script src="demo-db.js"></script>#' \
    -e 's#<script src="kansas.js"></script>#<script src="../portal/kansas.js"></script>#' \
    -e 's#<script src="app.js"></script>#<script src="../portal/app.js"></script>#' \
    -e 's#href="fonts/#href="../portal/fonts/#g; s#href="icons/#href="../portal/icons/#g' \
    -e '/<link rel="manifest"/d' \
    -e 's#<title>\([^<]*\)</title>#<title>Demo · \1</title>#' \
    portal/index.html > demo/index.html
sed -e 's#href="fonts/#href="../portal/fonts/#g; s#href="icons/#href="../portal/icons/#g' \
    -e 's#^<script>$#<script src="demo-db.js"></script>\n<script>#' \
    portal/estimate.html > demo/estimate.html
grep -q 'src="demo-db.js"' demo/index.html && grep -q 'src="demo-db.js"' demo/estimate.html && ! grep -q 'supabase-js' demo/index.html && echo "demo built"
