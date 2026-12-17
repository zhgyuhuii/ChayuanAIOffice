import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'

const here = dirname(fileURLToPath(import.meta.url))

// Pin resolution to this repo's workspace sources (matches tsconfig paths;
// avoids bundling stale implementations when node_modules links point elsewhere)
const workspaceAlias = {
  // Subpath before the bare name: string aliases are prefix replacements
  '@chaoffice/pptx-render/preset-geometry': resolve(
    here,
    '../../packages/pptx-render/src/preset-geometry.ts',
  ),
  '@chaoffice/pptx-render': resolve(here, '../../packages/pptx-render/src/index.ts'),
  '@chaoffice/pipelines/slides/cover-crop': resolve(
    here,
    '../../packages/pipelines/src/slides/cover-crop.ts',
  ),
  '@chaoffice/pipelines/slides/layout-audit': resolve(
    here,
    '../../packages/pipelines/src/slides/layout-audit.ts',
  ),
  '@chaoffice/pptx-engine/table-grid': resolve(
    here,
    '../../packages/pptx-engine/src/table-grid.ts',
  ),
  '@chaoffice/pptx-engine/identity': resolve(here, '../../packages/pptx-engine/src/identity.ts'),
  '@chaoffice/pptx-engine/named-action': resolve(
    here,
    '../../packages/pptx-engine/src/named-action.ts',
  ),
  '@chaoffice/pptx-engine/custgeom': resolve(here, '../../packages/pptx-engine/src/custgeom.ts'),
  '@chaoffice/pptx-engine/background-promote': resolve(
    here,
    '../../packages/pptx-engine/src/background-promote.ts',
  ),
  '@chaoffice/pptx-engine/chart-workbook': resolve(
    here,
    '../../packages/pptx-engine/src/chart-workbook.ts',
  ),
  '@chaoffice/pptx-engine/model3d': resolve(
    here,
    '../../packages/pptx-engine/src/model3d.ts',
  ),
  '@chaoffice/pptx-ops/op-docs': resolve(here, '../../packages/pptx-ops/src/op-docs.ts'),
  '@chaoffice/pptx-ops/font-size': resolve(here, '../../packages/pptx-ops/src/font-size.ts'),
  '@chaoffice/pptx-ops': resolve(here, '../../packages/pptx-ops/src/index.ts'),
  // Metafile (EMF/WMF) rasterizer shared with the docs engine (renderer-only: needs canvas)
  '@chaoffice/pptx-engine/transition-kinds': resolve(
    here,
    '../../packages/pptx-engine/src/transition-kinds.ts',
  ),
  '@chaoffice/pptx-engine/chart-subkind': resolve(
    here,
    '../../packages/pptx-engine/src/chart-subkind.ts',
  ),
  '@chaoffice/pptx-engine/anim-presets': resolve(
    here,
    '../../packages/pptx-engine/src/anim-presets.ts',
  ),
  '@chaoffice/pptx-engine/anim-behaviors': resolve(
    here,
    '../../packages/pptx-engine/src/anim-behaviors.ts',
  ),
  '@chaoffice/pptx-engine/chartex-build': resolve(
    here,
    '../../packages/pptx-engine/src/chartex-build.ts',
  ),
  // 坑⑨四犯：裸名必须排在全部子路径之后（前缀替换按序命中）
  '@chaoffice/pipelines/slides/design-parts': resolve(
    here,
    '../../packages/pipelines/src/slides/design-parts.ts',
  ),
  '@chaoffice/pipelines/slides/prompts': resolve(
    here,
    '../../packages/pipelines/src/slides/prompts.ts',
  ),
  '@chaoffice/pipelines/slides/page-patch': resolve(
    here,
    '../../packages/pipelines/src/slides/page-patch.ts',
  ),
  '@chaoffice/pipelines/slides/deck-style': resolve(
    here,
    '../../packages/pipelines/src/slides/deck-style.ts',
  ),
<<<<<<< HEAD
  '@chaoffice/pipelines/slides/outline': resolve(
=======
  '@genoffice/pipelines/slides/font-resolve': resolve(
    here,
    '../../packages/pipelines/src/slides/font-resolve.ts',
  ),
  '@genoffice/pipelines/slides/outline': resolve(
>>>>>>> b3344adee (Sync snapshot (2026-12-17) (#3256))
    here,
    '../../packages/pipelines/src/slides/outline.ts',
  ),
  // 坑⑨四犯：裸名必须排在全部子路径之后（前缀替换按序命中；对象重复键按首插位置生效）
  '@chaoffice/pipelines/slides': resolve(here, '../../packages/pipelines/src/slides/index.ts'),
  '@chaoffice/docx-engine/metafile': resolve(here, '../../packages/docx-engine/src/metafile.ts'),
  '@chaoffice/docx-engine/math': resolve(here, '../../packages/docx-engine/src/math.ts'),
  '@chaoffice/pptx-engine': resolve(here, '../../packages/pptx-engine/src/index.ts'),
}

export default defineConfig({
  // Main process/preload must bundle @chaoffice/* sources (they are pulled in as TS
  // source with extensionless relative imports; externalizing them under Node
  // yields ERR_MODULE_NOT_FOUND).
  main: {
    resolve: { alias: workspaceAlias },
    // Bundle opentype.js too (the packaged app ships only out/**, so external deps are unresolvable at runtime)
    plugins: [
      externalizeDepsPlugin({
        exclude: [
          '@chaoffice/pptx-render',
          '@chaoffice/pipelines',
          '@chaoffice/ai-search',
          '@chaoffice/file-parse',
          '@chaoffice/electron-utils',
          '@chaoffice/pptx-engine',
          '@chaoffice/pptx-ops',
          'opentype.js',
        ],
      }),
    ],
  },
  preload: {
    // electron-utils ships raw TS source — must be bundled, not left external
    plugins: [externalizeDepsPlugin({ exclude: ['@chaoffice/electron-utils'] })],
  },
  renderer: {
    resolve: { alias: workspaceAlias },
    plugins: [react()],
    server: {
      port: Number(process.env.SLIDES_DEV_PORT) || 5175,
      strictPort: Boolean(process.env.SLIDES_DEV_PORT),
    },
  },
})
