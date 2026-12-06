export function createStartScript(jar = 'server.jar', memory = '2G'): { sh: string; bat: string } {
  const safeJar = jar.replace(/[\r\n"']/g, '');
  const safeMemory = /^\d+[GM]$/i.test(memory) ? memory : '2G';
  const flags = '-XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=200 -XX:+UnlockExperimentalVMOptions -XX:+DisableExplicitGC -XX:G1NewSizePercent=30 -XX:G1MaxNewSizePercent=40 -XX:G1HeapRegionSize=8M -XX:G1ReservePercent=20 -XX:G1HeapWastePercent=5 -XX:G1MixedGCCountTarget=4 -XX:InitiatingHeapOccupancyPercent=15 -XX:G1MixedGCLiveThresholdPercent=90 -XX:G1RSetUpdatingPauseTimePercent=5 -XX:SurvivorRatio=32 -XX:+PerfDisableSharedMem -XX:MaxTenuringThreshold=1';
  const sh = '#!/usr/bin/env sh\ncd "$(dirname "$0")"\nexec java -Xms' + safeMemory + ' -Xmx' + safeMemory + ' ' + flags + ' -jar "' + safeJar + '" nogui\n';
  const bat = '@echo off\r\ncd /d "%~dp0"\r\njava -Xms' + safeMemory + ' -Xmx' + safeMemory + ' ' + flags + ' -jar "' + safeJar + '" nogui\r\npause\r\n';
  return { sh, bat };
}
