@echo off
chcp 65001 >nul

SET "BUN_TOOL=bun C:\project\pto\node-sidnft-firebase\pi4server\cmd_light.ts"
SET "APP_NAME=format"


%BUN_TOOL% write_ver %APP_NAME%
if %ERRORLEVEL% NEQ 0 (
    echo write_ver NG
    exit %ERRORLEVEL%
)


cmd /C npm run build
if %ERRORLEVEL% NEQ 0 (
    echo BUILD NG
    exit %ERRORLEVEL%
)
echo BUILD OK

cmd /C firebase deploy
if %ERRORLEVEL% NEQ 0 (
    echo DEPLOY NG
    exit %ERRORLEVEL%
)
echo DEPLOY OK



%BUN_TOOL% release_ver %APP_NAME%
if %ERRORLEVEL% NEQ 0 (
    echo release_ver NG
    exit %ERRORLEVEL%
)


