@echo off
start "" "%USERPROFILE%\Desktop\agentes.chat server.lnk"
ping -n 10 127.0.0.1 >nul
start "" "%USERPROFILE%\Desktop\agentes.chat.lnk"
