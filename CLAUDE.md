# MoneyMaster 記帳 APP — 專案說明

## 目前狀態（115/12/30 更新）
**待試用**：v5.150 點進拆單先顯示設定頁（在開發分支，未部署）；線上為 v5.149，使用者確認手機可正常顯示
**待討論**：分帳選項名稱是否改成和拆單一致（我的／平分／代購／對方付）
**做到哪**：v5.142～v5.149 已合併 main 並部署：分類刪除可整批移轉、拆單重做、分帳對象排序、記帳選單換步驟回第 1 頁、切成收入／轉帳時清除分帳設定、三方代墊重做、分帳選單拿掉多人分帳。舊 repo 已改名 `money-master-archive` 並轉私有，本 repo 沒有舊歷史，網址不變
**下一步**：使用者在電腦重新 clone 並啟用個資檢查；第一次執行 `deploy.bat` 時核對畫面（v5.141 改過，尚未在 Windows 實測）
**等待**：使用者自行刪除 Apps Script 的 `discoverCardRewards` 觸發條件；`deploy.bat` 成功部署一次後，再決定是否刪除封存 repo
**紀錄位置**：歷史版本紀錄、角色卡、走查報告只在封存 repo，本 repo 不放 `docs/`；分支與部署位置以 git 為準

## 隱私（本 repo 是公開的）
- 文件、commit 訊息、測試資料**不寫**使用者的真實金額、銀行／卡別、消費品項、聯絡人、個人路徑、email、GAS 網址、密碼、API Key
- 記錄問題時只寫「現象＋根因」，數字改用假資料（例：1,000 元）
- **推送前自動檢查**：`.githooks/pre-push` 會跑 `privacy_check.js`，命中就中止。只有確認是假資料才可加進 `privacy_allow.txt`；**不得用 `--no-verify` 略過**
- 程式抓不到人名、生活描述、沒寫幣別的小金額，文件差異仍要人工看過
- 絕對不要把舊的專案資料夾或封存 repo 的歷史推到這裡

## 開工檢查（每個 session 第一步，先於讀狀態）
> 目的：防「工作目錄的 index.html 漂移回舊版」被誤改／誤部署（見 LESSONS 115/07/04）。

0. **啟用個資檢查**（每次重新 clone 都要做）：`git config core.hooksPath .githooks`
1. **對齊 HEAD**：跑 `git status --short`；若 `index.html` 顯示 `M` 但你沒動它 → 先 `git diff --stat index.html` 查清楚，**別在漂移的舊檔上疊功能**。
2. **版本指紋快篩**（不一致即漂移）：
   - `grep -o "money-master-v[0-9.]*" sw.js` 應等於 index.html 的 `APP_VERSION`（verify_build.js 會檢查）
   - `grep -c "html.dark" index.html` 應為 `0`（深色模式已定案移除）
   - `grep -cE "isDarkMode|toggleTheme" index.html` 應為 `0`
3. 有疑慮先回報，**不自行從備份／暫存複製 index.html 回來**。
4. 部署一律走 `deploy.bat`（內建 verify_build + 死碼防呆 `findstr html.dark/toggleTheme`，命中即中止）。

## 基本資訊
- **檔案**：`index.html`（單一檔案，約 11,600 行，讀取時用 offset＋limit）
- **開啟方式**：瀏覽器直接開啟，無需伺服器
- **設計風格**：無印良品 Muji 極簡風（全淺色 6 主題，已無深色模式）
- **語言**：繁體中文介面

## 技術棧
| 技術 | 版本 | 用途 |
|------|------|------|
| React | 18 (UMD CDN) | UI 框架 |
| Babel Standalone | 7.26.4 CDN | 瀏覽器編譯 JSX；v5.139 起只在沒有編譯快取時才載入 |
| Tailwind CSS | CDN | 樣式 |

**全域 React hooks 解構（搜尋 `= React;`）：**
```js
const { useState, useMemo, useEffect, useRef, useCallback } = React;
```
> ⚠️ 新增 hook 使用前必須先加入此解構，否則頁面崩潰。

**啟動流程（v5.139）**：`<script type="text/babel">` 不再由 Babel 自動執行，改由檔尾啟動程式處理——IndexedDB `mm_compile_cache` 內的原始碼與目前逐字相同就直接執行，否則載入 Babel 重新編譯並覆蓋快取。
> ⚠️ 主程式是非同步啟動，執行時 `DOMContentLoaded`／`load` 可能已過，**不可只靠監聽這兩個事件**。
> ⚠️ 換 Babel 版本要同步改三處：index.html 的 `BABEL_URL`、sw.js 的 `ASSETS_TO_CACHE` 與 `LIBRARY_URLS`，網址須逐字相同（含結尾斜線）。

## 檔案結構（由上至下）
```
<style>              自訂 CSS（muji-card、動畫、6 套主題覆寫）
<script babel>
  工具函式           formatMoney, getLocalDateString, crypto.randomUUID fallback
                     getYearMonth, formatDateLabel, getLast6Months
  Icon 元件          SVG path 圖示系統（iconKey 對應）
  Btn 元件           variant: primary / ghost / danger
  ErrorBoundary      class component，包裹整個 app
  DataProvider       ★ 全局 Context，所有 state + handlers（含 calcPMT）
  TransactionCard    React.memo，支援左滑刪除、右滑編輯、長按複製
  UndoToast          刪除復原提示（5 秒）
  SavingsGoalDetailView  儲蓄目標詳情頁（連結交易、年月篩選）
  SavingsGoalManager     儲蓄目標 CRUD
  ProjectManager         專案/事件記帳 CRUD（+ ProjectDetailView 明細統計）
  RefundModal            退款/作廢 Modal（全域，openRefund 觸發）
  CustomTagManager       自訂標籤 CRUD
  SplitContactManager    分帳對象 CRUD＋排序（第一位＝記帳與拆單的預設對象，v5.144；設定頁入口，v5.31 新增；v5.32 起為唯一入口，SplitManager 內建管理 Modal 已移除）
  DebtManager            借還款追蹤（對象清單/詳情/DebtEntryModal，在 AssetsView 前）
  ReceiptSplitPanel  收據拆單（記帳視窗第四個分頁，僅新增交易時顯示；以 splitView 旗標提前 return，刻意不新增 type 值）
                     存檔走 handleSaveReceiptSplit（一次 set，勿改成迴圈連呼 handleSaveTransaction，會因閉包讀舊 state 互相覆蓋）
                     v5.144 起打金額後點「我的／平分／代某人」歸類，同歸屬＋同分類累加成一行＝一筆交易，由 buildTxList 換算成既有 payer；
                     畫面摘要與存檔共用 buildTxList＋calcSplitReconciliation，勿另寫公式；合計須等於總額才能存檔（已定案，勿自動補差額）
                     v5.145 版面：「算誰的」在數字鍵旁、右下角存檔、設定為獨立整頁；改版面須同時測 390×600 與 390×844，確認按鈕沒被遮住
                     v5.150 起點進拆單先顯示設定頁（誰付錢、扣款帳戶、和誰平分），按「下一步」才打總額
                     對方付時，對方自己的東西不建立交易；拆單不產生多人分帳（payer:'multi'）；不支援外幣、分期
  TriPartyModal      三方代墊（分帳頁入口；v5.148 改版：分攤對象預設清單第一位、代墊人自己選、可選日期與子分類）
                     計算機鍵盤與拆單共用 CalcKeys／nextCalcBuffer／evalCalcAmount；結果文字用 calcSplitReconciliation 算，勿另寫公式
  TransactionModal   記帳 Modal（複雜多步驟元件，勿拆分）
  QuickAddSheet      快速記帳扇形選單
  AccountModal       帳戶新增/編輯（含貸款類型表單）
  CategoryManager    分類管理（含子分類、圖示、顏色、預算；刪除使用中的分類／子分類走 handleMergeAndDeleteCategory(from, to) 整批移轉，v5.142）
  ReportsView        財務報表（2 Tab：損益表/資產負債表，v5.98 起改名並合併，內部 state 值仍為 'monthly'/'health'；
                     損益表內含月/年切換，月模式=原收支報表月報+原財務中心損益表卡片合併，版面比照資產負債表的
                     hero+分層卡片視覺語言重新設計，另含現金流預測完整卡（當月才顯示）；資產負債表=時點快照，
                     v5.75 起取代原財務體檢+標籤統計）
  CashflowView       現金流預測（30/60 天週期投影，v5.98 起改由 ReportsView 損益表 Tab 入口開啟，非 AssetsView）
  AccountDetailView  帳戶明細（年月篩選交易清單；銀行/信用卡帳戶 header 有「對帳」入口）
  ReconcileView      信用卡/銀行帳戶手動勾稽對帳（AccountDetailView 入口，v5.29；v5.96 起信用卡模式新增外幣交易列「填入台幣實扣額」快捷核銷）
  HomeView           首頁（主交易清單）
  AssetsView         資產頁（帳戶、貸款、儲蓄目標、預算概覽）
  SettingsView       設定頁
  MainLayout         路由控制 + Modal 管理
  MoneyMasterApp     根元件（被 ErrorBoundary 包裹）
```

## DataContext
匯出項目以程式為準：搜尋 `const value = {`。不易從名稱看懂的：
- `openRefund(tx)`：開啟全域 RefundModal；`handleRevertSettleBatch(batchId)`：一鍵反結算
- `backupError`／`lastSyncTime`：雲端備份最近一次失敗原因／最近一次與雲端一致的時間
- `showConfirm(標題, 內容, 確認動作, 取消動作)`：確認動作內若要再 `showAlert`，需包 `setTimeout(..., 0)`，否則會被一起關掉

## localStorage Keys
```
mm_transactions    mm_accounts       mm_categories
mm_templates       mm_recurring      mm_cloud_settings
mm_last_sync_time  mm_theme          mm_privacy
mm_savings_goals   mm_custom_tags    mm_nw_history
mm_split_contacts  mm_debts          mm_projects
mm_custom_fx_currencies（使用者自訂外幣幣別）
mm_fx_rates（本機-only 匯率快取，不進備份）  mm_sim_goal（本機-only 模擬參數）
mm_onboarding_seen（本機-only，開機歡迎導覽是否已看過，不進備份/不需要跨裝置同步）
mm_added_partner_contact（本機-only，v5.53 一次性遷移 flag，是否已幫既有使用者補過「伴侶」分帳對象）
mm_quick_amounts（快速記帳常用金額）
mm_settle_batches（分帳結算批次歷史，v5.96，供 SplitManager 歷史抽屜/一鍵反結算使用）
mm_numpad_side（本機-only，v5.118，單手數字鍵盤靠左/右偏好）
mm_dismissed_bill_reminders（本機-only，v5.109，首頁帳單到期提醒彈窗「不再提醒本期」記錄，鍵為 accountId→到期日字串）
```

## 資料結構
```js
// Transaction
{
  id, date, type,           // type: 'expense' | 'income' | 'transfer'
  amount, accountId, categoryId, note,
  tags[],                   // 系統標籤 + 自訂標籤
  payer,                    // 分帳模式: 'none'|'me'|'other'|'advance'|'multi'
  splitMyShare,             // 分帳時我的份額（結清後由 SplitManager 設定；payer:'multi' 建立當下即算好 = amount − Σ splitDetails[].amountDue）
  splitDetails,             // 多人分帳明細（optional，v5.30，僅 payer:'multi'）：[{id,name,amountDue,amountCollected,settled}]，SplitManager 攤平成每人一虛擬列各自獨立收款/結清，不支援退款/分期
                            // 編輯交易時 TransactionModal 的 renderMultiSplitEditor 會鎖定已有 amountCollected>0 或 settled 的列（disabled + 移除跳警示），避免破壞 entryId 對應（v5.33）
  groupId,                  // 三方代墊配對 id（optional，TriPartyModal 建立）：同一個 groupId 連結兩筆交易——
                            // tx1（#應付／payer:'other'，純債務追蹤，splitMyShare 恆為 0）與 tx2（#分帳／payer:'me'，splitMyShare
                            // 為自訂比例，含「全額負擔」時為 0）。v5.94 起兩筆存檔/編輯已解除強制同步（見下方 originalSplitMyShare
                            // 與 handleSaveTransaction 的 C2 區塊說明），改金額不會互相連動，需各自修正
  targetAccountId,          // 轉帳目標帳戶
  linkedGoalId,             // 連結儲蓄目標（F4，僅收入/轉帳；支出不參與，見 goalDelta）
  goalDirection,            // 轉帳連結目標時的方向（v5.44）：'in'=存入目標（預設/未設定）、'out'=從目標支出；僅 type==='transfer' 有意義
  projectId,                // 連結專案/事件（optional，mm_projects）
  excludeFromBudget,        // 不計入預算（optional，true 時排除於所有預算計算）
  refundedAmount,           // 退款：累計已退金額（optional）；splitMyShare 隨之改寫沖銷統計
  refundTxIds,              // 退款：連動的退款 transfer id 陣列（optional）
  refundFor,                // 退款 transfer 專用：指向被退的原交易 id（optional）
  originalSplitMyShare,     // 退款：首次退款時凍結的「退款前原始份額」（optional，v5.94），供後續部分退款等比例縮放
                            // 與完全復原時精確還原使用；完全復原後會被清除。見下方 calcNetShareAfterRefund 說明
  fxAmount, fxCurrency, fxRate,  // 多幣別（optional，純顯示）：amount 已是換算後 TWD，統計勿讀這三欄
  reconciled, reconciledAt,      // 對帳（optional，v5.29）：ReconcileView 手動勾稽狀態，不影響任何統計/餘額計算
  reconcileCycleStart,           // 對帳手動移期（optional，v5.41，僅信用卡模式）：覆蓋該筆交易在 ReconcileView 的對帳週期分組（信用卡入帳日跟刷卡日不一致時使用），不動 date、不影響任何統計/餘額
  isFixedObligation,             // 固定剛性負擔（optional，v5.95）：僅信用卡分期首期交易與 checkRecurring 自動產生的
                                  // 交易會寫入（從對應 RecurringItem 繼承），供 ReportsView.monthlyReport 的
                                  // billedFixed/pendingFixed 損益表指標使用；一般個人支出不會有這個欄位
  loanPaymentId,                 // 貸款本息拆分（optional，v5.137）：同一期本金轉帳與利息支出的配對 id；有此欄位者編輯金額不回寫週期計畫，已列入 PRESERVE_ON_EDIT_KEYS
  settleBatchId,                 // 結算批次 id（optional，v5.96，僅結算轉帳本身）：對應 mm_settle_batches 裡
                                  // 的一筆批次歷史紀錄，供 SplitManager 歷史抽屜定位/一鍵反結算；手動刪除此筆
                                  // 交易時 handleDeleteTransaction 會同步移除對應的 settleBatches 紀錄
  receiptId,                     // 收據拆單（optional，v5.124）：同一張收據拆成多個分類時，各筆共用的標記（'rcp_'+id），
                                  // 純標記，不參與任何統計/餘額；由 ReceiptSplitPanel 寫入、已列入 PRESERVE_ON_EDIT_KEYS，編輯單筆不會遺失
  fxLocked,                      // 外幣交易「預估→出帳鎖定覆蓋」（optional，v5.96）：true 時 TransactionModal 的
                                  // fx 自動換算 useEffect 不會用 fxAmount*fxRate 覆寫 amount，通常是 ReconcileView
                                  // 核銷台幣實扣額後寫入；使用者可在記帳畫面手動切換鎖定狀態
  createdAt
}

// Account
{
  id, name, type, balance, color, sortOrder,
  // type: 'cash' | 'bank' | 'stock' | 'liability' | 'loan'
  // stock：balance 代表「累積投入成本」（成本制，不含市值損益）
  dueDay, billDay, limit,           // liability 用
  loanAmount, interestRate,         // loan 用
  termMonths, monthlyPayment,
  payAccountId, loanStartDate,
  paidMonths, recurringId,          // 連結的週期轉帳 ID
  minBalanceAlert,                  // cash/bank 用，最低保留金額（選填，預設 null；低於時 AssetsView 警示）
  lastRepaidBillPeriod              // liability 用（v5.73，選填）：最近一次繳費涵蓋本期已出帳金額時，
                                     // 記錄本期結帳日字串（getPrevBillDate(acc,0) 的回傳值），供 getDueWarning
                                     // 判斷「這期到底繳過沒」——純看 balance/日期算不出來，balance 隨時可能因
                                     // 下期新刷卡又變回負數；只能透過 setAccounts 原始 setter 寫入（勿用
                                     // handleSaveAccount，那個 handler 會拿 balance 差額自動建 #調整 交易）
}

// Category
{ id, name, iconKey, color, budget, subCategories[] }

// SavingsGoal
{ id, name, targetAmount, currentAmount, color, deadline }

// DebtEntry（mm_debts，借還款追蹤流水帳）
{
  id, contact,              // contact: splitContacts 名字字串
  kind,                     // 'lend'借出 | 'borrow'借入 | 'collect'對方還我 | 'repay'我還對方
  amount, date, note,
  accountId,                // null = 不影響帳戶（純追蹤）
  txId,                     // 有 accountId 時連動產生的 transfer 交易 id（經虛擬帳戶 external_debt）
  createdAt
}
// 對象淨額 = Σ(amount × sign)，sign: lend+1 collect-1 borrow-1 repay+1
// > 0 應收（他欠我）；< 0 應付（我欠他）；連動 transfer 帶 tags ['#借貸']、categoryId 'reimbursement'
// 不計入 assetSummary 淨資產；刪除 entry 會回滾連動 transfer 與餘額

// Project（mm_projects，專案/事件記帳）
{ id, name, color, budget, startDate, endDate, archived, createdAt }
// 交易掛 projectId 歸屬專案（比照 linkedGoalId，但全類型適用）；刪除專案時清空相關交易 projectId
// ProjectDetailView 統計沿用份額慣例（splitMyShare、排除 #代購）

// 退款/作廢（附著在原 Transaction 上，無獨立 key）
// 原交易新增：refundedAmount（累計已退）、refundTxIds[]（連動退款 transfer id）
//   splitMyShare 改寫為 amount − refundedAmount（統計自動沖銷）；tags 加 #退款（全額作廢再加 #作廢）
// 退款 transfer：type transfer、categoryId reimbursement、tags ['#退款']、
//   accountId 'external_refund' → targetAccountId 原帳戶、refundFor 原txId
//   ⚠️ v5.112 修正：只有 affectsBalance=(orig.payer!=='other' && !orig.groupId) 時才會真的產生這筆
//   transfer 並異動帳戶；他墊/三方代墊的原交易建立時本就沒扣真實帳戶，退款時無論 RefundModal 傳入什麼
//   accountId 都會被 handleRefundTransaction 忽略、強制走純沖銷路徑（否則會把錢無中生有灌進真實帳戶）
// 刪除退款 transfer → restoreOriginalFromRefund 還原原交易沖銷狀態
// openRefund 對 tx.splitDetails 存在的多人分帳交易會 showAlert 擋下（v1 不支援多人分帳+退款）

// 分帳收款/結算連動還原（附著在 transfer 交易上，供刪除時還原原分帳交易）
// collectRestore: { id, tags, splitMyShare, collectedAmount }（分次收款 handlePartialCollect 產生的 transfer 專用）
//   → 刪除該 transfer 時 restoreOriginalFromCollect 把原分帳交易還原回收款前的狀態
//   多人分帳虛擬列專用：改成 { id:來源交易id, entryId, prevEntry:{amountDue,amountCollected,settled} }
//   → restoreOriginalFromCollect 偵測到 entryId 時只還原 splitDetails 裡對應那一個人的 entry，交易本身其他欄位不動
// bulkSettleRestore: [{ id, tags, splitMyShare, collectedAmount }, ...]（全選結算 handleConfirmSettle 產生的 transfer 專用）
//   → 刪除該 transfer 時 restoreOriginalFromBulkSettle 逐筆還原所有受影響的原分帳交易（同樣支援上述 entryId 精準還原）
// 刪除 #借貸 transfer → unlinkDebtEntryFromTx 解除對應 debts[] 的 accountId/txId（設回 null，保留追蹤紀錄本身）
// F9 Undo（handleUndoDelete）改用完整快照還原：lastDeletedTx 同時存 transactionsSnapshot/debtsSnapshot/
//   settleBatchesSnapshot，確保上述所有連動還原（含退款、結算批次歷史）在「刪除→復原」後也一併正確復原，
//   不會停在已還原狀態

// SettleBatch（mm_settle_batches，分帳結算批次歷史，v5.96）—— 獨立於結算轉帳本身的輕量歷史紀錄，
// 供 SplitManager「歷史」抽屜顯示與一鍵反結算，不是結算流程的必要資料（結算轉帳自己的 bulkSettleRestore
// 才是真正的還原依據），純粹是方便使用者回頭查/一鍵撤銷的 UI 輔助層
{
  id,            // = 結算轉帳的 settleBatchId
  settleTxId,    // 對應結算轉帳（mm_transactions 裡 type:'transfer' 的那一筆）的 id
  contact,       // 結算對象（splitContacts 名字字串）
  date, createdAt,
  finalAmount,   // 簽名金額：正＝我收款，負＝我付款
  mode,          // 'half'(智慧AA) | 'full'(全額) | 'custom'(自訂金額)
  targetAccountId,
  itemCount,     // 本批次涵蓋的分帳項目筆數
  itemsPreview   // [{name, amount}, ...] 輕量摘要，不存整份交易物件，避免歷史越疊越肥大
}
// handleRevertSettleBatch(batchId)：找不到對應結算轉帳（代表已被手動從交易列表刪除過，當時就已經
// 正確還原並清過這筆歷史）時，只清除孤兒歷史紀錄、絕不重複回滾；找得到則重用 restoreOriginalFromBulkSettle
// 還原原分帳交易狀態、依轉帳方向回滾帳戶餘額、移除結算轉帳本身
// 手動從交易列表刪除帶 settleBatchId 的結算轉帳時，handleDeleteTransaction 同步移除對應的 settleBatches 紀錄

// 多人分帳 SplitManager 攤平（flattenSplitItems，只在記憶體中，不動底層 transactions）
// #多人分帳 交易依 splitDetails 展開成每人一虛擬列：
//   { id:`multi::${txId}::${entryId}`, __virtual:true, sourceTxId, entryId, tags:['#分帳'], amount:entryAmountDue,
//     collectedAmount:entryAmountCollected, date/categoryId/note 沿用來源交易, payerName:entry.name }
// duck-typing 冒充 #分帳 讓 netAmount/suggestedHalfAmount/清單渲染沿用既有邏輯；expectedCollectible 對 __virtual 直接回傳 amount（不再打折）
// 已結清（entry.settled）的人自動從清單消失，其他人的 entry 不受影響（每人獨立追蹤/結清）

// RecurringItem（週期帳單）
{
  id, name, type, amount, day, accountId, targetAccountId,
  categoryId, active, startDate, totalPeriods, executedPeriods,
  lastGeneratedMonth, interest, lastPeriodAmount,
  isRecurringAnnual,        // 常態續繳：到期後自動續約（選填，預設 false）
  renewalPeriods,           // 續約後的期數（選填，預設 12）
  isFixedObligation         // 固定剛性負擔，如房租/保費/必要合約（v5.95，選填，RecurringManager 新增預設 true；
                             // checkRecurring 的 newTx／handleCheckRecurringRenewal 的續約項目皆會傳遞到交易層）
}
```

## 標籤系統
**系統標籤**（功能性，TransactionModal 自動處理）：唯一清單為 module 級常數 `SYSTEM_TAGS`（v5.139），記帳視窗、自訂標籤頁、分帳管理共用，新增時只改這一處

**`#借貸`**：借還款追蹤連動的 transfer 交易識別用，由 handleSaveDebtEntry 產生，**不在** TransactionModal 的 SYSTEM_TAGS 清單（勿加入）。

**`#退款` / `#作廢`**：退貨沖銷用。`#退款` 標記已退款的原交易與連動 transfer；`#作廢` 為整筆作廢（列表灰階刪除線）。兩者**已加入** TransactionModal 的 SYSTEM_TAGS（避免被當成可刪的自訂標籤、編輯時遺失）。

**`#多人分帳`**（v5.30）：`payer:'multi'` 交易識別用，供 `SplitManager.splitItems` 篩選辨識、與真實 `#分帳/#應付/#代購` 區分。**已加入** TransactionModal 的 SYSTEM_TAGS、CustomTagManager 的系統標籤清單、ReportsView 標籤統計的排除清單（三處，避免被誤判為自訂標籤或污染統計）。

**自訂標籤**：使用者在 CustomTagManager 建立，記帳時可在 TransactionModal 點擊切換（extraTags state）。

SplitManager 分帳卡片：系統標籤以功能徽章顯示，非系統自訂標籤以藍色 badge 額外顯示。

## 頁面功能總覽

### HomeView（首頁）
- 本月收支總覽（依目前選月份）
- 全文搜尋（備註、分類、帳戶名、標籤、金額）
- 進階篩選（金額範圍、分類）
- 交易清單 / 日曆 / 圓餅圖 三種 viewMode
- 分頁載入（每次 20 筆）
- **財務中心入口**（v5.75 起；原「N3 財務報表」展開卡已移除）：點「財務中心」按鈕直接跳轉進 `ReportsView` 並落在財務中心 Tab（資產負債表＋損益表），不再是首頁內嵌展開卡

### ReportsView（財務報表）— 2 個 Tab（v5.98 起改名並合併內容；首頁「財務報表」按鈕直達資產負債表 Tab，或從任一 Tab 手動切換）
| Tab | 功能 |
|-----|------|
| 損益表（v5.98 改名，原「收支報表」；合併原「財務中心」損益表卡片內容；v5.100 二次調整） | Tab 內用「月／年」切換（`periodMode` state，預設「月」，純同頁切換不跳頁）：月＝合併後內容，版面比照資產負債表的 hero+分層卡片視覺語言——淨結餘 hero（大字+副標總收入/總支出）→總收入/總支出（含日常/專案子項）並排卡→消費筆數/日均支出/儲蓄率小字列→固定義務卡（含已入帳/本月待扣子項）→本月剩餘額度強調卡（v5.100 起副標改「淨結餤－本月待扣」，不再顯示可支配所得/彈性支出）→**進階數據**折疊卡（v5.100 起新增 `showAdvancedStats` 可折疊、預設收合；展開後內容＝收入差異/淨資產月增減/平均每筆/最大單筆）→與前月比較卡→支出分類（與上月比較）卡→現金流預測完整卡（僅瀏覽當月時顯示，點擊導覽進 `CashflowView`）→分享此報表；年＝全年收支/儲蓄率/最高最低支出月/年比年/分類排行前 10（這次未調整，維持 v5.77 原樣）|
| 資產負債表（v5.98 改名，原「財務中心」，只保留資產負債表部分；v5.103 新增末尾圖表） | 時點快照：帳面總資產拆現金存款/證券、帳面總負債拆信用卡/貸款/過渡暫收、雙向代墊調和可展開明細帳、未出帳分期負債、借還款（未結清）、實質淨資產 hero、**淨資產趨勢圖**（v5.103 新增，重用 F10 `netWorthHistory` 資料——快照本身已 `.slice(-12)` 只保留最近一年，不足 2 筆快照時改顯示診斷文字；v5.106 起改用不依賴 Recharts 的手繪 SVG `NetWorthTrendChart` 共用元件繪製；**v5.107 起這是這張圖唯一存在的地方**（`AssetsView` 原本重複的那張已移除），並補上首/尾/最高/最低四個關鍵點的大略金額標籤，詳見下方 v5.107 條目）。帳面數字重用 `computeAssetSummary`（與 AssetsView 頂部總資產/總負債/淨值同一份計算）；代墊調和重用 `calcSplitReconciliation`（與 SplitManager 同一套判斷邏輯，掃描全部聯絡人）。原本掛在這個 Tab 最後面的損益表卡片已於 v5.98 整段移除、併入「損益表」Tab |

> ⚠️ `tab` 這個 `useState` 的內部值仍是 `'monthly'`／`'health'`（v5.98 只改按鈕顯示文字，刻意不改內部值，避免動到 `HomeView.onOpenFinancialCenter` 等既有呼叫處傳入的 `initialTab='health'`）。v5.75 起原「財務體檢」（近6月收支/儲蓄率趨勢＋淨資產成長分＋健康分數＋淨資產模擬器）與「標籤統計」兩個 Tab 已整段移除（經 `AskUserQuestion` 確認），內容不會再出現在任何地方；`mm_sim_goal` 這個 key 已不再被寫入，只保留在「重置資料」清除清單裡做既有使用者的殘留清理。v5.77 起原「月份報表」／「年度報表」兩個獨立 Tab 已合併為單一 Tab（內用月/年切換），`tab` state 的 `'annual'` 這個值已不再使用（不影響既有資料，純 UI 層 state 值域收斂）。

> ⚠️ 曾記載的「StatsView（5 Tab）」元件不存在（陳年殘稿已移除）；本月統計圖表在 HomeView 的 chart viewMode（LocalChartAnalysis）。

### CashflowView（現金流預測）— v5.98 起由 ReportsView 損益表 Tab 入口開啟（`activeTab: 'cashflow'` 子頁，`onBack` 回到 `'reports'`；v5.54~v5.97 曾由 AssetsView 入口開啟，已移除）
- 投影未來 30/60 天週期帳單/分期：鏡射 checkRecurring 語義（active/startDate/totalPeriods/skipUntil/lastGeneratedMonth/lastPeriodAmount/interest/targetDay=min(day,月底)），**只列今天之後**（今天以前開 App 會自動入帳）
- v5.136 起改為「存款水位」：`computeCashRunway` 從現金＋銀行存款合計起算，逐日加減週期收支、轉帳與信用卡應繳，顯示最低存款金額/日期與首次不足日；損益表入口卡共用同一函式。不分帳戶（首頁多帳戶現金流規劃已否決）
- 口徑：刷卡週期支出併入對應帳單、繳款日才扣；週期轉帳繳卡費會沖減應繳；對方墊付不扣；未設繳款日的卡另列提示
- 純唯讀，不產生交易、不動 handler

### AssetsView（資產）
- 帳戶清單分組：現金 / 銀行與數位帳戶 / 投資（成本）/ 信用卡與負債 / **貸款** / 過渡／虛擬帳戶——v5.109 起 6 個分類統一用共用 render helper `renderAccountGroup` 渲染，全部可折疊（原本只有過渡/虛擬帳戶可折疊）；每個分類預設是否收合只在掛載當下算一次：該分類所有帳戶餘額加總絕對值為 0 時預設收合，其餘預設展開。完全沒有該類型帳戶時分類標題仍完全不顯示（經 `AskUserQuestion` 確認維持這個既有行為）
- 帳戶可拖拉排序（isReordering 模式）
- 信用卡帳單 3 天內到期警示 banner（v5.109 起同一份 `getDueWarning` 也供 `MainLayout` 的首頁到期提醒彈窗共用，見下方 MainLayout 條目）
- **貸款卡片**：顯示還款進度條、已還 %、剩餘期數、月付金額
- **借貸往來**區塊：應收/應付彙總 + 前 3 名對象淨額，點擊 → DebtManager（`activeTab: 'debts'` 子頁，不在 MAIN_TABS）
- 儲蓄目標進度條（點擊 → SavingsGoalDetailView 詳情頁）

### SettingsView（設定）
- 分類管理（含子分類、圖示、顏色、預算）
- 週期帳單 / 分期管理
- 儲蓄目標管理
- 專案／事件記帳（點入 ProjectDetailView 看該專案收支/淨額/分類佔比）
- 自訂標籤管理
- 雲端備份 / 還原（GAS Web App）
- 備份檔（JSON）匯出 / 匯入、CSV 匯出
- 清除資料

### SavingsGoalDetailView（儲蓄目標詳情）
- 從 AssetsView 點擊目標卡片進入
- 顯示：目標進度條、年月篩選、連結該目標的交易列表（TransactionCard）

## TransactionCard 手勢
> ⚠️ v5.36 校正：本表過去誤記「長按 600ms 複製」，程式從未實作長按手勢——複製其實是左滑後點選露出的「複製」鈕，非長按觸發。

| 手勢 | 動作 |
|------|------|
| 點擊 | 開啟編輯 Modal |
| 右滑 +80px | 顯示「編輯」按鈕 |
| 左滑 -150px | 顯示「複製／退款（可退款時才有）／刪除」按鈕列，點「複製」即複製為今日新記錄 |

## TransactionModal 步驟流程（支出）
```
Step 1  → 選擇分類（FanMenu）
Step 1.5→ 選擇子分類（若有）
Step 2  → 選擇分帳模式：個人支出 / 我墊分攤 / 對方墊付 / 幫人代購
Step 3  → 選擇扣款帳戶（FanMenu，分帳 me/advance 才有）
Step 4  → 輸入金額 + 備註 + 自訂標籤 + 儲蓄目標連結 + 不計預算切換
```

## 貸款功能（type:'loan'）
- `calcPMT(principal, annualRate, months)` — 等額本息月付公式
- 新增貸款時自動建立 `type:'transfer'` 的 recurringItem（帳戶→貸款）
- 刪除貸款時連動刪除對應 recurringItem
- AccountModal 4-type 選擇器（現金/銀行/信用卡/貸款）
- 貸款帳戶 balance＝−剩餘本金；新增時依「目前剩餘本金」欄位或已還期數試算（`estimateLoanPrincipal`）
- **本息拆分（v5.137）**：`checkRecurring` 對轉入貸款的週期項目用 `splitLoanPayment` 拆成兩筆——本金（transfer，帶 `recurringId`）＋利息（expense，分類 `loan_interest`，不計預算、不帶 `recurringId`），以 `loanPaymentId` 配對、刪除時成對刪除；無息貸款不拆。v5.137 前已入帳的交易不回溯
- 編輯貸款改「目前剩餘本金」會產生 `#調整` 校正交易（不計入收支）

## 雲端備份（GAS Web App）
- POST 必須用 `Content-Type: text/plain`（GAS 不支援 CORS preflight OPTIONS）
- GAS doPost 邏輯：備份用 `payload.action === 'backup'`，還原用 `payload.op === 'restore'`（不一致，勿改）
- **備份欄位唯一清單是 module 級 `BACKUP_FIELDS`**（v5.140），匯出、匯入、雲端備份、雲端還原共用。新增資料類型要改 5 處：DataProvider state、持久化 useEffect、`BACKUP_FIELDS`、`buildBackupData`（含自動備份 effect 的 deps）、SettingsView `handleReset`；改完實測「匯出→全新網址匯入」逐 key 相同
- 還原一律走 `validateBackup` → `writeBackupToStorage`（失敗會退回原狀），不要另外寫 localStorage
- 自動備份的三道防護勿移除：比對雲端期間不上傳、沒有交易不上傳、這台裝置沒同步過不上傳（避免空資料蓋掉雲端唯一備份）
- 更新同步時間一律用 `markSynced`，只改 localStorage 會被持久化 effect 用舊值蓋回

### 換網址（localStorage 綁網址，資料不會自動跟過去）
1. 舊網址：設定 → 匯出備份檔　2. 新網址：設定 → 匯入備份檔，核對筆數與帳戶餘額　3. 確認無誤後才停用舊網址
- GitHub 免費方案的私有 repo 沒有 Pages：**先搬資料，最後才轉私有**
- Vercel 的 Production Branch 設 `gh-pages`（只有 App 檔案），不要用 `main`，否則 docs 會被公開

- **新增「交易級欄位」必檢查 `PRESERVE_ON_EDIT_KEYS`**：只要該欄位**不是由 `TransactionModal` 表單持有**（例如由 `ReconcileView`、`SplitManager`、退款流程寫入），就必須加進 `PRESERVE_ON_EDIT_KEYS`（module 級常數，`FX_SYMBOLS` 附近）。因為 `handleSaveTransaction` 組 `finalTx` 是**整包覆蓋、非合併**，沒列入清單的欄位只要使用者編輯該筆交易就會靜默消失（v5.35 前 `reconciled`/`collectedAmount`/`refundFor`/`collectRestore`/`bulkSettleRestore` 全中）

## CSS 慣例
```css
.muji-card         /* 白底細邊框，隨主題變色 */
.animate-fade-in
.animate-slide-up
.animate-scale-up
.modal-curve-top   /* 底部 Modal 圓角 */
.no-scrollbar      /* 隱藏捲軸 */
```

## 重要注意事項
1. **TransactionModal 勿拆分** — 複雜多步驟元件，任何拆分風險極高
2. **handleSaveTransaction 勿重構** — 涉及帳戶餘額計算，錯誤會造成資料損壞
3. **新增 hook 必須加入全域解構** — 否則頁面崩潰
4. **檔案超大** — 讀取時需用 `offset + limit`
5. **不引入圖表庫** — 圖表用手繪 SVG／CSS（Recharts 因缺 prop-types 從未成功載入，v5.140 移除）
6. **代購不計入統計** — 所有支出統計均排除 `tags.includes('#代購')` 的交易
7. **混合分帳不實作** — 同一筆同時代購+分攤，建議拆成兩筆記錄
8. **分帳統計邏輯** — 所有統計計算使用：`splitMyShare ?? ((payer==='me' || tags.includes('#分帳')) ? amount/2 : amount)`，確保未結清分帳只計個人份額
9. **不計預算交易** — `excludeFromBudget: true` 的交易：月總支出/圓餅圖仍顯示，但排除於所有預算計算（LocalChartAnalysis、MoneyPet、TransactionModal 提示）
10. **多幣別為交易級純顯示** — `amount` 永遠是換算後 TWD；`fxAmount/fxCurrency/fxRate` 僅供顯示，任何統計/餘額勿讀 fx 欄位。外幣金額走內建數字鍵盤（handleNumPad 在 fxCurrency 有值時 AC/back/數字改寫 fxAmountStr，OK 仍讀 amountStr 由同步 effect 維持）；匯率自動抓 open.er-api.com（離線退回快取/手動）
11. **交付流程** — 新功能先交付 index.html 給使用者下載試用，確認後才合併 main + 部署 gh-pages（不自動部署）
12. **多人分帳（`payer:'multi'`）v1 邊界** — v5.149 起不能新增（改用拆單），只有編輯既有多人分帳時才出現選項；查看、編輯、收款、結清的程式都要保留；不支援退款（`openRefund` 會擋）、不支援分期；統計公式（第 8 點）**不需要**額外改動，因為 `splitMyShare` 在建立當下已算好且此後不會漂移（收款/結算只改 `splitDetails` 裡個別 entry，不動交易本身的 `splitMyShare`），第 8 點的既有 fallback 公式本就會直接命中 `splitMyShare !== undefined` 分支
13. **編輯任何交易時，`TransactionModal` 的 `splitMode` 初始化務必涵蓋所有 `payer` 值域**（`'none'|'me'|'other'|'advance'|'multi'`）——v5.33 前漏了 `'multi'`，導致編輯多人分帳交易會靜默清空 `splitDetails`（`handleSaveTransaction` 是整包覆蓋、非合併，任何未被 `onSave` 帶到的欄位都會消失）。日後新增 `payer` 值域時務必同步檢查這個判斷式
14. **新增金額類輸入欄位一律用 `CurrencyInput`（v5.63 起），不要用 `<input type="number">`** — `CurrencyInput`（跟 `Icon`/`Btn` 同區塊定義）對外資料契約與原生 number input 完全一樣（`value`/`onChange` 收送純數字字串），差別只是顯示層會即時套用千分位逗號（`formatWithCommasLive`），呼叫方式 `<CurrencyInput value={x} onChange={setX} .../>`（`onChange` 直接收字串，不用再包一層 `e => setX(e.target.value)`）。日期/期數/百分比利率等非金額數值欄位仍用原生 `<input type="number">`，不要套用 `CurrencyInput`。純顯示（非輸入）的金額一律呼叫 `formatMoney()`，包含 canvas `ctx.fillText` 裡的金額——這裡最容易漏，canvas 沒有 CSS，千分位一定要在組字串時手動呼叫
15. **任何地方需要「總資產/總負債/淨值」或「應收/應付代墊款」，一律呼叫 `computeAssetSummary(accounts)` / `calcSplitReconciliation(transactions)`（v5.75 新增的 module 級純函式），不要另外重寫一份計算** — 這兩個函式正是 `AssetsView` 頂部數字與「財務中心」資產負債表數字之所以能保證分毫不差的原因：兩邊呼叫同一份程式碼，不是各自維護一份公式再靠測試盯著同步。`computeAssetSummary` 定義在 `computeCashflowProjection` 之前（純函式區塊）；`calcSplitReconciliation` 重用 `SplitManager` 既有的 `effectiveAmount`／`expectedCollectible`／全額判斷規則但掃描全部交易（非單一聯絡人 tab），回傳 `{totalReceivable, totalPayable, receivableItems, payableItems}`。`DebtManager`（`mm_debts`）的借還款追蹤不計入這兩個函式，跟既有 `debtSummary`「不計入淨資產」定位一致
16. **`TransactionModal` 編輯模式的原地內嵌卡片選單（v5.76 起）只認 `initialData` 是否存在，不要另外加判斷條件** — Step4 header 的分類/帳戶/轉帳來源/轉帳目的膠囊與分帳方式按鈕，onClick 一律是 `initialData ? toggleExpandedPicker('key') : setStep(N)` 這個固定寫法；`expandedPicker`／`inlinePickStage` 這兩個 state 與 `renderInlineCategoryPicker`／`renderInlineAccountPicker`／`renderInlineSplitPicker` 三個 closure 都只在 `initialData` 為真時才會被實際渲染/使用，新建交易（無 `initialData`）永遠維持原本 `setStep` 跳全螢幕扇形選單的行為。日後如果要幫新建交易流程也做同樣的原地展開（目前刻意不做，經 `AskUserQuestion` 確認非真實痛點），記得這三個 closure 本身沒有寫死排除新建流程，只要在呼叫端也改用 `toggleExpandedPicker` 即可重用，不需要重寫
17. **新增灰階文字一律用 `text-gray-400`／`text-gray-500`（或 `text-[#333]`），避免用 `text-gray-300`** — 6 套顏色主題（t-haze/t-sage/t-blush/t-violet/t-roasted/t-cement）的覆寫規則已統一把 `text-gray-300`／`text-gray-400`／`text-gray-500` 三者都對應到同一個主題深色（v5.95 修正，詳見下方「下一步」條目），但這只解決既有既存的這 30 幾處；往後新增文字如果不小心又用了其他主題色覆寫規則沒涵蓋到的 class（例如之後新增第 7 套主題時忘記一併補 `text-gray-300`），一樣會在換主題後幾乎隱形。新增任何使用主題色覆寫系統管轄的灰階 class 時，記得同步檢查 6 套主題的 CSS 區塊（`<style>` 開頭附近，`html.t-haze`／`html.t-sage` 等）是否都有對應覆寫
18. **測試範圍預設「精準打擊」，不預設跑整套歷史回歸**（v5.95 起定案，經使用者明確要求）——過去每輪習慣在修改/新增功能後，把 `smoke29.js`～目前最新編號的全部歷史 Playwright 測試檔案重新跑一次，確保沒有意外弄壞不相關的舊功能；但這套流程單次要開關無頭瀏覽器十幾到二十次、讀取大量輸出，會消耗大量時間與 token。**新預設做法**：
    - 改動前先用 grep 或人工追蹤，確認這次新增/修改的函式/欄位實際被哪些既有功能呼叫（例如：純新增、沒有任何既有程式碼讀取的新函式/新 state，就完全不需要回歸既有測試）。
    - 只針對這次改動新寫的行為撰寫/執行新測試（例如 `smoke67.js`），不主動重跑整套歷史測試檔案。
    - **例外**：只有改到被大量既有功能共用的核心函式/資料結構時（例如 `handleSaveTransaction`、`checkRecurring`、`computeAssetSummary`、`calcSplitReconciliation`、`PRESERVE_ON_EDIT_KEYS` 這類），才評估是否要額外挑幾支「真的用得到該函式」的既有測試回跑驗證——不是整套 18+ 個檔案都跑，而是鎖定真正可能受影響的那幾支。
    - 這個政策改變不影響既有「刻意還原再復原」的驗證慣例（寫新測試時仍要驗證測試本身有效），純粹是「要不要順便重跑歷史測試」這件事改成預設不跑、有疑慮才跑。
19. **任何新增/修改「會異動帳戶真實餘額」的函式，一律檢查是否需要 `payer!=='other' && !groupId` 這道守衛**（v5.112 稽核發現 `handleRefundTransaction` 漏了這道守衛，退款他墊/三方代墊交易會把錢無中生有灌進一個從未被扣過款的真實帳戶，是目前稽核過的所有 bug 裡後果最嚴重的一個）——他墊(`payer:'other'`)／三方代墊(`groupId`存在) 的支出建立當下**刻意不扣真實帳戶餘額**（純債務追蹤，`accountId` 雖指向一個真實帳戶但從未真的被扣過款），任何之後會再去動這筆交易、可能連動改真實帳戶餘額的函式（退款/作廢、刪除、編輯回滾、分帳結清…）都必須比照 `handleSaveTransaction`（建立/編輯回滾分支）與 `handleDeleteTransaction` 既有的寫法，先判斷 `tx.payer!=='other' && !tx.groupId` 才進行餘額異動，否則會憑空生出或吃掉一筆從未真實存在過的金錢。全域搜尋 `payer !== 'other' &&` 可以列出目前所有已知的守衛位置，新增同類函式時拿來對照。
20. **任何重複出現兩次以上的「信用卡/帳戶金額」計算邏輯，優先抽成共用函式，不要讓同一條規則在多個地方各自重新實作**（v5.112 稽核發現 `openRepayModal` 與 `CashflowView.cardDues` 各自重複一份幾乎相同的「未出帳金額」計算，兩處都漏了跟 `ReconcileView.list` 不一致的排除規則與週期邊界，新增 `calcCardUnbilledAmount` 共用函式統一修正並讓三處從架構上保證同步）——本專案已有多次同類教訓（`getPrevBillDate`／`computeAssetSummary`／`calcSplitReconciliation`／`calcPendingFixedCommitment`／`calcUnbilledInstallments` 皆是因為發現重複計算邏輯漂移才抽出的共用函式），新增類似「同一個數字在多個畫面都需要算一次」的需求時，先搜尋是否已有類似計算、評估能否直接重用或抽出共用函式，而非各自 inline 實作。
21. **財務共用函式（v5.133～v5.138）**：待扣支出 `calcPendingFixedCommitment`、固定轉帳 `calcFixedTransferCommitment`、週期項目我的份額 `recurringPersonalShare`、近 3 個月月均 `calcRecentExpenseStats`（AI 快照與財務安全共用）、緊急預備金與還債負擔比 `calcFinancialSafety`、目標每月應存 `calcGoalPace`、存款水位 `computeCashRunway`。鐵則：**週期項目入帳前後，剩餘額度與剩餘預算必須相同**，改任一函式都要用同一案例比對入帳前與入帳後

## GitHub 部署流程

### 儲存庫資訊
- **Repository**：`https://github.com/hongjiaxuan/money-master`
- **線上網址**：`https://hongjiaxuan.github.io/money-master/`
- **分支**：`main`（開發）、`gh-pages`（部署 Pages 用）
- **GitHub Actions**：帳號已停用，不可使用（workflow 檔已於 v5.140 刪除）

### 每次更新步驟
1. 同步遞增 `sw.js` 的 `CACHE_NAME` 與 `index.html` 的 `APP_VERSION`
2. 執行 `deploy.bat 你的commit訊息`（內建編譯檢查、版本一致檢查、個資檢查、`.nojekyll`、推送 main 與 gh-pages）
3. 驗證：`git show origin/gh-pages:sw.js | grep money-master-v`

### 改版如何生效
index.html 走 Network First，下次開啟 App 就是新版；**不強制重整頁面**（v5.140，避免清掉輸入到一半的內容）。使用者可在設定頁最下方看版本號

### 已知部署問題
- **`.nojekyll` 必須存在**：每次重建 deploy-tmp 目錄時必須執行 `touch .nojekyll`，否則 Jekyll 嘗試解析大型 JSX 失敗，Pages 不更新仍沿用舊版
- GitHub Pages 使用 Fastly CDN，`Cache-Control: max-age=600`（10 分鐘），部署後需等約 30 秒至 2 分鐘
- 無痕模式可排除瀏覽器快取確認是否最新版

### GAS Web App（雲端備份）
- 使用者在自己的 Google 帳號部署，程式碼**不在這個 repo**；Script Properties 需要 `BACKUP_PASSWORD`
- v5.140 起 App 不再使用 `discoverCardRewards`、`get_pending_rewards`、`ack_pending_rewards` 與 `GEMINI_API_KEY`，觸發條件由使用者自行刪除
- GAS 腳本有更動時，提醒使用者：部署 → 管理部署作業 → 新版本
- **v5.71 起**：Drive 上若殘留 `money_master_pending_transactions.json`（自動記帳待審核佇列，已無任何程式碼讀寫），是孤兒檔案，使用者可自行到 Google Drive 手動刪除，非必要
