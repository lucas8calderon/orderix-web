'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { readReleaseConfig } = require('./scripts/release-config');

/**
 * Instalador Windows x64 (NSIS), por usuário, sem pedir administrador.
 *
 * - A identidade (nome, appId, pasta de dados) vem de config/environments.json. A de PRODUÇÃO é a
 *   dos instaladores já distribuídos e não pode mudar: com outro appId o Windows criaria uma segunda
 *   instalação e o cliente perderia impressoras e sessão. Homologação tem identidade própria e
 *   convive com a produção no mesmo computador.
 * - Atualização automática: só gera latest.yml quando WEPER_DESKTOP_UPDATE_URL existe.
 * - Assinatura de código: só quando houver certificado (CSC_LINK / CSC_KEY_PASSWORD no ambiente
 *   do build, nunca no repositório). Com certificado, falhar ao assinar derruba o build.
 */
const release = readReleaseConfig(process.env);
const { identity } = release;
const { version } = require('./package.json');

const notesFile = path.join(__dirname, 'release-notes', `${version}.md`);
const releaseNotes = fs.existsSync(notesFile) ? fs.readFileSync(notesFile, 'utf8').trim() : undefined;

module.exports = {
  appId: identity.appId,
  productName: identity.productName,
  extraMetadata: { name: identity.packageName, productName: identity.productName },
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
  forceCodeSigning: release.signed,
  ...(releaseNotes ? { releaseInfo: { releaseNotes } } : {}),
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    icon: 'resources/icon.png',
    // A versão no nome permite guardar todas no servidor e baixar só a diferença entre duas.
    artifactName: `${identity.productName.replace(/ /g, '-')}-Setup-\${version}-x64.\${ext}`,
    executableName: identity.executableName,
    requestedExecutionLevel: 'asInvoker',
    // Esta etapa grava o ícone e o nome da Weper no .exe; sem ela o atalho mostra o ícone do Electron.
    // No CI (GitHub) ela roda sempre: sem certificado, só edita, não assina. Na máquina local, sem
    // Modo de Desenvolvedor, o winCodeSign falha nos symlinks do macOS, então só roda com certificado.
    signAndEditExecutable: release.signed || process.env.GITHUB_ACTIONS === 'true',
    // Sem nome informado, o electron-builder usa o do próprio certificado.
    ...(release.publisher ? { signtoolOptions: { publisherName: [release.publisher] } } : {}),
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowElevation: false,
    allowToChangeInstallationDirectory: true,
    // `true` (e não 'always'): a atualização não recria o atalho que o operador apagou.
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: identity.productName,
    uninstallDisplayName: identity.productName,
    installerIcon: 'resources/icon.ico',
    uninstallerIcon: 'resources/icon.ico',
    installerHeaderIcon: 'resources/icon.ico',
    // Configurações, fila e logs ficam em %APPDATA%: atualização e reinstalação não apagam.
    deleteAppDataOnUninstall: false,
    runAfterFinish: true,
  },
  publish: release.updateUrl ? [{ provider: 'generic', url: release.updateUrl, channel: release.channel, useMultipleRangeRequest: false }] : null,
};
