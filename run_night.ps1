param([string]$Game, [string]$Script = "check_night.js", [string]$OutDir = "$PSScriptRoot", [string]$Size = "1280,720", [string]$Extra = "", [int]$TimeoutSec = 240)
$d = $PSScriptRoot; $w = "$env:TEMP\blobtest"; New-Item -ItemType Directory -Force $w | Out-Null
$errs = '<script>window.__errs=[];addEventListener("error",e=>__errs.push(String(e.message)));</script>'
$t = [IO.File]::ReadAllText($Game).Replace('<title>', $errs + '<title>').Replace('window.__hero={', 'window.__parts=d=>se.update(d);window.__ev=()=>[Qi,yn];window.__x={va,Am:typeof Am<"u"?Am:null,g6:typeof __g6splash<"u"?{splash:__g6splash,fire:__g6fire,clear:__g6clear,burst:__g6burst}:null};window.__hero={')
$t += "<style>#focus{display:none!important}</style><script>" + $Extra + [IO.File]::ReadAllText("$d\$Script") + '</script>'
[IO.File]::WriteAllText("$w\hn.html", $t)
$u = "file:///" + ("$w\hn.html" -replace '\\', '/')
$cargs = "--headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --allow-file-access-from-files `"--user-data-dir=$w\prof_hn`" --window-size=$Size --virtual-time-budget=300000 --enable-logging=stderr --dump-dom $u"
$pr = Start-Process -FilePath "C:\Program Files\Google\Chrome\Application\chrome.exe" -ArgumentList $cargs -RedirectStandardOutput "$w\hn.out" -RedirectStandardError "$w\hn.log" -PassThru -NoNewWindow
if (-not $pr.WaitForExit($TimeoutSec * 1000)) { "TIMEOUT: killing only this run's chrome pid $($pr.Id)"; Stop-Process -Id $pr.Id -Force; Start-Sleep 1 }
$o = [IO.File]::ReadAllText("$w\hn.out")
$m = [regex]::Match($o, '<pre id="probe">(.*?)</pre>')
if (-not $m.Success) { "NO PROBE"; Select-String -Path "$w\hn.log" -Pattern 'Uncaught' | Select-Object -First 3 | ForEach-Object { $_.Line }; return }
$j = [Net.WebUtility]::HtmlDecode($m.Groups[1].Value) | ConvertFrom-Json
foreach ($p in $j.shots.PSObject.Properties) { [IO.File]::WriteAllBytes("$OutDir\$($p.Name).png", [Convert]::FromBase64String(($p.Value -replace '^data:image/png;base64,', ''))) }
"errs=$($j.errs) ex=$($j.ex)"
"fails: $($j.fails | ConvertTo-Json -Compress)"

