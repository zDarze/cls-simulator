; El juego usa WebView2, el navegador que ya trae Windows 10 y 11. Si a este equipo le falta, se instala desde Microsoft.
!macro customInstall
  ReadRegStr $0 HKLM "SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${If} $0 == ""
    ReadRegStr $0 HKCU "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ${EndIf}
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    DetailPrint "Instalando Microsoft Edge WebView2..."
    nsExec::ExecToLog `powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = 'Tls12'; $$f = Join-Path $$env:TEMP 'MicrosoftEdgeWebview2Setup.exe'; Invoke-WebRequest -UseBasicParsing 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $$f; Start-Process $$f -ArgumentList '/silent','/install' -Wait"`
    Pop $0
  ${EndIf}
!macroend
