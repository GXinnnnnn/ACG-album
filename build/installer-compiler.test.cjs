'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

// Compile UI-only fixtures with the same NSIS used by electron-builder. Never
// execute their EXEs: these tests need no application payload or installation.
const nsisRoot = path.join(process.env.LOCALAPPDATA || '', 'electron-builder', 'Cache',
  'nsis', 'nsis-3.0.4.1-nsis-3.0.4.1');
const compiler = path.join(nsisRoot, 'Bin', 'makensis.exe');
const available = process.platform === 'win32' && fs.existsSync(compiler);
function compile(source) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'acg-installer-colors-'));
  try {
    const script = path.join(directory, 'probe.nsi');
    fs.writeFileSync(script, '\ufeffUnicode true\nOutFile "' + path.join(directory, 'probe.exe') + '"\n' + source);
    const result = spawnSync(compiler, ['/V4', script], {
      encoding: 'utf8', timeout: 30000, env: { ...process.env, NSISDIR: nsisRoot }
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    return { log: result.stdout, bytes: fs.readFileSync(path.join(directory, 'probe.exe')) };
  } finally {
    // Only our uniquely created temporary directory, never an installer output.
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

test('cached NSIS demonstrates why runtime color strings produce black blocks', { skip: !available }, () => {
  const fixture = (colors) => `Section\nStrCpy $6 "252738"\nStrCpy $7 "F7F7FC"\nSetCtlColors $HWNDPARENT ${colors}\nSectionEnd\n`;
  const runtime = compile(fixture('$6 $7'));
  const black = compile(fixture('"000000" "000000"'));
  const palette = compile(fixture('"252738" "F7F7FC"'));
  // Compare emitted machine artifacts, not the compiler's verbatim source log.
  assert.deepEqual(runtime.bytes, black.bytes, 'Runtime strings compile exactly as black literals');
  assert.notDeepEqual(runtime.bytes, palette.bytes, 'Palette literals change the compiled colors');
});

test('real installer theme compiles for installer and uninstaller with literal colors', { skip: !available }, () => {
  for (const uninstall of [false, true]) {
    const output = compile(`
!include "MUI2.nsh"
!include "WinVer.nsh"
!define ACG_SURFACE "F7F7FC"
!define ACG_TEXT "252738"
${uninstall ? '!define BUILD_UNINSTALLER' : ''}
!include "${path.join(__dirname, 'installer-theme.nsh')}"
!insertmacro ACG_THEME_FUNCTIONS ""
${uninstall ? '!insertmacro ACG_THEME_FUNCTIONS "un."' : ''}
${uninstall ? '!insertmacro MUI_UNPAGE_CONFIRM\n!insertmacro MUI_UNPAGE_INSTFILES' : `!define MUI_PAGE_CUSTOMFUNCTION_SHOW AcgProbeShow
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH`}
!insertmacro MUI_LANGUAGE "English"
Function AcgProbeShow
FunctionEnd
Section
${uninstall ? 'WriteUninstaller "$TEMP\\acg-color-probe-uninstall.exe"' : ''}
SectionEnd
${uninstall ? 'Section "Uninstall"\nSectionEnd' : ''}
`);
    assert.match(output.log, /SetCtlColors:[^\r\n]*text=252738[^\r\n]*background=F7F7FC/i);
    assert.doesNotMatch(output.log, /SetCtlColors:[^\r\n]*text=000000[^\r\n]*background=000000/i);
    assert.doesNotMatch(output.log, /warning 6000:/i, 'No unknown NSIS variables');
  }
});
