@echo off
setlocal
set "MODULO=pokedex-sala-lectura"
title Instalar el modulo %MODULO%
set "RUTA="
if exist "%APPDATA%\PokedexProfeMike\ruta.txt" set /p RUTA=<"%APPDATA%\PokedexProfeMike\ruta.txt"
if not defined RUTA if exist "%USERPROFILE%\PokedexProfeMike\index.html" set "RUTA=%USERPROFILE%\PokedexProfeMike"
if defined RUTA if not exist "%RUTA%\index.html" set "RUTA="
if not defined RUTA goto preguntar
goto copiar
:preguntar
echo.
echo  No encontre tu Pokedex del Profe Mike.
echo  Si no la tienes, bajala de: https://github.com/cortezrma/pokedex_profeMike
echo.
echo  Si ya la tienes, arrastra aqui su carpeta y presiona Enter:
set /p "RUTA="
set "RUTA=%RUTA:"=%"
if not exist "%RUTA%\index.html" (
  echo  Esa carpeta no tiene la Pokedex.
  pause
  exit /b 1
)
if not exist "%APPDATA%\PokedexProfeMike" mkdir "%APPDATA%\PokedexProfeMike"
>"%APPDATA%\PokedexProfeMike\ruta.txt" echo %RUTA%
:copiar
echo.
echo  Instalando %MODULO% en:
echo  %RUTA%\modulos\%MODULO%
robocopy "%~dp0." "%RUTA%\modulos\%MODULO%" /E /XD .git .github /XF instalar.bat .gitignore /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 (
  echo  Algo fallo al copiar los archivos.
  pause
  exit /b 1
)
echo.
echo  Listo. Vuelve a cargar tu Pokedex (F5) y aparece el modulo.
start "" "%RUTA%\index.html"
timeout /t 8
exit /b 0
