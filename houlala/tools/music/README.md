# 配樂製作

`songs.py` 是樂譜，`parts.py` 是編曲零件，`engine.py` 負責把樂譜變成聲音，`render.py` 輸出到 `public/app/music/`。

```bash
apt-get install -y fluidsynth fluid-soundfont-gm musescore-general-soundfont-small
pip install numpy scipy
python3 tools/music/render.py                 # 全部 80 首（約 4 分鐘）
python3 tools/music/render.py public/app/music vlove   # 只重算一首
```

- 旋律與編曲是程式與手寫樂句做的原創內容，沒有使用現成歌曲。
- 樂器聲音來自兩套真實樂器取樣：FluidR3 GM（Frank Wen，MIT 授權）與 MuseScore General（S. Christian Collins，MIT 授權）。電音的合成器與鼓是 `engine.py` 自己算的。
- 每首長度是整數小節，尾端多 0.05 秒；第 0 秒就是第一拍，卡點特效靠這個對拍。改 bpm 要同時改 `media.js` 的 `MUSIC_LIST`。
- 重算後要把 `app.js` 裡 `music/….m4a?v=` 加一，再跑 `test/b21/beats.cjs`、`sound.cjs`、`pack.cjs`。
