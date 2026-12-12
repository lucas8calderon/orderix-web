'use strict';

/**
 * Instalador Windows x64 (NSIS), por usuário, sem pedir administrador.
 * Atualização automática: só gera latest.yml quando WEPER_DESKTOP_UPDATE_URL existe.
 * Assinatura de código: só quando houver certificado (CSC_LINK / CSC_KEY_PASSWORD no ambiente
 * do build, nunca no repositório). Sem certificado o Windows mostra o aviso do SmartScreen.
 */
const updateUrl = process.env.WEPER_DESKTOP_UPDATE_URL;

module.exports = {
  appId: 'br.com.weper.desktop',
  productName: 'Weper Desktop',
  copyright: `Copyright © ${new Date().getFullYear()} Weper`,
  directories: { output: 'dist', buildResources: 'resources' },
  files: [
    'package.json',
    'src/**/*',
    'config/environments.json',
    'config/app-config.json',
    'renderer/**/*',
    'resources/**/*',
    '!**/*.map',
    '!test/**',
    '!scripts/**',
  ],
  asar: true,
  compression: 'normal',
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    icon: 'resources/icon.png',
    artifactName: 'Weper-Desktop-Setup-x64.${ext}',
    executableName: 'WeperDesktop',
    requestedExecutionLevel: 'asInvoker',
    // Sem Modo de Desenvolvedor o winCodeSign falha nos symlinks do macOS; sem certificado
    // também não há o que assinar. Com CSC_LINK, ligue de novo e ative o Modo de Desenvolvedor.
    signAndEditExecutable: Boolean(process.env.CSC_LINK),
    ...(process.env.WEPER_DESKTOP_PUBLISHER ? { publisherName: [process.env.WEPER_DESKTOP_PUBLISHER] } : {}),
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowElevation: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: 'always',
    createStartMenuShortcut: true,
    shortcutName: 'Weper Desktop',
    uninstallDisplayName: 'Weper Desktop',
    installerIcon: 'resources/icon.ico',
    uninstallerIcon: 'resources/icon.ico',
    installerHeaderIcon: 'resources/icon.ico',
    // Configurações, fila e logs ficam em %APPDATA%: atualização e reinstalação não apagam.
    deleteAppDataOnUninstall: false,
    runAfterFinish: true,
  },
  publish: updateUrl ? [{ provider: 'generic', url: updateUrl }] : null,
};
