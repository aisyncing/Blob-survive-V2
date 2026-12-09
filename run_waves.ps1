param([string]$Game, [int]$Which = 0, [string]$Script = "check_waves.js")
$d = $PSScriptRoot; $w = "$env:TEMP\blobtest"; New-Item -ItemType Directory -Force $w | Out-Null
$errs = '<script>window.__errs=[];addEventListener("error",e=>__errs.push(String(e.message)));</script>'
$t = [IO.File]::ReadAllText($Game).Replace('<title>', $errs + '<title>').Replace('window.__hero={', 'window.__parts=d=>se.update(d);window.__ev=()=>[Qi,yn];window.__x={va,Am:typeof Am<"u"?Am:null,g6:typeof __g6splash<"u"?{splash:__g6splash,fire:__g6fire,clear:__g6clear,burst:__g6burst}:null};window.__hero={')
$t += "<style>#focus{display:none!important}</style><script>window.__WHICH=$Which;" + [IO.File]::ReadAllText("$d\$Script") + '</script>'
[IO.File]::WriteAllText("$w\hk.html", $t)
$u = "file:///" + ("$w\hk.html" -replace '\\', '/')
$o = & "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --allow-file-access-from-files "--user-data-dir=$w\prof_hk" --window-size=800,700 --virtual-time-budget=120000 --enable-logging=stderr --dump-dom $u 2>"$w\hk.log" | Out-String
$m = [regex]::Match($o, '<pre id="probe">(.*?)</pre>')
if (-not $m.Success) { "NO PROBE"; Select-String -Path "$w\hk.log" -Pattern 'Uncaught' | Select-Object -First 3 | ForEach-Object { $_.Line }; return }
$j = [Net.WebUtility]::HtmlDecode($m.Groups[1].Value) | ConvertFrom-Json
"errs=$($j.errs) ex=$($j.ex)"
"fails: $($j.fails | ConvertTo-Json -Compress)"
$j.table | ConvertTo-Json -Compress
