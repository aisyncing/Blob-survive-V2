param([string]$Game, [string]$Script = "check_night.js", [string]$OutDir = "$PSScriptRoot", [string]$Size = "1280,720", [string]$Extra = "")
$d = $PSScriptRoot; $w = "$env:TEMP\blobtest"; New-Item -ItemType Directory -Force $w | Out-Null
$errs = '<script>window.__errs=[];addEventListener("error",e=>__errs.push(String(e.message)));</script>'
$t = [IO.File]::ReadAllText($Game).Replace('<title>', $errs + '<title>').Replace('window.__hero={', 'window.__parts=d=>se.update(d);window.__ev=()=>[Qi,yn];window.__x={va,Am:typeof Am<"u"?Am:null,g6:typeof __g6splash<"u"?{splash:__g6splash,fire:__g6fire,clear:__g6clear,burst:__g6burst}:null};window.__hero={')
$t += "<style>#focus{display:none!important}</style><script>" + $Extra + [IO.File]::ReadAllText("$d\$Script") + '</script>'
[IO.File]::WriteAllText("$w\ha.html", $t)
$u = "file:///" + ("$w\ha.html" -replace '\\', '/')
$o = & "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --allow-file-access-from-files "--user-data-dir=$w\prof_ha" "--window-size=$Size" --virtual-time-budget=300000 --enable-logging=stderr --dump-dom $u 2>"$w\ha.log" | Out-String
$m = [regex]::Match($o, '<pre id="probe">(.*?)</pre>')
if (-not $m.Success) { "NO PROBE"; Select-String -Path "$w\ha.log" -Pattern 'Uncaught' | Select-Object -First 3 | ForEach-Object { $_.Line }; return }
$j = [Net.WebUtility]::HtmlDecode($m.Groups[1].Value) | ConvertFrom-Json
foreach ($p in $j.shots.PSObject.Properties) { [IO.File]::WriteAllBytes("$OutDir\$($p.Name).png", [Convert]::FromBase64String(($p.Value -replace '^data:image/png;base64,', ''))) }
"errs=$($j.errs) ex=$($j.ex)"
"fails: $($j.fails | ConvertTo-Json -Compress)"


[IO.File]::WriteAllText("$OutDir\audit_result.json", [Net.WebUtility]::HtmlDecode($m.Groups[1].Value))
