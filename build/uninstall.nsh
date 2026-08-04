; Remove the per-user auto-launch registry entry created via
; app.setLoginItemSettings({ openAtLogin: true }) so it doesn't linger after uninstall.
!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${APP_EXECUTABLE_FILENAME}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Tarefas do Dia"
!macroend
