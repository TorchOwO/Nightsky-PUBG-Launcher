!ifdef BUILD_UNINSTALLER
  !include "nsDialogs.nsh"
  !include "LogicLib.nsh"
  !include "FileFunc.nsh"
  !define SKY_GAME_ROOT "NightSky-mk11"
  Var SkyChoice
  Var SkyRemoveGame
  Var SkyUnsafe
  Var SkyFolder
  Var SkyProblem

  !macro customUnWelcomePage
    UninstPage custom un.SkyPage un.SkyLeave
  !macroend

  !macro customUnInit
    StrCpy $SkyRemoveGame 0
  !macroend

  !macro customHeader
    Function un.SkyPage
      !insertmacro MUI_HEADER_TEXT "밤하늘 배그 런처 제거" "이 PC에서 제거할 항목을 선택하세요."
      nsDialogs::Create 1018
      Pop $0
      ${If} $0 == error
        Abort
      ${EndIf}
      ${NSD_CreateLabel} 0 4u 100% 27u "런처, 바로가기, 설치 캐시와 이 PC의 런처 로그인 정보를 제거합니다.$\r$\n게임 파일과 개인 설정은 기본적으로 남겨 둡니다."
      Pop $0
      ${NSD_CreateCheckbox} 0 40u 100% 14u "게임 파일과 개인 데이터도 모두 삭제"
      Pop $SkyChoice
      ${NSD_CreateLabel} 10u 62u 95% 35u "선택하면 아래 폴더의 Java, 모드, 설정, 월드, 지도와 스크린샷을 모두 삭제합니다. 필요한 파일은 먼저 다른 곳에 복사하세요."
      Pop $0
      ${NSD_CreateLabel} 10u 102u 95% 30u "$APPDATA\${SKY_GAME_ROOT}"
      Pop $0
      GetDlgItem $0 $HWNDPARENT 1
      ${NSD_SetText} $0 "제거"
      nsDialogs::Show
    FunctionEnd

    Function un.SkyLeave
      StrCpy $SkyRemoveGame 0
      ${NSD_GetState} $SkyChoice $0
      ${If} $0 == ${BST_CHECKED}
        MessageBox MB_YESNO|MB_ICONEXCLAMATION|MB_DEFBUTTON2 "저장한 월드와 지도, 스크린샷을 포함하여 다음 폴더를 영구 삭제할까요?$\r$\n$\r$\n$APPDATA\${SKY_GAME_ROOT}$\r$\n$\r$\n이 작업은 되돌릴 수 없습니다." IDYES confirmed
        Abort
        confirmed:
        StrCpy $SkyRemoveGame 1
      ${EndIf}
    FunctionEnd

    ; Reject junctions, linked entries, inaccessible folders and overlong paths.
    ; Only a fixed child of the current user's application data may reach RMDir.
    Function un.SkyInspect
      Exch $0
      Push $1
      Push $2
      Push $3
      Push $4
      StrLen $3 $0
      IntCmp $3 740 invalid 0 invalid
      System::Call 'kernel32::GetFileAttributesW(w r0) i.r3'
      IntOp $4 $3 & 0x410
      IntCmp $4 0x10 0 invalid invalid
      ClearErrors
      FindFirst $1 $2 "$0\*"
      IfErrors invalid
      next:
        StrCmp $2 "" done
        StrCmp $2 "." skip
        StrCmp $2 ".." skip
        StrCpy $3 "$0\$2"
        System::Call 'kernel32::GetFileAttributesW(w r3) i.r4'
        IntOp $3 $4 & 0x400
        StrCmp $3 0 0 link
        IntOp $3 $4 & 0x10
        StrCmp $3 0 skip
        Push "$0\$2"
        Call un.SkyInspect
        StrCmp $SkyUnsafe 0 skip done
      skip:
        FindNext $1 $2
        Goto next
      link:
        StrCpy $SkyUnsafe 1
      done:
        FindClose $1
        Goto restore
      invalid:
        StrCpy $SkyUnsafe 1
      restore:
        Pop $4
        Pop $3
        Pop $2
        Pop $1
        Pop $0
    FunctionEnd
  !macroend

  !macro skyValidate BASE CHILD
    StrCpy $SkyUnsafe 1
    StrCpy $SkyFolder ""
    ${If} "${BASE}" != ""
      GetFullPathName $SkyFolder "${BASE}\${CHILD}"
      ${If} $SkyFolder == "${BASE}\${CHILD}"
      ${AndIf} $SkyFolder != "${BASE}"
        StrCpy $SkyUnsafe 0
        ${If} ${FileExists} "$SkyFolder\*.*"
          Push $SkyFolder
          Call un.SkyInspect
        ${EndIf}
      ${EndIf}
    ${EndIf}
    ${If} $SkyUnsafe != 0
      StrCpy $SkyProblem 1
      DetailPrint "안전하게 확인할 수 없어 보존한 폴더 $SkyFolder"
    ${EndIf}
  !macroend

  !macro skyRemoveTree BASE CHILD
    !insertmacro skyValidate "${BASE}" "${CHILD}"
    ${If} $SkyUnsafe == 0
    ${AndIf} ${FileExists} "$SkyFolder\*.*"
      ClearErrors
      RMDir /r "$SkyFolder"
      ${If} ${Errors}
        StrCpy $SkyProblem 1
      ${EndIf}
    ${EndIf}
  !macroend

  !macro customUnInstall
    ; electron-builder also runs this uninstaller when upgrading in place.
    ${IfNot} ${isUpdated}
      StrCpy $SkyProblem 0
      !insertmacro skyRemoveTree "$LOCALAPPDATA" "${APP_PACKAGE_NAME}-updater"
      !insertmacro skyRemoveTree "$APPDATA" "${PRODUCT_FILENAME}"
      !insertmacro skyValidate "$APPDATA" "${SKY_GAME_ROOT}"
      ${If} $SkyUnsafe == 0
      ${AndIf} ${FileExists} "$SkyFolder\*.*"
        ClearErrors
        Delete "$SkyFolder\microsoft-session.bin"
        Delete "$SkyFolder\microsoft-session.bin.tmp"
        Delete "$SkyFolder\NightSky-Setup-*.exe"
        Delete "$SkyFolder\NightSky-Setup-*.exe.part"
        ${If} ${Errors}
          StrCpy $SkyProblem 1
        ${EndIf}
        ${If} $SkyRemoveGame == 1
          ; Refuse to remove a game tree in use by its dedicated Java runtime.
          ${If} ${FileExists} "$SkyFolder\jre\bin\java.exe"
            ClearErrors
            FileOpen $0 "$SkyFolder\jre\bin\java.exe" a
            ${If} ${Errors}
              StrCpy $SkyRemoveGame 0
              StrCpy $SkyProblem 1
            ${Else}
              FileClose $0
            ${EndIf}
          ${EndIf}
          ${If} $SkyRemoveGame == 1
            ClearErrors
            RMDir /r "$SkyFolder"
            ${If} ${Errors}
              StrCpy $SkyProblem 1
            ${EndIf}
          ${EndIf}
        ${Else}
          RMDir "$SkyFolder"
        ${EndIf}
      ${EndIf}
      ${If} $SkyProblem == 1
        MessageBox MB_OK|MB_ICONEXCLAMATION "사용 중이거나 연결된 폴더 등 일부 데이터를 지울 수 없습니다. 게임을 종료한 뒤 해당 폴더와 로그인 정보가 남았는지 확인하세요." /SD IDOK
      ${EndIf}
      ClearErrors
    ${EndIf}
  !macroend
!endif
