; Native control colors for electron-builder 26.8.1 / cached NSIS MUI2 2.1.
; Included after MUI2 and the ACG palette, before builder declares its pages.
!ifndef ACG_NATIVE_INSTALLER_THEME
!define ACG_NATIVE_INSTALLER_THEME

Var AcgThemeHighContrast

; MUI's stock dispatcher consumes each callback after inserting it. Keep that
; behavior for PRE/SHOW/LEAVE/DESTROYED, adding colors only at the SHOW boundary.
; In particular, do not replace builder's instFilesPre or install-mode LEAVE.
!macroundef MUI_PAGE_FUNCTION_CUSTOM
!macro MUI_PAGE_FUNCTION_CUSTOM TYPE
  !if "${TYPE}" == "SHOW"
    ; multiUserUi.nsh uses MUI_PAGE_INIT even in its uninstaller pass, so select
    ; the function namespace from the pass rather than the current MUI prefix.
    !ifdef BUILD_UNINSTALLER
      Call un.AcgThemePage
    !else
      Call AcgThemePage
    !endif
  !endif
  !ifdef MUI_PAGE_CUSTOMFUNCTION_${TYPE}
    Call "${MUI_PAGE_CUSTOMFUNCTION_${TYPE}}"
    !undef MUI_PAGE_CUSTOMFUNCTION_${TYPE}
  !endif
!macroend

; SetCtlColors parses color arguments at compile time, not at runtime.
; Use palette defines or SYSCLR:<index> literals; never pass $register colors.
; SYSCLR is supported by the cached NSIS 3.0.4.1 and reads Windows colors at paint.

; Instantiate the ordinary functions in both builder passes (.onGUIInit exists
; in both), and the un. functions only when BUILD_UNINSTALLER is defined.
!macro ACG_THEME_FUNCTIONS PREFIX
Function ${PREFIX}AcgThemePage
  System::Store S
  StrCpy $AcgThemeHighContrast 0
  ${If} ${IsHighContrastModeActive}
    StrCpy $AcgThemeHighContrast 1
  ${EndIf}
  Push $HWNDPARENT
  Call ${PREFIX}AcgThemeTree
  System::Store L
FunctionEnd

; Walk only already-created descendants of our dialog; no control creation,
; subclassing, style changes, focus changes or callbacks are performed here.
; All HWNDs use pointer-sized arguments. Preserve every scratch register and
; the NSIS stack at each recursion level, including the saved next sibling.
Function ${PREFIX}AcgThemeTree
  Exch $0
  System::Store S
  System::Call 'user32::IsWindow(p r0)i.r2'
  ${If} $2 != 0
    System::Call 'user32::GetClassNameW(p r0, w .r1, i ${NSIS_MAX_STRLEN})i.r2'
    StrCpy $5 0
    StrCpy $6 0 ; Face (0) or editable input (1); never a runtime color.
    ${If} $2 != 0
      ${If} $1 == "#32770"
        StrCpy $5 1
      ${ElseIf} $1 == "Static"
        System::Call 'user32::GetWindowLongW(p r0, i -16)i.r3'
        IntOp $4 $3 & 0x1F ; SS_TYPEMASK
        ; Text/simple background statics only. Do not touch icons, bitmaps,
        ; metafiles, owner-drawn statics or the native etched separators.
        ${If} $4 <= 12
        ${AndIf} $4 != 3
        ${AndIf} $4 != 10
          StrCpy $5 1
        ${EndIf}
      ${ElseIf} $1 == "Edit"
        StrCpy $5 1
        System::Call 'user32::GetWindowLongW(p r0, i -16)i.r3'
        IntOp $4 $3 & 0x08000800 ; WS_DISABLED | ES_READONLY
        ${If} $4 == 0
          StrCpy $6 1
        ${EndIf}
      ${ElseIf} $1 == "Button"
        System::Call 'user32::GetWindowLongW(p r0, i -16)i.r3'
        IntOp $4 $3 & 0x0F ; BS_TYPEMASK
        ${If} $4 == 2 ; BS_CHECKBOX
        ${OrIf} $4 == 3 ; BS_AUTOCHECKBOX
        ${OrIf} $4 == 4 ; BS_RADIOBUTTON
        ${OrIf} $4 == 5 ; BS_3STATE
        ${OrIf} $4 == 6 ; BS_AUTO3STATE
        ${OrIf} $4 == 7 ; BS_GROUPBOX
        ${OrIf} $4 == 9 ; BS_AUTORADIOBUTTON
          IntOp $3 $3 & 0x1000 ; Leave BS_PUSHLIKE controls native, too.
          ${If} $3 == 0
            StrCpy $5 1
            ${If} $AcgThemeHighContrast == 1
            ${AndIf} $4 != 7
              ; Match MUI2 Finish.nsh's HC-only workaround for bug #443:
              ; themed check/radio text ignores SetCtlColors. Keep normal
              ; themes, push buttons, default buttons and elevation shields.
              System::Call 'uxtheme::SetWindowTheme(p r0, w " ", w " ")i'
            ${EndIf}
          ${EndIf}
        ${EndIf}
      ${EndIf}
    ${EndIf}
    ${If} $5 == 1
      System::Call 'user32::IsWindowEnabled(p r0)i.r2'
      ${If} $AcgThemeHighContrast == 1
        ${If} $6 == 1
          ; COLOR_WINDOWTEXT / COLOR_WINDOW for editable inputs.
          SetCtlColors $0 "SYSCLR:8" "SYSCLR:5"
        ${ElseIf} $2 == 0
          ; COLOR_GRAYTEXT / COLOR_BTNFACE for disabled face controls.
          SetCtlColors $0 "SYSCLR:17" "SYSCLR:15"
        ${Else}
          ; COLOR_BTNTEXT / COLOR_BTNFACE, including read-only edits.
          SetCtlColors $0 "SYSCLR:18" "SYSCLR:15"
        ${EndIf}
      ${ElseIf} $2 == 0
        SetCtlColors $0 "SYSCLR:17" "${ACG_SURFACE}"
      ${Else}
        SetCtlColors $0 "${ACG_TEXT}" "${ACG_SURFACE}"
      ${EndIf}
    ${EndIf}

    System::Call 'user32::GetWindow(p r0, i 5)p.r1' ; GW_CHILD
    ${While} $1 != 0
      System::Call 'user32::GetWindow(p r1, i 2)p.r2' ; GW_HWNDNEXT
      Push $1
      Call ${PREFIX}AcgThemeTree
      StrCpy $1 $2
    ${EndWhile}
  ${EndIf}
  System::Store L
  Pop $0
FunctionEnd
!macroend

!endif
