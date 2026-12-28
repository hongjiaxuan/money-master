@echo off
chcp 65001 > nul
pushd "%~dp0"

REM 用法： deploy.bat 你的commit訊息（可含空白，免加引號）
REM 例：   deploy.bat fix: 修正分帳統計 (SW v5.22)
set "MSG=%*"
if "%MSG%"=="" (
    echo *** 未提供 commit 訊息，已中止。 ***
    echo     用法： deploy.bat 你的commit訊息
    exit /b 1
)

echo === Step 0: JSX 編譯把關（防白畫面） ===
if not exist "node_modules\@babel\standalone" (
    echo 首次使用，安裝檢查工具中...
    call npm install
)
call node verify_build.js
if errorlevel 1 (
    echo.
    echo *** 編譯失敗，已中止部署！請先修正上面回報的行號再重試。 ***
    exit /b 1
)

echo === Step 0.5: 死碼防呆（深色模式已定案移除，防工作檔漂移回舊版）===
findstr /C:"html.dark" /C:"toggleTheme" index.html >nul
if not errorlevel 1 (
    echo.
    echo *** 偵測到 index.html 含已移除的深色模式死碼（html.dark / toggleTheme）！ ***
    echo     很可能是工作檔被還原成舊版。已中止部署。
    echo     請先執行 git status ^&^& git diff --stat 確認工作區與 HEAD 一致後再重試。
    exit /b 1
)

echo === Step 0.7: 個資檢查（真實金額、銀行別、email、個人路徑、金鑰）===
REM 這兩行設定只影響本專案：推送時自動檢查、commit 不使用個人信箱
git config core.hooksPath .githooks
git config user.email "hongjiaxuan@users.noreply.github.com"
call node privacy_check.js --msg "%MSG%"
if errorlevel 1 (
    echo.
    echo *** 個資檢查未通過，已中止部署！請依上面說明修正後再重試。 ***
    exit /b 1
)

echo === Step 1: commit to main ===
git add index.html sw.js
git commit -m "%MSG%"
git push origin main
if errorlevel 1 (
    echo.
    echo *** 推送 main 失敗或被個資檢查擋下，已中止，線上版未更動。 ***
    exit /b 1
)

echo === Step 2: deploy to gh-pages ===
set DEPLOY_TMP=%TEMP%\mm-deploy-tmp
rmdir /s /q "%DEPLOY_TMP%" 2>nul
mkdir "%DEPLOY_TMP%"

copy "index.html" "%DEPLOY_TMP%\"
copy "sw.js" "%DEPLOY_TMP%\"
copy "manifest.json" "%DEPLOY_TMP%\"
copy "icon-192.png" "%DEPLOY_TMP%\"
copy "icon-512.png" "%DEPLOY_TMP%\"
type nul > "%DEPLOY_TMP%\.nojekyll"

cd /d "%DEPLOY_TMP%"
git init
git config user.email "hongjiaxuan@users.noreply.github.com"
git config user.name "hongjiaxuan"
git checkout -b gh-pages
git add -A
git commit -m "Deploy: %MSG%"
git remote add origin https://github.com/hongjiaxuan/money-master.git
git push -f origin gh-pages

echo === Done! ===
