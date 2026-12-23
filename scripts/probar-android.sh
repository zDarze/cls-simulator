#!/bin/sh
# Corre GameTest en el emulador encendido y falla si alguna prueba falla o si no corre ninguna: gradle da por buena una tanda vacía.
# Uso, desde android/ y con las dos APK de prueba ya compiladas: sh ../scripts/probar-android.sh
set -u
sal=app/build/outputs/pruebas; fotos=/sdcard/Android/media/com.cls.simulator.prueba/fotos; mkdir -p $sal
adb install -r -t app/build/outputs/apk/debug/app-debug.apk || exit 1
adb install -r -t app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk || exit 1
adb shell mkdir -p $fotos
# el cartel "Viewing full screen" de Android tapa la app y se queda con el foco: se da por visto
adb shell settings put secure immersive_mode_confirmations confirmed
# igual con los avisos de otras apps del emulador ("Pixel Launcher isn't responding"); si se cierra el juego, la prueba falla igual
adb shell settings put global hide_error_dialogs 1
adb logcat -c
adb shell am instrument -w -r -e additionalTestOutputDir $fotos com.cls.simulator.prueba.test/androidx.test.runner.AndroidJUnitRunner | tee $sal/resultado.txt
adb logcat -d > $sal/logcat.txt
adb pull $fotos $sal/ || true
grep -a "CLS " $sal/logcat.txt | grep System.out
if ! grep -Eq '^OK \([1-9][0-9]* tests?\)' $sal/resultado.txt; then adb shell pm list instrumentation; grep -a -A40 "FATAL EXCEPTION" $sal/logcat.txt | head -120; exit 1; fi
