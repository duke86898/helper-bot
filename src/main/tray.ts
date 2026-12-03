import { Menu, Tray, nativeImage, type MenuItemConstructorOptions } from 'electron';
import { join } from 'node:path';

export interface TrayDeps {
  assetsDir: string;
  isPinned: () => boolean;
  setPinned: (pinned: boolean) => void;
  toggleWindow: () => void;
  showWindow: () => void;
  quit: () => void;
}

/**
 * Menu-bar / tray icon.
 * Left click toggles the widget. Right click opens Show / Pin / Quit.
 * A context menu is not assigned with setContextMenu, because on macOS that would swallow the left click.
 */
export function createTray(deps: TrayDeps): { tray: Tray; refresh: () => void } {
  const mac = process.platform === 'darwin';
  const icon = nativeImage.createFromPath(join(deps.assetsDir, mac ? 'trayTemplate.png' : 'tray.png'));
  if (mac) icon.setTemplateImage(true);
  const tray = new Tray(icon);
  tray.setToolTip('HelperBot');

  let menu = Menu.buildFromTemplate(template(deps));
  const refresh = (): void => {
    menu = Menu.buildFromTemplate(template(deps));
  };
  tray.on('click', deps.toggleWindow);
  tray.on('right-click', () => tray.popUpContextMenu(menu));
  return { tray, refresh };
}

function template(deps: TrayDeps): MenuItemConstructorOptions[] {
  return [
    { label: 'Show HelperBot', click: deps.showWindow },
    {
      label: 'Pin on Top',
      type: 'checkbox',
      checked: deps.isPinned(),
      click: (item) => deps.setPinned(item.checked),
    },
    { type: 'separator' },
    { label: 'Quit HelperBot', click: deps.quit },
  ];
}
