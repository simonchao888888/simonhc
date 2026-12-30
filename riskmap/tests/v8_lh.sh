#!/usr/bin/env bash
# V8 Lighthouse（實驗室數據，不是真實使用者的 Core Web Vitals）：手機與桌面各跑 7 頁，印出分數、LCP、CLS、TBT（TBT 不是 INP）。
# 用法：LH=<lighthouse 指令> CHROME_PATH=<瀏覽器> bash tests/v8_lh.sh <網址> <輸出資料夾>
set -uo pipefail
B=$1; O=$2; LH=${LH:-npx lighthouse}; mkdir -p "$O"
EV=$(curl -s "${B}events/" | grep -o 'href="\.\./event/[^"]*"' | head -1 | sed 's/href="\.\.\///;s/"//')
for P in "" map/ events/ statistics/ legal/ city/new-taipei/ "$EV"; do N=$(echo "${P:-home}" | tr '/' '-' | cut -c1-24)
  F="--disable-gpu"; [ "$P" = map/ ] && F="--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist"   # 地圖頁要有 WebGL，不然量到的是「不支援」的提示
  for M in mobile desktop; do X=""; [ $M = desktop ] && X="--preset=desktop"
    $LH "$B$P" $X --quiet --output=json --output-path="$O/lh-$M-$N.json" --chrome-flags="--headless=new --no-sandbox $F" --only-categories=performance,accessibility,best-practices,seo >/dev/null 2>"$O/lh-$M-$N.err" || echo "失敗 $M $N $(tail -1 "$O/lh-$M-$N.err")"
  done; done
node -e '
const fs=require("fs"),d=process.argv[1],R=[];for(const f of fs.readdirSync(d).filter(x=>/^lh-.*json$/.test(x)).sort()){const j=JSON.parse(fs.readFileSync(d+"/"+f)),c=j.categories,a=j.audits,s=k=>c[k]&&c[k].score!==null?Math.round(c[k].score*100):"—",v=k=>a[k]&&a[k].numericValue;R.push({page:f.slice(3,-5),perf:s("performance"),a11y:s("accessibility"),bp:s("best-practices"),seo:s("seo"),LCP:+(v("largest-contentful-paint")/1000).toFixed(2),CLS:+(v("cumulative-layout-shift")||0).toFixed(3),TBT:Math.round(v("total-blocking-time")),FCP:+(v("first-contentful-paint")/1000).toFixed(2),fail:Object.values(c).filter(x=>x.id!=="performance").flatMap(x=>x.auditRefs.filter(r=>r.weight&&a[r.id].score!==null&&a[r.id].score<1).map(r=>r.id)).join(",")})}console.table(R);fs.writeFileSync(d+"/lh-summary.json",JSON.stringify(R,null,1));' "$O"
