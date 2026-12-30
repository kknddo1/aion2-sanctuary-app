Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

# 작업 폴더 (스크립트 위치)
$RepoDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# Git 실행 파일 자동 탐색 (시스템 git → GitHub Desktop 최신 버전 내장 git)
function Find-GitExe {
    $cmd = Get-Command git.exe -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }

    $gdRoot = Join-Path $env:LOCALAPPDATA "GitHubDesktop"
    if (Test-Path $gdRoot) {
        $found = Get-ChildItem -Path $gdRoot -Directory -Filter "app-*" -ErrorAction SilentlyContinue |
            Sort-Object Name -Descending |
            ForEach-Object { Join-Path $_.FullName "resources\app\git\cmd\git.exe" } |
            Where-Object { Test-Path $_ } |
            Select-Object -First 1
        if ($found) { return $found }
    }
    return $null
}

$script:GitExe = Find-GitExe

# UTF-8 출력으로 Git 명령 실행 (GUI 멈춤 방지를 위한 타임아웃 포함)
function Invoke-Git {
    param(
        [string[]]$ArgsList,
        [int]$TimeoutSec = 45
    )

    if (-not $script:GitExe) {
        return [pscustomobject]@{
            ExitCode = -1
            StdOut   = ""
            StdErr   = "Git 실행 파일을 찾지 못했습니다. GitHub Desktop 설치 상태를 확인해 주세요."
            TimedOut = $false
        }
    }

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $script:GitExe
    $psi.WorkingDirectory = $RepoDir
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
    $psi.StandardErrorEncoding = [System.Text.Encoding]::UTF8
    $psi.EnvironmentVariables["GIT_TERMINAL_PROMPT"] = "0"
    $psi.EnvironmentVariables["LC_ALL"] = "C.UTF-8"

    $escaped = $ArgsList | ForEach-Object {
        if ($_ -match '[\s"]') {
            '"' + ($_ -replace '"', '\"') + '"'
        } else {
            $_
        }
    }
    $psi.Arguments = $escaped -join " "

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi

    try {
        [void]$proc.Start()
        $outTask = $proc.StandardOutput.ReadToEndAsync()
        $errTask = $proc.StandardError.ReadToEndAsync()

        $finished = $proc.WaitForExit($TimeoutSec * 1000)
        if (-not $finished) {
            try { $proc.Kill() } catch {}
            return [pscustomobject]@{
                ExitCode = -2
                StdOut   = ""
                StdErr   = "시간 초과(${TimeoutSec}초): GitHub 로그인 인증이 필요할 수 있습니다. GitHub Desktop에서 로그인 또는 'Push origin'을 먼저 1회 실행해 주세요."
                TimedOut = $true
            }
        }
        $proc.WaitForExit()
        return [pscustomobject]@{
            ExitCode = $proc.ExitCode
            StdOut   = $outTask.Result.Trim()
            StdErr   = $errTask.Result.Trim()
            TimedOut = $false
        }
    } catch {
        return [pscustomobject]@{
            ExitCode = -3
            StdOut   = ""
            StdErr   = $_.Exception.Message
            TimedOut = $false
        }
    } finally {
        $proc.Dispose()
    }
}

# GitHub 저장소 URL → 웹 주소 / Pages 주소 변환
function Get-RepoUrls {
    $res = Invoke-Git @("remote", "get-url", "origin")
    if ($res.ExitCode -ne 0 -or [string]::IsNullOrWhiteSpace($res.StdOut)) {
        return @{ Raw = ""; Web = ""; Pages = "" }
    }
    $raw = $res.StdOut.Trim()
    $web = $raw -replace '\.git$', ''
    $pages = ""
    if ($web -match 'github\.com[:/]([^/]+)/([^/]+)$') {
        $owner = $Matches[1]
        $repo = $Matches[2]
        $web = "https://github.com/$owner/$repo"
        $pages = "https://$owner.github.io/$repo/"
    }
    return @{ Raw = $raw; Web = $web; Pages = $pages }
}

# 색상 팔레트 (다크 슬레이트)
$C_BG       = [System.Drawing.Color]::FromArgb(14, 18, 28)
$C_CARD     = [System.Drawing.Color]::FromArgb(24, 31, 46)
$C_CARD2    = [System.Drawing.Color]::FromArgb(30, 39, 58)
$C_BORDER   = [System.Drawing.Color]::FromArgb(52, 65, 92)
$C_TEXT     = [System.Drawing.Color]::FromArgb(236, 241, 250)
$C_MUTED    = [System.Drawing.Color]::FromArgb(150, 165, 190)
$C_PRIMARY  = [System.Drawing.Color]::FromArgb(59, 130, 246)
$C_GREEN    = [System.Drawing.Color]::FromArgb(16, 185, 129)
$C_AMBER    = [System.Drawing.Color]::FromArgb(245, 158, 11)
$C_RED      = [System.Drawing.Color]::FromArgb(220, 38, 38)

$FontBase   = New-Object System.Drawing.Font("맑은 고딕", 9.5)
$FontBold   = New-Object System.Drawing.Font("맑은 고딕", 9.5, [System.Drawing.FontStyle]::Bold)
$FontTitle  = New-Object System.Drawing.Font("맑은 고딕", 13.5, [System.Drawing.FontStyle]::Bold)
$FontSmall  = New-Object System.Drawing.Font("맑은 고딕", 8.5)
$FontMono   = New-Object System.Drawing.Font("Consolas", 9)

function New-StyledButton {
    param(
        [string]$Text,
        [int]$X, [int]$Y, [int]$W, [int]$H,
        [System.Drawing.Color]$BackColor = $C_CARD2,
        [System.Drawing.Color]$ForeColor = $C_TEXT
    )
    $b = New-Object System.Windows.Forms.Button
    $b.Text = $Text
    $b.Location = New-Object System.Drawing.Point($X, $Y)
    $b.Size = New-Object System.Drawing.Size($W, $H)
    $b.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
    $b.FlatAppearance.BorderColor = $C_BORDER
    $b.FlatAppearance.BorderSize = 1
    $b.BackColor = $BackColor
    $b.ForeColor = $ForeColor
    $b.Font = $FontBold
    $b.Cursor = [System.Windows.Forms.Cursors]::Hand
    return $b
}

# 메인 창
$Form = New-Object System.Windows.Forms.Form
$Form.Text = "GitHub 한국어 도우미 — 아이온2 성역 본부 앱"
$Form.Size = New-Object System.Drawing.Size(820, 700)
$Form.MinimumSize = New-Object System.Drawing.Size(780, 640)
$Form.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
$Form.BackColor = $C_BG
$Form.ForeColor = $C_TEXT
$Form.Font = $FontBase

# 상단 헤더
$HeaderPanel = New-Object System.Windows.Forms.Panel
$HeaderPanel.Location = New-Object System.Drawing.Point(16, 14)
$HeaderPanel.Size = New-Object System.Drawing.Size(772, 108)
$HeaderPanel.BackColor = $C_CARD
$HeaderPanel.Anchor = [System.Windows.Forms.AnchorStyles]::Top -bor [System.Windows.Forms.AnchorStyles]::Left -bor [System.Windows.Forms.AnchorStyles]::Right
$Form.Controls.Add($HeaderPanel)

$TitleLbl = New-Object System.Windows.Forms.Label
$TitleLbl.Text = "GitHub 한국어 도우미"
$TitleLbl.Font = $FontTitle
$TitleLbl.ForeColor = $C_TEXT
$TitleLbl.Location = New-Object System.Drawing.Point(16, 12)
$TitleLbl.Size = New-Object System.Drawing.Size(340, 28)
$HeaderPanel.Controls.Add($TitleLbl)

$StatusBadge = New-Object System.Windows.Forms.Label
$StatusBadge.Text = "상태 확인 중..."
$StatusBadge.Font = $FontBold
$StatusBadge.ForeColor = $C_AMBER
$StatusBadge.Location = New-Object System.Drawing.Point(16, 44)
$StatusBadge.Size = New-Object System.Drawing.Size(440, 22)
$HeaderPanel.Controls.Add($StatusBadge)

$RepoInfoLbl = New-Object System.Windows.Forms.Label
$RepoInfoLbl.Text = "저장소: 확인 중..."
$RepoInfoLbl.Font = $FontSmall
$RepoInfoLbl.ForeColor = $C_MUTED
$RepoInfoLbl.Location = New-Object System.Drawing.Point(16, 68)
$RepoInfoLbl.Size = New-Object System.Drawing.Size(480, 18)
$HeaderPanel.Controls.Add($RepoInfoLbl)

$PagesInfoLbl = New-Object System.Windows.Forms.Label
$PagesInfoLbl.Text = "웹 링크: 확인 중..."
$PagesInfoLbl.Font = $FontSmall
$PagesInfoLbl.ForeColor = [System.Drawing.Color]::FromArgb(125, 211, 252)
$PagesInfoLbl.Location = New-Object System.Drawing.Point(16, 86)
$PagesInfoLbl.Size = New-Object System.Drawing.Size(480, 18)
$HeaderPanel.Controls.Add($PagesInfoLbl)

# 상단 우측 유틸 버튼
$BtnRefresh   = New-StyledButton -Text "새로고침" -X 522 -Y 14 -W 112 -H 32 -BackColor $C_CARD2
$BtnCopyUrl   = New-StyledButton -Text "링크 복사" -X 642 -Y 14 -W 114 -H 32 -BackColor $C_CARD2
$BtnOpenPages = New-StyledButton -Text "웹 링크 열기" -X 522 -Y 54 -W 112 -H 32 -BackColor $C_CARD2
$BtnOpenRepo  = New-StyledButton -Text "GitHub 열기" -X 642 -Y 54 -W 114 -H 32 -BackColor $C_CARD2
$HeaderPanel.Controls.AddRange(@($BtnRefresh, $BtnCopyUrl, $BtnOpenPages, $BtnOpenRepo))

# 중단 좌측: 바뀐 파일 목록
$LeftCard = New-Object System.Windows.Forms.Panel
$LeftCard.Location = New-Object System.Drawing.Point(16, 134)
$LeftCard.Size = New-Object System.Drawing.Size(378, 258)
$LeftCard.BackColor = $C_CARD
$Form.Controls.Add($LeftCard)

$ChangesLbl = New-Object System.Windows.Forms.Label
$ChangesLbl.Text = "바뀐 파일 목록 (0개)"
$ChangesLbl.Font = $FontBold
$ChangesLbl.Location = New-Object System.Drawing.Point(14, 12)
$ChangesLbl.Size = New-Object System.Drawing.Size(260, 22)
$LeftCard.Controls.Add($ChangesLbl)

$BtnDiscard = New-StyledButton -Text "변경 취소" -X 274 -Y 8 -W 90 -H 28 -BackColor ([System.Drawing.Color]::FromArgb(70, 28, 34)) -ForeColor ([System.Drawing.Color]::FromArgb(252, 165, 165))
$LeftCard.Controls.Add($BtnDiscard)

$ChangesList = New-Object System.Windows.Forms.ListBox
$ChangesList.Location = New-Object System.Drawing.Point(14, 42)
$ChangesList.Size = New-Object System.Drawing.Size(350, 202)
$ChangesList.BackColor = [System.Drawing.Color]::FromArgb(15, 20, 32)
$ChangesList.ForeColor = $C_TEXT
$ChangesList.BorderStyle = [System.Windows.Forms.BorderStyle]::FixedSingle
$ChangesList.Font = $FontSmall
$LeftCard.Controls.Add($ChangesList)

# 중단 우측: 최근 저장 기록
$RightCard = New-Object System.Windows.Forms.Panel
$RightCard.Location = New-Object System.Drawing.Point(410, 134)
$RightCard.Size = New-Object System.Drawing.Size(378, 258)
$RightCard.BackColor = $C_CARD
$Form.Controls.Add($RightCard)

$HistoryLbl = New-Object System.Windows.Forms.Label
$HistoryLbl.Text = "최근 저장 기록"
$HistoryLbl.Font = $FontBold
$HistoryLbl.Location = New-Object System.Drawing.Point(14, 12)
$HistoryLbl.Size = New-Object System.Drawing.Size(200, 22)
$RightCard.Controls.Add($HistoryLbl)

$BtnOpenFolder = New-StyledButton -Text "폴더 열기" -X 200 -Y 8 -W 80 -H 28 -BackColor $C_CARD2
$BtnOpenApp    = New-StyledButton -Text "앱 실행" -X 286 -Y 8 -W 78 -H 28 -BackColor $C_CARD2
$RightCard.Controls.AddRange(@($BtnOpenFolder, $BtnOpenApp))

$HistoryList = New-Object System.Windows.Forms.ListBox
$HistoryList.Location = New-Object System.Drawing.Point(14, 42)
$HistoryList.Size = New-Object System.Drawing.Size(350, 202)
$HistoryList.BackColor = [System.Drawing.Color]::FromArgb(15, 20, 32)
$HistoryList.ForeColor = $C_MUTED
$HistoryList.BorderStyle = [System.Windows.Forms.BorderStyle]::FixedSingle
$HistoryList.Font = $FontSmall
$RightCard.Controls.Add($HistoryList)

# 저장 메모 + 실행 버튼 카드
$ActionCard = New-Object System.Windows.Forms.Panel
$ActionCard.Location = New-Object System.Drawing.Point(16, 404)
$ActionCard.Size = New-Object System.Drawing.Size(772, 108)
$ActionCard.BackColor = $C_CARD
$Form.Controls.Add($ActionCard)

$MsgLbl = New-Object System.Windows.Forms.Label
$MsgLbl.Text = "저장 메모 (비워두면 날짜·시간으로 자동 입력)"
$MsgLbl.Font = $FontSmall
$MsgLbl.ForeColor = $C_MUTED
$MsgLbl.Location = New-Object System.Drawing.Point(14, 10)
$MsgLbl.Size = New-Object System.Drawing.Size(420, 18)
$ActionCard.Controls.Add($MsgLbl)

$MsgBox = New-Object System.Windows.Forms.TextBox
$MsgBox.Location = New-Object System.Drawing.Point(14, 30)
$MsgBox.Size = New-Object System.Drawing.Size(744, 26)
$MsgBox.BackColor = [System.Drawing.Color]::FromArgb(15, 20, 32)
$MsgBox.ForeColor = $C_TEXT
$MsgBox.BorderStyle = [System.Windows.Forms.BorderStyle]::FixedSingle
$MsgBox.Font = $FontBase
$ActionCard.Controls.Add($MsgBox)

$BtnSaveAndPush = New-StyledButton -Text "저장 + GitHub 바로 올리기" -X 14 -Y 64 -W 236 -H 34 -BackColor $C_PRIMARY -ForeColor ([System.Drawing.Color]::White)
$BtnCommitOnly  = New-StyledButton -Text "내 PC에만 저장" -X 258 -Y 64 -W 160 -H 34 -BackColor $C_CARD2
$BtnPushOnly    = New-StyledButton -Text "GitHub에 올리기" -X 426 -Y 64 -W 162 -H 34 -BackColor ([System.Drawing.Color]::FromArgb(20, 92, 68)) -ForeColor ([System.Drawing.Color]::FromArgb(167, 243, 208))
$BtnPull        = New-StyledButton -Text "최신 파일 내려받기" -X 596 -Y 64 -W 162 -H 34 -BackColor $C_CARD2
$ActionCard.Controls.AddRange(@($BtnSaveAndPush, $BtnCommitOnly, $BtnPushOnly, $BtnPull))

# 하단 진행 로그
$LogLbl = New-Object System.Windows.Forms.Label
$LogLbl.Text = "진행 로그"
$LogLbl.Font = $FontSmall
$LogLbl.ForeColor = $C_MUTED
$LogLbl.Location = New-Object System.Drawing.Point(18, 520)
$LogLbl.Size = New-Object System.Drawing.Size(160, 18)
$Form.Controls.Add($LogLbl)

$LogBox = New-Object System.Windows.Forms.TextBox
$LogBox.Location = New-Object System.Drawing.Point(16, 540)
$LogBox.Size = New-Object System.Drawing.Size(772, 106)
$LogBox.Multiline = $true
$LogBox.ReadOnly = $true
$LogBox.ScrollBars = [System.Windows.Forms.ScrollBars]::Vertical
$LogBox.BackColor = [System.Drawing.Color]::FromArgb(10, 14, 22)
$LogBox.ForeColor = [System.Drawing.Color]::FromArgb(198, 212, 232)
$LogBox.BorderStyle = [System.Windows.Forms.BorderStyle]::FixedSingle
$LogBox.Font = $FontSmall
$Form.Controls.Add($LogBox)

# 상태 변수
$script:CurrentUrls = @{ Raw = ""; Web = ""; Pages = "" }
$script:ChangedCount = 0
$script:AheadCount = 0

function Add-Log {
    param([string]$Message)
    $time = (Get-Date).ToString("HH:mm:ss")
    $LogBox.AppendText("[$time] $Message`r`n")
    $LogBox.SelectionStart = $LogBox.TextLength
    $LogBox.ScrollToCaret()
    [System.Windows.Forms.Application]::DoEvents()
}

function Set-Busy {
    param([bool]$Busy)
    $buttons = @($BtnRefresh, $BtnSaveAndPush, $BtnCommitOnly, $BtnPushOnly, $BtnPull, $BtnDiscard)
    foreach ($btn in $buttons) { $btn.Enabled = -not $Busy }
    $Form.Cursor = if ($Busy) { [System.Windows.Forms.Cursors]::WaitCursor } else { [System.Windows.Forms.Cursors]::Default }
    [System.Windows.Forms.Application]::DoEvents()
}

function Format-GitStatusLine {
    param([string]$Line)
    if ($Line.Length -lt 3) { return $Line }
    $code = $Line.Substring(0, 2).Trim()
    $file = $Line.Substring(3).Trim()
    switch ($code) {
        "??" { return "[새 파일] $file" }
        "A"  { return "[추가됨] $file" }
        "M"  { return "[수정됨] $file" }
        "AM" { return "[추가/수정] $file" }
        "D"  { return "[삭제됨] $file" }
        "R"  { return "[이름변경] $file" }
        default { return "[$code] $file" }
    }
}

function Update-Dashboard {
    $script:CurrentUrls = Get-RepoUrls

    if ([string]::IsNullOrWhiteSpace($script:CurrentUrls.Web)) {
        $RepoInfoLbl.Text = "저장소: 연결된 원격 저장소 없음"
        $PagesInfoLbl.Text = "웹 링크: 없음"
    } else {
        $RepoInfoLbl.Text = "저장소: $($script:CurrentUrls.Web)"
        $PagesInfoLbl.Text = "웹 링크: $($script:CurrentUrls.Pages)"
    }

    # 브랜치 및 올릴 커밋 수
    $brRes = Invoke-Git @("rev-parse", "--abbrev-ref", "HEAD")
    $branch = if ($brRes.ExitCode -eq 0) { $brRes.StdOut } else { "알 수 없음" }

    $aheadRes = Invoke-Git @("rev-list", "--count", "origin/$branch..HEAD")
    $script:AheadCount = if ($aheadRes.ExitCode -eq 0 -and $aheadRes.StdOut -match '^\d+$') { [int]$aheadRes.StdOut } else { 0 }

    # 바뀐 파일 목록
    $stRes = Invoke-Git @("status", "--porcelain")
    $ChangesList.Items.Clear()
    $script:ChangedCount = 0
    if ($stRes.ExitCode -eq 0 -and -not [string]::IsNullOrWhiteSpace($stRes.StdOut)) {
        $lines = $stRes.StdOut -split "`r?`n" | Where-Object { $_.Trim() -ne "" }
        $script:ChangedCount = $lines.Count
        foreach ($line in $lines) {
            [void]$ChangesList.Items.Add((Format-GitStatusLine $line))
        }
    } else {
        [void]$ChangesList.Items.Add("바뀐 파일이 없습니다. (최신 상태)")
    }
    $ChangesLbl.Text = "바뀐 파일 목록 ($($script:ChangedCount)개)"

    # 상태 배지
    if (-not $script:GitExe) {
        $StatusBadge.Text = "오류: Git 실행 파일을 찾을 수 없습니다"
        $StatusBadge.ForeColor = $C_RED
    } elseif ($script:ChangedCount -gt 0 -and $script:AheadCount -gt 0) {
        $StatusBadge.Text = "브랜치: $branch | 바뀐 파일 $($script:ChangedCount)개 · 올릴 저장본 $($script:AheadCount)개"
        $StatusBadge.ForeColor = $C_AMBER
    } elseif ($script:ChangedCount -gt 0) {
        $StatusBadge.Text = "브랜치: $branch | 저장할 바뀐 파일 $($script:ChangedCount)개"
        $StatusBadge.ForeColor = $C_AMBER
    } elseif ($script:AheadCount -gt 0) {
        $StatusBadge.Text = "브랜치: $branch | GitHub에 올릴 저장본 $($script:AheadCount)개 대기 중"
        $StatusBadge.ForeColor = [System.Drawing.Color]::FromArgb(125, 211, 252)
    } else {
        $StatusBadge.Text = "브랜치: $branch | 모두 최신 상태입니다"
        $StatusBadge.ForeColor = $C_GREEN
    }

    # 최근 저장 기록
    $logRes = Invoke-Git @("log", "-n", "12", "--date=format:%m-%d %H:%M", "--pretty=format:%ad  |  %s")
    $HistoryList.Items.Clear()
    if ($logRes.ExitCode -eq 0 -and -not [string]::IsNullOrWhiteSpace($logRes.StdOut)) {
        foreach ($l in ($logRes.StdOut -split "`r?`n")) {
            [void]$HistoryList.Items.Add($l)
        }
    } else {
        [void]$HistoryList.Items.Add("저장 기록이 없습니다.")
    }
}

function Invoke-CommitChanges {
    $resAdd = Invoke-Git @("add", "-A")
    if ($resAdd.ExitCode -ne 0) {
        Add-Log "파일 추가 실패: $($resAdd.StdErr)"
        return $false
    }

    $diffRes = Invoke-Git @("diff", "--cached", "--quiet")
    if ($diffRes.ExitCode -eq 0) {
        Add-Log "새로 저장할 바뀐 파일이 없습니다."
        return $true
    }

    $msg = $MsgBox.Text.Trim()
    if ([string]::IsNullOrWhiteSpace($msg)) {
        $msg = "업데이트 (" + (Get-Date -Format "yyyy-MM-dd HH:mm") + ")"
    }

    $resCommit = Invoke-Git @("commit", "-m", $msg)
    if ($resCommit.ExitCode -ne 0) {
        Add-Log "저장 실패: $($resCommit.StdErr)"
        return $false
    }

    $MsgBox.Text = ""
    Add-Log "내 PC에 저장 완료: $msg"
    return $true
}

function Invoke-PushChanges {
    Add-Log "GitHub 서버로 업로드 중..."
    $res = Invoke-Git @("push", "origin", "main") -TimeoutSec 35
    if ($res.ExitCode -eq 0) {
        Add-Log "업로드 완료! 1~2분 뒤 웹 링크에 자동 반영됩니다."
        [System.Windows.Forms.MessageBox]::Show(
            "GitHub 업로드가 완료되었습니다!`n1~2분 뒤 GitHub Pages 웹 링크에 자동 반영됩니다.",
            "업로드 완료",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Information
        ) | Out-Null
        return $true
    }

    $errText = if ($res.StdErr) { $res.StdErr } else { $res.StdOut }
    Add-Log "업로드 실패: $errText"
    [System.Windows.Forms.MessageBox]::Show(
        "업로드에 실패했습니다.`n`n원인: $errText`n`nGitHub Desktop을 열어 'Push origin' 버튼으로 1회 먼저 로그인/업로드해 주세요.",
        "업로드 안내",
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Warning
    ) | Out-Null
    return $false
}

# 버튼 이벤트
$BtnRefresh.Add_Click({
    Set-Busy $true
    try {
        Update-Dashboard
        Add-Log "상태를 새로고침했습니다."
    } finally {
        Set-Busy $false
    }
})

$BtnCommitOnly.Add_Click({
    Set-Busy $true
    try {
        [void](Invoke-CommitChanges)
        Update-Dashboard
    } finally {
        Set-Busy $false
    }
})

$BtnPushOnly.Add_Click({
    Set-Busy $true
    try {
        [void](Invoke-PushChanges)
        Update-Dashboard
    } finally {
        Set-Busy $false
    }
})

$BtnSaveAndPush.Add_Click({
    Set-Busy $true
    try {
        $ok = Invoke-CommitChanges
        if ($ok) {
            [void](Invoke-PushChanges)
        }
        Update-Dashboard
    } finally {
        Set-Busy $false
    }
})

$BtnPull.Add_Click({
    Set-Busy $true
    try {
        Add-Log "GitHub에서 최신 파일 내려받는 중..."
        $res = Invoke-Git @("pull", "origin", "main") -TimeoutSec 35
        if ($res.ExitCode -eq 0) {
            Add-Log "최신 파일 내려받기 완료!"
        } else {
            Add-Log "내려받기 실패: $($res.StdErr)"
        }
        Update-Dashboard
    } finally {
        Set-Busy $false
    }
})

$BtnDiscard.Add_Click({
    if ($script:ChangedCount -eq 0) {
        [System.Windows.Forms.MessageBox]::Show("취소할 변경 내용이 없습니다.", "안내") | Out-Null
        return
    }
    $ans = [System.Windows.Forms.MessageBox]::Show(
        "현재 바뀐 파일 $($script:ChangedCount)개를 모두 되돌리고 새 파일도 삭제할까요?`n이 작업은 되돌릴 수 없습니다.",
        "변경 내용 취소 확인",
        [System.Windows.Forms.MessageBoxButtons]::YesNo,
        [System.Windows.Forms.MessageBoxIcon]::Warning
    )
    if ($ans -ne [System.Windows.Forms.DialogResult]::Yes) { return }

    Set-Busy $true
    try {
        $r1 = Invoke-Git @("checkout", "--", ".")
        $r2 = Invoke-Git @("clean", "-fd")
        if ($r1.ExitCode -eq 0 -and $r2.ExitCode -eq 0) {
            Add-Log "변경 내용을 모두 취소했습니다."
        } else {
            Add-Log "취소 중 오류: $($r1.StdErr) $($r2.StdErr)"
        }
        Update-Dashboard
    } finally {
        Set-Busy $false
    }
})

$BtnCopyUrl.Add_Click({
    if ($script:CurrentUrls.Pages) {
        [System.Windows.Forms.Clipboard]::SetText($script:CurrentUrls.Pages)
        Add-Log "웹 링크를 복사했습니다: $($script:CurrentUrls.Pages)"
    } else {
        Add-Log "복사할 웹 링크가 없습니다."
    }
})

$BtnOpenPages.Add_Click({
    if ($script:CurrentUrls.Pages) {
        Start-Process $script:CurrentUrls.Pages
        Add-Log "웹 링크를 브라우저에서 열었습니다."
    }
})

$BtnOpenRepo.Add_Click({
    if ($script:CurrentUrls.Web) {
        Start-Process $script:CurrentUrls.Web
        Add-Log "GitHub 저장소를 브라우저에서 열었습니다."
    }
})

$BtnOpenFolder.Add_Click({
    Start-Process "explorer.exe" $RepoDir
})

$BtnOpenApp.Add_Click({
    $bat = Join-Path $RepoDir "앱실행.bat"
    if (Test-Path $bat) {
        Start-Process $bat
        Add-Log "성역 본부 앱을 실행했습니다."
    } else {
        Start-Process (Join-Path $RepoDir "index.html")
    }
})

$Form.Add_Shown({
    Add-Log "도우미 창을 시작했습니다. (폴더: $RepoDir)"
    if ($script:GitExe) {
        Add-Log "Git 연결됨: $script:GitExe"
    } else {
        Add-Log "주의: Git 실행 파일을 찾지 못했습니다."
    }
    Update-Dashboard
})

[void]$Form.ShowDialog()
