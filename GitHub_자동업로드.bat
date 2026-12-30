@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "GIT_EXE=%LOCALAPPDATA%\GitHubDesktop\app-4.0.1\resources\app\git\cmd\git.exe"

if not exist "%GIT_EXE%" (
  echo Git 실행 파일을 찾지 못했습니다. GitHub Desktop 경로를 확인해 주세요.
  pause
  exit /b 1
)

echo [1/3] 변경된 파일 확인 및 추가 중...
"%GIT_EXE%" add -A

"%GIT_EXE%" diff --cached --quiet
if %errorlevel% equ 0 (
  echo 변경된 파일이 없습니다. 이미 최신 상태입니다.
  pause
  exit /b 0
)

for /f "delims=" %%i in ('powershell -NoProfile -Command "Get-Date -Format 'yyyy-MM-dd HH:mm:ss'"') do set "NOW=%%i"

echo [2/3] 변경 내용 저장 중... (%NOW%)
"%GIT_EXE%" commit -m "자동 업데이트 (%NOW%)"

echo [3/3] GitHub에 업로드 중...
"%GIT_EXE%" push origin main

if %errorlevel% equ 0 (
  echo.
  echo 완료되었습니다! 1~2분 뒤 GitHub Pages에 자동 반영됩니다.
) else (
  echo.
  echo 업로드에 실패했습니다. GitHub Desktop 로그인 상태를 확인해 주세요.
)

pause
