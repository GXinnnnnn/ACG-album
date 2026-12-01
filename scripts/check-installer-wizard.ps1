# UI-only NSIS inspection. Does not invoke Install, elevate, or select all-users.
# Run only after authorizing GUI execution and verifying the final package path.
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$InstallerPath,
  [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$ExpectedSha256,
  [Parameter(Mandatory)][string]$OutputDirectory
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class AcgWizardNative {
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hwnd, out Rect rect);
  [DllImport("user32.dll", SetLastError=true)] [return: MarshalAs(UnmanagedType.Bool)]
  public static extern bool PrintWindow(IntPtr hwnd, IntPtr hdc, uint flags);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
'@
[void][AcgWizardNative]::SetProcessDPIAware()
$installer = (Resolve-Path -LiteralPath $InstallerPath).ProviderPath
if ([IO.Path]::GetExtension($installer) -ine '.exe') { throw 'Expected a Windows installer EXE.' }
$actualSha = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash
if ($actualSha -ine $ExpectedSha256) { throw 'Installer SHA256 mismatch; refusing execution.' }
$output = [IO.Path]::GetFullPath($OutputDirectory)
if (Test-Path -LiteralPath $output) { throw 'Output directory must be new; existing evidence is protected.' }
# Reject existing linked ancestors, including an artifacts junction.
$ancestor = Split-Path -Parent $output
while ($ancestor) {
  if (Test-Path -LiteralPath $ancestor) {
    $item = Get-Item -LiteralPath $ancestor -Force
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Linked output ancestor refused: $ancestor" }
  }
  $parent = Split-Path -Parent $ancestor
  if ($parent -eq $ancestor) { break }
  $ancestor = $parent
}
New-Item -ItemType Directory -Path $output | Out-Null
$ownedIds = [Collections.Generic.HashSet[int]]::new()
$pages = [Collections.Generic.List[object]]::new()
$actions = [Collections.Generic.List[object]]::new()
$window = $null
$launched = $null
$report = [ordered]@{
  installer = $installer; sha256 = $actualSha.ToLowerInvariant(); bytes = (Get-Item -LiteralPath $installer).Length
  startedAt = [DateTimeOffset]::Now.ToString('o'); output = $output
  policy = 'Next and Cancel only; never Install, elevation, radio changes, or application launch'
  pages = $pages; actions = $actions; reachedInstallBoundary = $false; exited = $false; error = $null
}
function Update-OwnedProcesses {
  # NSIS can hand its UI to a temporary child process. Discover only descendants
  # of the process we launched, never an existing installer with the same name.
  foreach ($ownedId in @($ownedIds)) {
    foreach ($child in @(Get-CimInstance Win32_Process -Filter "ParentProcessId=$ownedId")) {
      [void]$ownedIds.Add([int]$child.ProcessId)
    }
  }
}
function Get-OwnedWindows {
  Update-OwnedProcesses
  $all = [Windows.Automation.AutomationElement]::RootElement.FindAll(
    [Windows.Automation.TreeScope]::Children, [Windows.Automation.Condition]::TrueCondition)
  foreach ($element in $all) {
    try {
      if ($ownedIds.Contains($element.Current.ProcessId) -and $element.Current.NativeWindowHandle -ne 0 -and -not $element.Current.IsOffscreen) { $element }
    } catch [Windows.Automation.ElementNotAvailableException] { }
  }
}
function Get-Elements($target) {
  $target.FindAll([Windows.Automation.TreeScope]::Descendants, [Windows.Automation.Condition]::TrueCondition)
}
function Get-Buttons($target) {
  foreach ($element in (Get-Elements $target)) {
    if ($element.Current.ControlType -eq [Windows.Automation.ControlType]::Button -and
        $element.Current.IsEnabled -and -not $element.Current.IsOffscreen) { $element }
  }
}
function Get-PageSignature($target) {
  $names = foreach ($element in (Get-Elements $target)) {
    if (-not $element.Current.IsOffscreen) { '{0}:{1}' -f $element.Current.AutomationId, $element.Current.Name }
  }
  $names -join '|'
}
function Invoke-SafeButton($button, [ValidateSet('next', 'cancel', 'confirm-cancel')][string]$action) {
  $name = $button.Current.Name.Replace('&', '').Trim()
  $allowed = switch ($action) {
    'next' { $name -match '^(下一步|Next)(\b|\s|\(|（|>|$)' }
    'cancel' { $name -match '^(取消|Cancel)(\b|\s|\(|（|$)' }
    'confirm-cancel' { $name -match '^(是|Yes)(\b|\s|\(|（|$)' }
  }
  if (-not $allowed -or $name -match '安装|Install') { throw "Unsafe button refused: $name" }
  $actions.Add([ordered]@{ at = [DateTimeOffset]::Now.ToString('o'); action = $action; name = $name })
  $pattern = $button.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern)
  $pattern.Invoke()
}
function Save-Page($target, [int]$index) {
  # UIA evidence survives even if Windows cannot render this window offscreen.
  $controls = foreach ($element in (Get-Elements $target)) {
    $current = $element.Current
    [ordered]@{ name = $current.Name; id = $current.AutomationId; type = $current.ControlType.ProgrammaticName; enabled = $current.IsEnabled; offscreen = $current.IsOffscreen }
  }
  $capture = [ordered]@{
    source = 'user32.PrintWindow'; flags = 2; flagName = 'PW_RENDERFULLCONTENT'
    boundsSource = 'user32.GetWindowRect'; bounds = $null
    succeeded = $false; pixelValidation = $null; error = $null
    limitation = 'Window-rendered evidence, not desktop composition. Nonblank pixels alone do not prove visual correctness; inspect the PNG.'
  }
  $page = [ordered]@{
    index = $index; title = $target.Current.Name; image = $null
    evidence = 'uia-text-only'; visualStatus = 'unavailable'; capture = $capture; controls = @($controls)
  }
  $image = $null
  $graphics = $null
  try {
    $hwnd = [IntPtr]$target.Current.NativeWindowHandle
    Start-Sleep -Milliseconds 300
    $rect = [AcgWizardNative+Rect]::new()
    if (-not [AcgWizardNative]::GetWindowRect($hwnd, [ref]$rect)) { throw 'Cannot read wizard bounds.' }
    $width = $rect.Right - $rect.Left
    $height = $rect.Bottom - $rect.Top
    $capture.bounds = [ordered]@{ left = $rect.Left; top = $rect.Top; width = $width; height = $height }
    if ($width -le 0 -or $height -le 0 -or $width -gt 8192 -or $height -gt 8192) { throw 'Invalid wizard bounds.' }
    $image = [Drawing.Bitmap]::new($width, $height)
    $graphics = [Drawing.Graphics]::FromImage($image)
    # Clear to black so an untouched target is detected rather than accepted.
    $graphics.Clear([Drawing.Color]::Black)
    $hdc = $graphics.GetHdc()
    try {
      $rendered = [AcgWizardNative]::PrintWindow($hwnd, $hdc, 2)
    } finally { $graphics.ReleaseHdc($hdc) }
    # Examine every pixel. Retain failed native output as diagnostics, but never
    # label it visual evidence when PrintWindow fails or returns a blank bitmap.
    $nearBlack = 0L
    $nonBlack = 0L
    $minChannel = 255
    $maxChannel = 0
    for ($y = 0; $y -lt $height; $y++) {
      for ($x = 0; $x -lt $width; $x++) {
        $pixel = $image.GetPixel($x, $y)
        $lo = [Math]::Min([int]$pixel.R, [Math]::Min([int]$pixel.G, [int]$pixel.B))
        $hi = [Math]::Max([int]$pixel.R, [Math]::Max([int]$pixel.G, [int]$pixel.B))
        $minChannel = [Math]::Min($minChannel, $lo)
        $maxChannel = [Math]::Max($maxChannel, $hi)
        if ($hi -le 8) { $nearBlack++ } else { $nonBlack++ }
      }
    }
    $totalPixels = [long]$width * $height
    $capture.pixelValidation = [ordered]@{
      examinedPixels = $totalPixels; nearBlackPixels = $nearBlack
      nonBlackPixels = $nonBlack; nearBlackRatio = $nearBlack / [double]$totalPixels
      channelRange = $maxChannel - $minChannel
    }
    $plausible = $rendered -and $nonBlack -gt ($totalPixels * 0.01) -and ($maxChannel - $minChannel) -ge 16
    $capture.succeeded = [bool]$plausible
    $suffix = if ($plausible) { '' } else { '-render-unavailable' }
    $imagePath = Join-Path $output ('page-{0:d2}{1}.png' -f $index, $suffix)
    $image.Save($imagePath, [Drawing.Imaging.ImageFormat]::Png)
    if ($plausible) {
      $page.image = $imagePath
      $page.evidence = 'window-render-and-uia'
      $page.visualStatus = 'captured-needs-review'
    } else {
      $capture.error = 'PrintWindow returned failure, near-total black, or uniform pixels; UIA evidence only.'
      $capture.diagnosticImage = $imagePath
    }
  } catch {
    $capture.error = $_.Exception.Message
  } finally {
    if ($null -ne $graphics) { $graphics.Dispose() }
    if ($null -ne $image) { $image.Dispose() }
  }
  $pages.Add($page)
  $page | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $output ('page-{0:d2}.json' -f $index)) -Encoding utf8
}
function Exit-Wizard {
  foreach ($ownedWindow in @(Get-OwnedWindows)) {
    foreach ($button in @(Get-Buttons $ownedWindow)) {
      if ($button.Current.Name.Replace('&', '').Trim() -match '^(取消|Cancel)(\b|\s|\(|（|$)') {
        Invoke-SafeButton $button 'cancel'
        break
      }
    }
  }
  $deadline = [DateTime]::UtcNow.AddSeconds(10)
  while ([DateTime]::UtcNow -lt $deadline) {
    $windows = @(Get-OwnedWindows)
    if ($windows.Count -eq 0) { $report.exited = $true; return }
    foreach ($ownedWindow in $windows) {
      foreach ($button in @(Get-Buttons $ownedWindow)) {
        if ($button.Current.Name.Replace('&', '').Trim() -match '^(是|Yes)(\b|\s|\(|（|$)') {
          Invoke-SafeButton $button 'confirm-cancel'
          break
        }
      }
    }
    Start-Sleep -Milliseconds 100
  }
  throw 'Wizard did not exit after cancellation; inspect owned windows manually. No Install action was sent.'
}
try {
  # Deliberately no /S, /D, /allusers, /currentuser or UAC arguments.
  $launched = Start-Process -FilePath $installer -PassThru
  [void]$ownedIds.Add($launched.Id)
  $deadline = [DateTime]::UtcNow.AddSeconds(15)
  while ([DateTime]::UtcNow -lt $deadline) {
    $windows = @(Get-OwnedWindows)
    if ($windows.Count -gt 0) { $window = $windows[0]; break }
    Start-Sleep -Milliseconds 100
  }
  if ($null -eq $window) { throw 'No owned wizard appeared; no further actions were sent.' }
  for ($index = 1; $index -le 6; $index++) {
    Save-Page $window $index
    $buttons = @(Get-Buttons $window)
    $installButtons = @($buttons | Where-Object { $_.Current.Name.Replace('&', '').Trim() -match '^(安装|Install)(\b|\s|\(|（|$)' })
    if ($installButtons.Count -gt 0) { $report.reachedInstallBoundary = $true; break }
    $nextButtons = @($buttons | Where-Object { $_.Current.Name.Replace('&', '').Trim() -match '^(下一步|Next)(\b|\s|\(|（|>|$)' })
    if ($nextButtons.Count -ne 1) { throw 'Expected exactly one enabled Next button; refusing ambiguous navigation.' }
    $before = Get-PageSignature $window
    Invoke-SafeButton $nextButtons[0] 'next'
    $deadline = [DateTime]::UtcNow.AddSeconds(8)
    $changed = $false
    while ([DateTime]::UtcNow -lt $deadline) {
      Start-Sleep -Milliseconds 100
      if ((Get-PageSignature $window) -ne $before) { $changed = $true; break }
    }
    if (-not $changed) { throw 'Next did not change the page; refusing to click again.' }
  }
  if (-not $report.reachedInstallBoundary) { throw 'Install boundary not reached within six pages.' }
} catch {
  $report.error = $_.Exception.Message
} finally {
  if ($null -ne $launched) {
    try { Exit-Wizard } catch { $report.error = "$($report.error) $($_.Exception.Message)".Trim() }
  }
  $report.visualEvidenceComplete = $pages.Count -gt 0 -and @($pages | Where-Object { -not $_.capture.succeeded }).Count -eq 0
  $report.visualAssessment = 'Not automatically assessed; inspect captured PNGs. UIA-only pages do not establish visual success.'
  $report.completedAt = [DateTimeOffset]::Now.ToString('o')
  $report.ownedProcessIds = @($ownedIds)
  $report | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $output 'report.json') -Encoding utf8
}
if ($report.error) { throw $report.error }
Write-Output (Join-Path $output 'report.json')
