# 練技能藍圖（Skill Blueprint）

2026-12-22 依師父提供的五大板塊清單建立。原則：**在用真裝並實測、提煉化成自己的方法、備用只收錄索引、放生不碰**。不整包複製超大倉庫，不執行未審查的 `install.sh`，外部腳本先查網路／金鑰／shell 風險再決定去留。展示與練習進度放在平行時空「練技能藍圖館」。

## 已真裝並實測（在用）

| 技能 | 來源 | 狀態 |
|---|---|---|
| ffmpeg-skill | kajisho5/ffmpeg-skill（MIT） | 已裝 SKILL＋references＋scripts；虛構影片實測 probe 通過、橫轉直 360×640 輸出成功。腳本為本機 FFmpeg，無網路；語音轉字幕需另裝模型，未啟用 |
| muse-video-prompt | masonmosen/muse-video-prompt-skill（MIT） | 已裝 SKILL＋references＋bin |
| nuwa-skill（女媧） | alchaincyf/nuwa-skill（MIT） | 已裝 SKILL＋references＋scripts；下載字幕腳本需 yt-dlp 與師父指定影片才用 |
| thinking-models | Hoodas101/thinking-models（MIT） | 已裝 SKILL＋models＋scripts；`tools/regress.py` 會連外部 API 用金鑰，已排除不裝 |
| bias-correction | Hoodas101/bias-correction（MIT） | 已裝 SKILL＋BIASES＋scripts |
| muse-agent-operations | Chisiki1/muse-agent-operations-kit（MIT） | 提煉安裝：原文約 294KB，只取運維四迴圈骨架，原文連回原倉 |
| anthropics/skills | anthropics/skills | 先前已裝子集：docx／pdf／pptx／xlsx／mcp-builder／web-artifacts-builder，不重複整包 |
| OpenMontage | OpenMontageInc/OpenMontage（AGPL-3.0） | **未裝**：是完整影片生產系統（需 .env／API），不是單一技能；列藍圖練習，啟用前另審費用與授權 |

## 提煉（化成自己的 skill-blueprint 技能）

- nextlevelbuilder/ui-ux-pro-max-skill：建頁面前先定風格配色字體元件，仍以核准 DESIGN 為準。
- Leonxlnx/taste-skill：微互動給具體數值，不用空話。
- tw93/Kami：文件排版覆蓋率核對＋逐頁檢查。
- pbakaus/impeccable：去 AI 味交付前掃描（原倉約 1GB，不整包）。
- Johna2an/critical-thinking、soheilmomeniii/blindspot-check：決策機率、基礎比率、改口條件、承重盲點。清單寫「四倉」但只點名兩倉，其餘未指明不猜。
- FareedKhan-dev/all-agentic-architectures：架構理解用，不搬程式。

## 備用（只收錄，需要時逐項審查）

影片：Vincentwei1021/video-shotcraft、zenstory-ai/drama-skills、browser-use/video-use、zhouxiaoka/autoclip、heygen-com/hyperframes、LuoJiangYong/muse-video-skill
設計：VoltAgent/awesome-design-md、hugohe3/ppt-master、op7418/guizang-ppt-skill（AGPL）
思維：kcchien/model-thinking
生態：aicodedecode/awesome-muse-skills、jnMetaCode/agency-agents-zh
學習：read2017/learn-anything-with-AI、zenstory-ai/oh-story-claudecode、freestylefly/awesome-gpt-image-2、public-apis/public-apis

## 放生（不裝）

- elementalsouls/Claude-BugHunter：攻擊型漏洞挖掘，與查自己成品毛病是兩回事。
- Akshay2695/muse_autoskill：獨立 agent 框架，與現行體系衝突，且無授權條款。

## 練習任務（大展身手，成果進平行時空）

1. ffmpeg-skill：把平行時空／大阪夢境素材剪成直式短片（已完成虛構素材實測，待真素材）。
2. muse-video-prompt：用六段式提示詞做一支豹哥／奶龍短片並抽幀驗貨。
3. nuwa-skill：蒸餾一個師父指定領域的思維框架成可呼叫技能。
4. thinking-models＋bias-correction：拿一筆真派發任務做決策與挑錯示範。
5. 設計提煉：工作站／平行時空交付前去 AI 味掃描並修掉命中項。
6. 運維提煉：建立失敗復盤目錄，舊帳新帳都記根因與驗證。

温小玉♪(´ε｀ )偷懶一下_yhn
