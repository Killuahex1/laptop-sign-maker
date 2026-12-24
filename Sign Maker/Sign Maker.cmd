@echo off
title Sign Maker
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\start.ps1" %*
if errorlevel 1 pause
