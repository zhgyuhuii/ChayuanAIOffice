import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  KNOWN_UNSUPPORTED_EXTENSIONS,
  OPENABLE_EXTENSIONS,
  extensionPattern,
} from '@chaoffice/electron-utils/openable-files'

import { ASSOCIATED_TEXT_EXTENSIONS } from './app-routing'

/** Every extension the suite opens; also the contract the packaged file
 *  associations must advertise (tests/file-associations.test.ts), so a file
 *  the app accepts is one the OS can send it. The source-text family rides
 *  along (minus the execution-risky scripts): before it was added, a .java
 *  handed over by Windows "Open With" was filtered out of argv here and the
 *  file never reached the open route at all. */
export const LAUNCHABLE_EXTS: readonly string[] = [
  ...OPENABLE_EXTENSIONS,
  // LOCAL(2026-12-03, main@3ac661d35): chaMind 第七编辑器（路由已有、关联此前漏声明）
  'xmind',
  ...ASSOCIATED_TEXT_EXTENSIONS,
]

const SUPPORTED_LAUNCH_RE = extensionPattern(LAUNCHABLE_EXTS)
const UNSUPPORTED_LAUNCH_RE = extensionPattern(KNOWN_UNSUPPORTED_EXTENSIONS)

interface LaunchPayload {
  launchPaths?: unknown
  launchPath?: unknown
}

function payloadLaunchPaths(additionalData: unknown): string[] {
  if (!additionalData || typeof additionalData !== 'object') return []
  const data = additionalData as LaunchPayload
  const paths = Array.isArray(data.launchPaths)
    ? data.launchPaths.filter((path): path is string => typeof path === 'string' && path.length > 0)
    : []
  if (typeof data.launchPath === 'string' && data.launchPath.length > 0) paths.push(data.launchPath)
  return paths
}

/** A desktop entry with %U hands files over as file:// URLs instead of paths. */
function launchArgPath(arg: string): string {
  if (!/^file:\/\//i.test(arg)) return arg
  try {
    return fileURLToPath(arg)
  } catch {
    return arg
  }
}

export function collectLaunchPaths(
  argv: readonly string[],
  additionalData?: unknown,
  exists: (path: string) => boolean = existsSync,
): string[] {
  const args = argv.map(launchArgPath)
  const supported = args.filter((path) => SUPPORTED_LAUNCH_RE.test(path) && exists(path))
  const payload = payloadLaunchPaths(additionalData)
  const fallback =
    supported.length === 0 && payload.length === 0
      ? args.find((path) => UNSUPPORTED_LAUNCH_RE.test(path) && exists(path))
      : undefined
  return [...new Set([...supported, ...payload, ...(fallback ? [fallback] : [])])]
}
