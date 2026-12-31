# 只想留下歌聲，怎樣算分得好？

[GitHub Pages](https://liying-c.github.io/sisec-tpflow-explorer/) 顯示 master 已部署的版本。這個專案使用 SiSEC 2018 公開評測分數，讓讀者用同一批歌曲比較人聲分離工具。這是 1151 VIS 期末專案，延伸自 HW2 的連動視圖。

## 從四宮格開始

1. **橫看 50 首歌**。MIX 是每首歌未經分離的原曲，包含人聲和伴奏。看上排的兩項名次，MIX 在避免新增瑕疵排第 1，在去除伴奏卻排第 30。只看一項高分容易誤判。
2. **直看一首歌**。按〈My Own〉，比較 JY3（A）和 TAK1（B）。左欄上圖 B 去除伴奏的分數較高，下圖 A 整體還原的分數較高。換成〈Bulldozer〉四項都是 B 領先，再試〈Heart Peripheral〉。原曲 MIX 始終只作對照。
3. **檢查整體規律**。展開「換一項評分」，看兩個工具逐曲比較的結果。也可以在圖 7 從全部資料選「指標」和「2」，分割後用圖 8 對照四宮格的配對。

TPFlow 在這裡分析已經算好的評測分數。把系統、歌曲、指標一起看，找出在許多系統和歌曲上變化相近的指標。同一群的兩項指標在單首歌上仍可能給出不同答案。

### 為什麼用 2 × 2？

單排也能同時看四張圖。這裡需要兩種相鄰關係，讓同一張圖能參與兩種比較，切換時保留四圖的位置與相同的系統、曲目順序。

| 閱讀任務 | 左欄 | 右欄 |
|---|---|---|
| 上排先比較兩個問題 | 伴奏去得乾淨嗎？（SIR） | 加工產生的怪聲少嗎？（SAR） |
| 往下檢查同群指標 | 整體像原本的人聲嗎？（SDR） | 人聲的左右位置準嗎？（ISR） |

- **上排由設計者選擇**。保留同一個系統的橫列，外框把兩個入門問題放在一起。
- **直欄由資料決定**。用圖 7 的同一個分割 API，指定沿指標切兩群。上表是完整資料的結果。篩選類別後會重新計算，若不能以這兩個入門問題各配一項，就直接列出分群、取消直框。導覽不會改動圖 7 的分割樹。
- **編碼依據**。Week 05 *Marks and Channels* 第 25 頁談對齊、距離與共同尺度，第 31 頁談分組的外框與鄰近性。四張熱圖用一致的格子位置和百分位色階，外框標示當前要一起看的圖。2 × 2 是這兩項任務的設計選擇，講義沒有指定版型。

下方保留原有圖號和進階分析。圖 5 提到首頁，直接跳到該圖可用 `#stage-2`。題目只用分數即可探索，無須播放音檔。

![期末專案截圖](screenshot-final.png)

> 階段 4 的畫面：分割樹沿系統切成 3 群（A、B、C），下方的區塊模式圖並排顯示三群在系統維度上的摘要長條與偏差鬚線。選取的 TAK2 與 MIX 在各圖同步高亮。直接開到這個狀態可用 `?p=03&sel=MIX,TAK2#stage-4`。

### 為什麼從 HW2 走到 TPFlow

TPFlow 論文開頭批評的做法就是 HW2 的做法：多個連動視圖，沒有事先假設時只能手動一片一片切換找模式。下表依設計發展順序列出四個階段。

| 階段 | 做法 | 來源 | 遇到的問題 |
|---|---|---|---|
| 1. HW2 現況 | 連動視圖，一次看一個指標、一個 stem | HW2 | 4 個指標 × 5 個目標 = 20 片要手動切換，看完也記不住 |
| 2. 四圖導覽 | 四個指標的熱圖並排成 small multiples | 課堂第 5 週 Grouping、第 6 週 Eyes beat memory | 肉眼看到的相似性還需要用分群與單曲分數檢查 |
| 3. 單片分群 | 對一片熱圖做階層式分群並重排 | 課堂第 7 週 cluster heatmap | 一次只能處理兩個維度 |
| 4. TPFlow | 所有維度當成張量，自動摘要並建議往哪切 | TPFlow 論文 | 回答前三階段解決不了的問題 |

### 視圖

| 圖 | 階段 | 形式 | 互動 |
|---|---|---|---|
| 圖 1 排行榜、圖 3 曲目熱圖、圖 4 時間線 | 1 | 沿用 HW2 | 同 HW2；圖 3 可依分割樹的分群重排 |
| 圖 2 指標錨點圖 | 1 | 散佈圖，每個系統一個點，標出 MIX 與 oracle | 可換橫軸與縱軸的指標；點選系統 |
| 圖 5 四圖導覽 | 2 | 四張列與欄完全相同的熱圖，顏色為百分位 | 橫看各系統、直看單曲與同群指標，連動原始分數和圖 4 |
| 圖 6 分群熱圖 | 3 | 曲目依階層式分群重排，上方為樹狀圖 | 選擇切成 2 到 5 群 |
| 圖 7 分割樹 | 4 | 每張卡片是一塊子張量，長條為摘要沒解釋到的比例 | 選維度（或自動推薦）與群數後分割、復原；最多選三塊比較 |
| 圖 8 區塊模式圖 | 4 | 每個維度一組長條，選取的區塊並排，鬚線為偏差 | 點選系統與曲目；跳到代表曲 |

HW2 的方法地圖（MDS）與優勢圖（Hasse diagram）不在這條故事線上，收合在階段 1 的最後。

**連結是雙向的**：在分割樹沿曲目切，圖 3 的曲目依分群重排並畫出邊界；在任何圖選取系統或曲目，其他圖同步高亮，分割樹的卡片標出該塊包含幾個選取的系統。

**編碼原則**延續 HW2：色相只代表系統類別，分數只用一組藍色漸層，所以分割樹的偏差用長條長度而不是顏色表示，多個區塊用並排而不是不同顏色區分。

### 方法

階段 2 到 4 固定看人聲，因為只有人聲涵蓋全部 31 個系統（7 個盲分離系統只交了人聲與伴奏）。

**百分位轉換。** TPFlow 處理非負的計數資料，而 dB 分數有負值、四個指標尺度也不同。每個指標各自對「全部系統 × 50 首歌」的分數排名，值為 $(\text{名次} - 0.5)/n$，得到 31 × 50 × 4 = 6,200 格的非負張量。

**rank-one 摘要。** 把張量近似成每個維度一個非負單位向量的外積

$$
\mathcal{X} \approx \lambda \cdot \mathbf{a} \otimes \mathbf{b} \otimes \mathbf{c}
$$

$\mathbf{a}$、$\mathbf{b}$、$\mathbf{c}$ 分別是系統、曲目、指標維度的向量，用交替最小平方法求解。誤差是殘差平方和，除以總平方和就是「摘要沒解釋到的比例」。

**分割**（論文第 3.2 節）。對要切的維度：先做連續 rank-one 分解取前 3 組向量（第 1 組非負，之後對殘差再分解），該維度上每個元素得到一個 3 維特徵，用 k-means 分成 k 群，每群各自重做 rank-one 摘要。「自動推薦」對三個維度都試切，選分割後總誤差最小的。

**偏差**（論文第 4.2.3 節）。每個元素所有格子的「原始 − 重建」取第一、第二、第三四分位，畫成長條上的鬚線。

**與論文不同之處。** 偏差用絕對差而非相對差（百分位接近 0 時相對差會失真）；分群特徵乘上各組的強度 $\lambda$；k-means 用確定性的初始化（farthest-first），重新整理後結果相同；樹節點的大小不代表數值總和；沒有實作 OPTICS、地圖與流向圖。

### 目前的發現

以下為人聲、全部 31 個系統。

| 做法 | 結果 |
|---|---|
| 整塊資料只用一組摘要 | 8.1% 沒解釋到 |
| 沿指標切 2 群 | SDR 和 SIR 一群、SAR 和 ISR 一群，誤差降 36% |
| 沿系統切 3 群 | 誤差降 34%：強的 15 個、弱的 13 個，另有一小群 MIX、HPLP、REP1 |
| 沿曲目切 3 群 | 誤差只降 9%：較易 27 首、較難 21 首、兩首沒有人聲的純演奏曲 |

- **結構在系統和指標，不在歌曲。** 50 首歌主要是由難到易的連續變化，沒有明顯的類型。
- **同群不表示處理方式相同**。MIX、HPLP、REP1 的評分模式被分在一起，但 ISR 名次分別是 29、1、6。不能從分群推論另兩個系統也保留了原始混音。
- **同群也可能換人領先**。只比較 JY3 和 TAK1，50 首裡 SIR 與 SAR 有 17 首領先者不同。左欄 SIR 與 SDR 有 11 首，右欄 SAR 與 ISR 有 16 首。這些數字描述這兩個工具的逐曲比較，並非分群的計算依據。
- **指標可以這樣理解**：MIX 的 SAR 排第 1、SIR 排第 30，說明 SAR 量的是加工造成的瑕疵、SIR 量的是其他聲音漏進來多少；有 6 個系統的人聲 SDR 比 MIX 還低。MIX 的 ISR 排第 29，原因尚待釐清。
- **自動推薦有偏誤**：它永遠選指標維度，因為指標只有 4 個，切開後每一群各自擁有一整組系統和曲目的向量，自由度增加最多。頁面列出三個維度各自的降幅讓使用者判斷。

### 程式架構

張量分解、分群和評分彙整由 Python 後端負責。Vue 管理畫面與互動，使用現有回傳值顯示名次、逐曲比較與分群結果。

```
瀏覽器（Vue 3 + D3，GitHub Pages）  ──  /api/*  ──▶  FastAPI（backend/sisec，Heroku）
        只保存狀態與分割樹的形狀                         無狀態：每次依請求重算
```

後端只依賴 numpy。numpy 當計算機用（陣列、索引、收縮、範數、排序、特徵分解），演算法的每一步都自己寫，對照論文的式子，不呼叫 scipy、scikit-learn 這類現成的實作。

| 檔案 | 內容 |
|---|---|
| `backend/sisec/data.py` | 讀 CSV，把分數整理成一個四維陣列 `scores[系統, 目標, 曲目, 指標]` |
| `backend/sisec/tensor.py` | 百分位轉換、非負 rank-one 分解（ALS）、連續分解、k-means、沿維度分割與推薦 |
| `backend/sisec/partition.py` | 一塊子張量的摘要：未解釋比例、各維度的模型值與偏差四分位、代表元素、再分割 |
| `backend/sisec/stats.py` | 中位數、相關距離、古典 MDS、Wilcoxon signed-rank test |
| `backend/sisec/graph.py` | 優勢圖：兩兩比較、顯著優於的邊、遞移化簡、分層 |
| `backend/sisec/cluster.py` | 階層式分群（average linkage） |
| `backend/sisec/views.py` | 把上面的結果組成各張圖需要的資料（哪些系統可見、依什麼排序、哪一塊張量） |
| `backend/sisec/api.py` | FastAPI 路由：驗證參數、缺值轉成 `null` |
| `src/api.js` | 前端的 API 用戶端；`null` 轉回 `NaN`、丟棄過期的回應 |
| `src/App.vue` | 狀態、網址參數、分割樹的形狀（每個節點記著三個維度的索引清單） |
| `src/guide.js` | 根據後端分群排列指標，從既有分數比較名次和逐曲領先者 |
| `src/components/ScoreMatrix.vue` | 單一指標的熱圖，以獨立圖層標示選取的列、欄與工具 |
| `src/components/*.vue` | 各張圖；圖 2 `MetricAnchor`、圖 5 `SmallMultiples`、圖 6 `ClusterHeatmap`、圖 7 `PartitionTree`、圖 8 `PatternBars` |

| 端點 | 用途 |
|---|---|
| `GET /api/meta` | 系統與曲目的屬性 |
| `POST /api/overview` | 階段 1：一個指標、一個 stem 的排行、分數矩陣、MDS、優勢圖 |
| `POST /api/stage` | 階段 2 到 4：人聲的列與欄、百分位張量、四指標中位數 |
| `POST /api/cluster` | 圖 6 的階層式分群 |
| `POST /api/partition/summary` | 分割樹一個節點的摘要 |
| `POST /api/partition/split` | 把一個節點沿某個維度（或自動推薦）切開 |

網址參數 `p=<維度><群數>`（維度 0 系統、1 曲目、2 指標）還原根節點的第一次分割，例如 `?p=13` 是沿曲目切 3 群。導覽用 `row` 記住橫看的系統，預設 MIX。用 `t` 選曲會切換到直讀，例如 `?t=little-chicago-s-finest-my-own#stage-2`。

`npm run check` 執行前端的 node 測試與後端的 pytest（115 項）。除了合成資料的檢查（rank-one 張量誤差為 0、找回植入的兩群、自動推薦選到植入的維度等），還有 `backend/tests/golden/` 的基準比對：改寫前用原本的 JavaScript 實作在真實資料上輸出結果，Python 版逐項核對分群成員、誤差、優勢圖的邊與 MDS 座標，確保上面「目前的發現」的數字不變。

### 參考資料

- D. Liu, P. Xu, L. Ren. TPFlow: Progressive Partition and Multidimensional Pattern Extraction for Large-Scale Spatio-Temporal Data Analysis. IEEE TVCG 25(1), 2019. <https://ieeexplore.ieee.org/document/8440840>
- 胡臻騏，資料分析與視覺化應用，Week 05 *Marks and Channels*，第 25、31 頁。
- T. Munzner. Visualization Analysis and Design. CRC Press, 2014（課堂講義第 6、7 週）。

---

## 執行

需要 Node.js 與 [uv](https://docs.astral.sh/uv/)（Python 的套件管理工具）。

```bash
npm install
npm run api        # Python 計算後端，http://localhost:8000（第一次會自動安裝 numpy、FastAPI）
npm run dev        # 另開一個終端機：前端開發伺服器，/api 會轉給後端
npm run check      # 前端 node 測試與後端 pytest
npm run build      # 打包前端到 dist/
```

### 部署

- **前端**：推到 master 時由 GitHub Actions 打包並部署到 GitHub Pages。後端網址由 repo 變數 `API_URL` 指定（打包時成為 `VITE_API_URL`）。
- **後端**：Heroku。推到 master 時，若 `backend/`、`public/data/` 或下列啟動檔有變動，同一個 workflow 會在測試通過後自動部署（需要 repo secret `HEROKU_API_KEY`）。repo 根目錄的 `Procfile`、`requirements.txt`、`.python-version` 是給 Heroku 用的。根目錄同時有 `package.json`，所以要明確指定 Python buildpack：

  ```bash
  heroku buildpacks:set heroku/python
  heroku config:set SISEC_ALLOW_ORIGINS=https://liying-c.github.io
  ```

  `requirements.txt` 由 `cd backend && uv export --no-dev --no-hashes --no-emit-project -o ../requirements.txt` 產生，改依賴後要重跑。

資料來源與引用見 `public/data/README.md`。程式碼以 MIT 授權。
