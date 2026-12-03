import { spawn } from 'node:child_process';
import { isSafeAppName } from '../skills/lib/openPlan';

export interface LaunchSpec {
  command: string;
  args: string[];
}

/** Argument vector for opening an app by name. No shell, and no private-browsing flags are ever added. */
export function appCommand(platform: NodeJS.Platform, name: string): LaunchSpec {
  if (!isSafeAppName(name)) throw new Error(`"${name}" doesn't look like an app name I can open.`);
  if (platform === 'darwin') return { command: 'open', args: ['-a', name] };
  if (platform === 'win32') return { command: 'cmd.exe', args: ['/c', 'start', '', name] };
  const desktop = name.endsWith('.desktop') ? name : `${name}.desktop`;
  return { command: 'gtk-launch', args: [desktop] };
}

export function spawnCommand(command: string, args: readonly string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, [...args], { stdio: 'ignore', windowsHide: true });
    child.on('error', () => reject(new Error(`Couldn't run ${command}.`)));
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Couldn't open that (exit ${code ?? 'unknown'}).`));
    });
  });
}

export async function launchApp(platform: NodeJS.Platform, name: string): Promise<void> {
  const spec = appCommand(platform, name);
  await spawnCommand(spec.command, spec.args);
}
