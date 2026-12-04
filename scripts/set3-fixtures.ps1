# Synthetic test data only; no network. Windows PowerShell 5.1 / PowerShell 7.
param(
 [ValidateSet('Prepare','Verify','Clipboard')][string]$Mode='Prepare',
 [ValidateSet(1,2,3)][int]$Stage=1,
 [string]$Root=(Join-Path $PSScriptRoot 'set3-data'),
 [string]$File,
 [string]$ExpectedName,
 [double]$Seconds=0
)
$ErrorActionPreference='Stop'
if($Seconds -lt 0){throw 'Seconds must be nonnegative.'}
$manifest=Join-Path $Root 'manifest.csv'
$utf8=New-Object System.Text.UTF8Encoding($false)
if($Mode -eq 'Prepare'){
 New-Item -ItemType Directory -Path $Root -Force | Out-Null
 $jp=([string][char]0x65E5+[char]0x672C+[char]0x8A9E+[char]0xD83D+[char]0xDE00)
 $longName=$jp*12+'.bin'
 if($Stage -eq 1){
  $spec=@(@{Name='empty.bin';Size=0},@{Name=$longName;Size=1},@{Name='test-64k.bin';Size=64000},@{Name='test-1MB.bin';Size=1000000},@{Name='text-small.txt';Size=-1})
 }elseif($Stage -eq 2){
  $spec=@(@{Name='test-5MB.bin';Size=5000000},@{Name='test-10MB.bin';Size=10000000},@{Name='text-large.txt';Size=-2})
 }else{
  $spec=@(@{Name='test-100MB.bin';Size=100000000},@{Name='test-over-limit.bin';Size=100000001})
 }
 $rows=@()
 if(Test-Path -LiteralPath $manifest){$rows=@(Import-Csv -LiteralPath $manifest)}
 $rng=[System.Security.Cryptography.RandomNumberGenerator]::Create()
 try{
  foreach($s in $spec){
   $p=Join-Path $Root $s.Name
   $prior=@($rows | Where-Object {$_.Name -ceq $s.Name})
   if(Test-Path -LiteralPath $p){
    if($prior.Count -ne 1 -or (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash -ne $prior[0].SHA256){throw "Existing file differs or is untracked: $p"}
    continue
   }
   if($prior.Count){throw "Manifest entry exists but file missing: $p"}
   if($s.Size -lt 0){
    $line=$jp+[char]10+'QR transfer 123'
    $t=if($s.Size -eq -1){$line}else{($line+[char]10)*30000+'END'}
    [IO.File]::WriteAllText($p,$t,$utf8)
   }else{
    $buf=New-Object byte[] 65536
    $left=[long]$s.Size
    $out=[IO.File]::Open($p,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write)
    try{while($left -gt 0){$rng.GetBytes($buf);$n=[int][Math]::Min($left,$buf.Length);$out.Write($buf,0,$n);$left-=$n}}finally{$out.Dispose()}
   }
   $rows+= [pscustomobject]@{Name=$s.Name;Bytes=(Get-Item -LiteralPath $p).Length;SHA256=(Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash}
   $rows | Export-Csv -LiteralPath $manifest -NoTypeInformation -Encoding UTF8
  }
 }finally{$rng.Dispose()}
 $rows | Format-Table -AutoSize
 Write-Output "Manifest: $manifest"
 return
}
if(!(Test-Path -LiteralPath $manifest)){throw "Copy the sender manifest to $manifest before verification."}
if($Mode -eq 'Verify'){
 if(!$File){throw 'Specify -File (received file path).'}
 if(!$ExpectedName){$ExpectedName=(Get-Item -LiteralPath $File).Name}
 $actual=(Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash
 $size=(Get-Item -LiteralPath $File).Length
}else{
 if(!$ExpectedName){$ExpectedName='text-small.txt'}
 $t=Get-Clipboard -Raw
 if($null -eq $t){$t=''}
 $b=$utf8.GetBytes($t)
 $h=[Security.Cryptography.SHA256]::Create()
 try{$actual=[BitConverter]::ToString($h.ComputeHash($b)).Replace('-','')}finally{$h.Dispose()}
 $size=$b.Length
}
$match=@(Import-Csv -LiteralPath $manifest | Where-Object {$_.Name -ceq $ExpectedName})
if($match.Count -ne 1){throw 'Expected name not uniquely present in manifest.'}
$ok=($actual -eq $match[0].SHA256 -and $size -eq [long]$match[0].Bytes)
$result=[pscustomobject]@{
 Timestamp=(Get-Date -Format o);Mode=$Mode;Name=$ExpectedName;Bytes=$size;ExpectedBytes=[long]$match[0].Bytes;
 SHA256=$actual;ExpectedSHA256=$match[0].SHA256;Match=$ok;Seconds=$Seconds;
 BytesPerSecond=$(if($Seconds -gt 0){[Math]::Round($size/$Seconds,1)}else{''})
}
$result | Export-Csv -LiteralPath (Join-Path $Root 'results.csv') -Append -NoTypeInformation -Encoding UTF8
$result | Format-List
if(!$ok){throw 'Verification failed; keep the result and investigate.'}
