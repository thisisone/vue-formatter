@echo off
chcp 65001 >nul

SET "BUN_TOOL=bun C:\project\pto\node-sidnft-firebase\pi4server\cmd_light.ts"
SET "APP_NAME=format"


%BUN_TOOL% write_ver %APP_NAME%



cmd /C npm run build
if %ERRORLEVEL% EQU 0 (
    echo BUILD OK
) else (
    echo BUILD NG
    exit %ERRORLEVEL%
)


cmd /C firebase deploy

%BUN_TOOL% release_ver %APP_NAME%

rem echo cloud-flare page 콘솔
rem echo https://dash.cloudflare.com/d6993e521147df0d5e6444dbb1b2bfc9/workers/services/view/vue-apps-game/production
rem echo:
rem echo https://vue-apps-game.this-is-one.workers.dev
rem echo:
