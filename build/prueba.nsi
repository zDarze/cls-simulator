; Instalador de la versión de prueba. Es otro programa para Windows: no toca el juego instalado ni sus partidas.
; Uso: CLS_PRUEBA=1 node scripts/build-app.js && makensis -DSALIDA=ruta.exe build/prueba.nsi
Unicode true
!include LogicLib.nsh
!include MUI2.nsh
!include installer.nsh
!define NOMBRE "CLS Simulator Prueba"
!define CLAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\CLSSimuladorPrueba"
Name "${NOMBRE}"
OutFile "${SALIDA}"
InstallDir "$LOCALAPPDATA\Programs\${NOMBRE}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON icon.ico
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\${NOMBRE}.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"
Section
  SetOutPath "$INSTDIR"
  File "..\dist\app\${NOMBRE}.exe"
  File /nonfatal "..\dist\app\WebView2Loader.dll"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortCut "$DESKTOP\${NOMBRE}.lnk" "$INSTDIR\${NOMBRE}.exe"
  CreateShortCut "$SMPROGRAMS\${NOMBRE}.lnk" "$INSTDIR\${NOMBRE}.exe"
  WriteRegStr HKCU "${CLAVE}" "DisplayName" "${NOMBRE}"
  WriteRegStr HKCU "${CLAVE}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegStr HKCU "${CLAVE}" "DisplayIcon" "$INSTDIR\${NOMBRE}.exe"
  !insertmacro customInstall
SectionEnd
; las partidas de prueba quedan en %APPDATA%\CLS Simulator Prueba
Section "Uninstall"
  Delete "$INSTDIR\${NOMBRE}.exe"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\${NOMBRE}.lnk"
  Delete "$SMPROGRAMS\${NOMBRE}.lnk"
  DeleteRegKey HKCU "${CLAVE}"
SectionEnd
