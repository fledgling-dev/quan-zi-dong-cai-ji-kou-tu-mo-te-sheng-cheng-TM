!macro customInit
  IfFileExists "$INSTDIR\resources\local-accounts.enabled" 0 +3
  MessageBox MB_ICONSTOP "Cannot install the client over the gallery server."
  Abort
!macroend
