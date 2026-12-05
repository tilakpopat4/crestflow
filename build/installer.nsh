; Per-user NSIS installer customizations for Crestflow
; Strictly scoped to HKCU and $LOCALAPPDATA (no admin prompt, no foreign registry writes, no install-time downloads).

!macro customHeader
  RequestExecutionLevel user
!macroend

!macro customInstall
  ; Register per-user Uninstall metadata cleanly under HKCU
  WriteRegStr HKCU "Software\Crestflow" "InstallPath" "$INSTDIR"
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Crestflow"
!macroend
