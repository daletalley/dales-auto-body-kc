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
# the demo banner: stays at the top so everyone knows it's sample data
BAR_CSS='<style>.demo-bar{position:sticky;top:0;z-index:30;height:30px;display:flex;align-items:center;justify-content:center;gap:10px;padding:0 12px;background:#0d1c2a;color:#fff;font:600 13px/1 system-ui,-apple-system,sans-serif;letter-spacing:.01em}.demo-bar a{color:#ffb38f;text-decoration:underline;text-underline-offset:2px;padding:8px 0}.navbar{top:30px}@media (min-width:1024px){.side{top:30px;height:calc(100vh - 30px)}}@media print{.demo-bar{display:none}}</style>'
python3 - "$BAR_CSS" <<'PY'
import sys
css = sys.argv[1]
for f, bar in (("demo/index.html", '<div class="demo-bar" role="note">Demo with sample data<a href="./?reset=1">Start Over</a></div>'),
               ("demo/estimate.html", '<div class="demo-bar" role="note">Demo with sample data</div>')):
    s = open(f).read()
    s = s.replace("</head>", css + "\n</head>", 1).replace("<body>", "<body>\n" + bar, 1)
    open(f, "w").write(s)
PY
grep -q 'src="demo-db.js"' demo/index.html && grep -q 'src="demo-db.js"' demo/estimate.html && ! grep -q 'supabase-js' demo/index.html && echo "demo built"
