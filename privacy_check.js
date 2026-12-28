// 個資檢查：推送前擋下真實金額、銀行別、email、個人路徑、金鑰
// 用法：
//   node privacy_check.js                 掃描目前所有受 git 管理的檔案與作者信箱
//   node privacy_check.js --msg "訊息"     同上，並檢查 commit 訊息
//   node privacy_check.js --pre-push      由 .githooks/pre-push 呼叫，掃描即將推送的每一筆 commit
// 確認是假資料才可放行：在 privacy_allow.txt 加一行「檔案路徑|命中文字」
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const git = (...args) => execFileSync('git', ['-c', 'core.quotepath=false', ...args], { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'] });
const ROOT = git('rev-parse', '--show-toplevel').trim();

const BANKS = '台新|富邦|國泰|玉山|中信|中國信託|永豐|聯邦|第一銀|華南|兆豐|合庫|合作金庫|郵局|星展|凱基|元大|將來|樂天|彰銀|彰化銀|土銀|土地銀|台灣銀行|臺灣銀行|臺銀|台銀|遠東|上海商銀|滙豐|匯豐|渣打|花旗|陽信|新光|安泰|王道|台中銀|京城銀|華泰|板信|三信|台企銀|RICHART|LINE ?Bank|街口|悠遊付|全支付';
// textOnly：只檢查文件與 commit 訊息（程式碼內沒有「$」或「元」的數字多為常數，逐一檢查會誤擋）
const RULES = [
    { name: '金額', re: /(?:NT)?\$ ?-?\d[\d,]{2,}|\d[\d,]+ ?元(?![件素])/g },
    { name: '金額', textOnly: true, re: /(?<![$\d,]|\$ )\d{1,3}(?:,\d{3})+(?! ?元|[\d,])/g },
    { name: '銀行或支付名稱', re: new RegExp(BANKS, 'gi') },
    { name: 'email', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, ok: (s) => isSafeEmail(s) },
    { name: '個人路徑', re: /[A-Z]:[\\/]+Users[\\/]+[^\\/\s"'`%]+|\/Users\/[a-z][^\/\s"'`]+/gi },
    { name: 'GAS 網址', re: /script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{10,}/g },
    { name: '金鑰', re: /AIza[0-9A-Za-z_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,}|sk-[A-Za-z0-9_-]{20,}/g },
    { name: '手機號碼', re: /(?<!\d)09\d{2}-?\d{3}-?\d{3}(?!\d)/g },
    { name: '身分證字號', re: /(?<![A-Za-z0-9])[A-Z][12]\d{8}(?!\d)/g },
    { name: '卡號', re: /(?<!\d)\d{4}[- ]\d{4}[- ]\d{4}[- ]\d{4}(?!\d)/g },
];
// GitHub／Anthropic 的 noreply 與範例網域不是個人信箱
function isSafeEmail(s) { return /^noreply@|@users\.noreply\.github\.com$|@example\.(com|org)$/i.test(s); }

// 備份檔、試算表、環境變數檔一律不得推送
const FORBIDDEN_FILE = /(^|\/)(money_master_.*|.*backup.*\.json|\.env(\..*)?|.*\.(csv|xlsx?|xlsm|db|sqlite|pem|key))$/i;
const TEXT_FILE = /\.(md|txt)$/i;
const BINARY_FILE = /\.(png|jpe?g|gif|webp|ico|pdf|zip)$/i;
// 這兩個檔案本身就是規則與放行清單
const SELF = ['privacy_check.js', 'privacy_allow.txt'];

const allow = new Set();
const allowPath = path.join(ROOT, 'privacy_allow.txt');
if (fs.existsSync(allowPath)) fs.readFileSync(allowPath, 'utf8').split(/\r?\n/).forEach((l) => { if (l.trim() && !l.startsWith('#')) allow.add(l.trim()); });

const hits = new Map(); // 同一位置、同一文字只列一次
function addHit(where, file, name, text) {
    const key = `${file}|${text}`;
    if (!hits.has(key)) hits.set(key, { where, name, key });
}
function scanLine(where, file, line, isText) {
    for (const r of RULES) {
        if (r.textOnly && !isText) continue;
        for (const m of line.matchAll(r.re)) {
            const s = m[0].trim();
            if (r.ok && r.ok(s)) continue;
            if (allow.has(`${file}|${s}`)) continue;
            addHit(where, file, r.name, s);
        }
    }
}
function scanFileName(where, file) { if (FORBIDDEN_FILE.test(file)) addHit(where, file, '不得推送的檔案類型', path.basename(file)); }
function scanEmail(where, email) { if (email && !isSafeEmail(email)) addHit(where, 'commit 作者', 'email', email); }

function scanWorktree(msg) {
    // 含尚未加入 git 的新檔案（已被 .gitignore 排除的不算）
    for (const f of new Set(git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter(Boolean))) {
        const full = path.join(ROOT, f);
        if (!fs.existsSync(full)) continue;
        scanFileName(f, f);
        if (BINARY_FILE.test(f) || SELF.includes(f)) continue;
        fs.readFileSync(full, 'utf8').split('\n').forEach((l, i) => scanLine(`${f}:${i + 1}`, f, l, TEXT_FILE.test(f)));
    }
    if (msg) scanLine('commit 訊息', 'commit 訊息', msg, true);
    // 與 git commit 實際會用的信箱一致（含環境變數）
    scanEmail('git 設定 user.email', (git('var', 'GIT_AUTHOR_IDENT').match(/<([^>]*)>/) || [])[1]);
}

function scanCommits(range) {
    const SEP = '\u0001';
    const meta = git('log', `--format=%h%x00%ae%x00%ce%x00%B${SEP}`, ...range).split(SEP);
    for (const m of meta) {
        const [h, ae, ce, body] = m.replace(/^\n/, '').split('\0');
        if (!h || body === undefined) continue;
        scanEmail(`commit ${h}`, ae); scanEmail(`commit ${h}`, ce);
        body.split('\n').forEach((l) => scanLine(`commit ${h} 訊息`, 'commit 訊息', l, true));
    }
    // 逐筆檢查新增的內容：先寫進去、後來才刪掉的資料，歷史裡仍看得到
    let commit = '', file = '', inHunk = false;
    for (const l of git('log', '-p', '-m', '--no-color', '--no-ext-diff', '--no-renames', '--unified=0', `--format=${SEP}%h`, ...range).split('\n')) {
        if (l.startsWith(SEP)) { commit = l.slice(1); inHunk = false; continue; }
        if (l.startsWith('diff --git ')) { file = l.replace(/^.* "?b\//, '').replace(/"?\s*$/, ''); inHunk = false; scanFileName(`commit ${commit}`, file); continue; }
        if (l.startsWith('@@')) { inHunk = true; continue; }
        if (inHunk && l.startsWith('+') && !SELF.includes(file)) scanLine(`commit ${commit} ${file}`, file, l.slice(1), TEXT_FILE.test(file));
    }
}

function prePush() {
    const ZERO = /^0+$/;
    for (const line of fs.readFileSync(0, 'utf8').split('\n').filter(Boolean)) {
        const [, localSha, , remoteSha] = line.trim().split(/\s+/);
        if (ZERO.test(localSha)) continue; // 刪除遠端分支，沒有內容要推
        let known = false;
        if (!ZERO.test(remoteSha)) { try { git('cat-file', '-e', `${remoteSha}^{commit}`); known = true; } catch (e) { /* 本機沒有遠端那筆，改掃全部歷史 */ } }
        // 新分支或遠端歷史對不上時掃完整歷史，防止把舊歷史推到新的 repo
        scanCommits(known ? [localSha, `^${remoteSha}`] : [localSha]);
    }
}

const args = process.argv.slice(2);
try {
    if (args[0] === '--pre-push') prePush();
    else scanWorktree(args[0] === '--msg' ? args.slice(1).join(' ') : '');
} catch (e) {
    // 檢查本身失敗時一律中止，不可當作通過
    console.error('[privacy] ❌ 檢查無法執行，已中止：' + e.message);
    process.exit(2);
}
if (hits.size) {
    console.error(`[privacy] ❌ 發現 ${hits.size} 項疑似個人資料，已中止：`);
    [...hits.values()].slice(0, 40).forEach((h) => console.error(`  ・${h.name}｜${h.where}\n      ${h.key}`));
    if (hits.size > 40) console.error(`  …另有 ${hits.size - 40} 項未列出`);
    console.error('  真實資料：請刪除或改成假資料；已 commit 的要修改該筆 commit，只再加一筆刪除不夠。');
    console.error('  確認是假資料：把上面「檔案|文字」那一行加進 privacy_allow.txt。');
    process.exit(1);
}
console.log('[privacy] ✅ 未發現個人資料。');
