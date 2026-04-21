import { Module, ModuleInitParams } from '../../types/Module';

const wasm = '/xash.wasm'
const filesystem_stdio = '/filesystem_stdio.wasm'
const libref_webgl2 = '/libref_webgl2.wasm'
const client_emscripten_wasm32 = '/client_emscripten_wasm32.wasm'
const hl_emscripten_wasm32 = '/hl_emscripten_wasm32.wasm'
import xash from './xash.js'

import VirtualNetworkWrapper from './vnet';

export const ModuleInstance = ({ ENV, reportDownloadProgress, canvas, onExit, ...rest }: ModuleInitParams) => {
  let module: Module;
  return xash(module = <Module>{
    canvas,
    dynamicLibraries: [
      'filesystem_stdio.wasm',
      'libref_webgl2.wasm',

      'cl_dlls/client_emscripten_wasm32.wasm',
      'dlls/hl_emscripten_wasm32.wasm',

    ],
    preRun: [
      () => { Object.assign(module.ENV, ENV) },
      () => {
        module.addRunDependency('fs-sync')
        module.FS.mkdir(`${ENV.HOME}`);
        module.FS.mount(module.FS.filesystems.IDBFS, { root: '/' }, `${ENV.HOME}`);
        module.FS.syncfs(true, err => {
          if (err) throw err;
          module.removeRunDependency('fs-sync')
        });
      },
      () => {
        module.addRunDependency('net-not-ready')
        VirtualNetworkWrapper(module)
          .then()
          .finally(() => module.removeRunDependency('net-not-ready'))
      }
    ],
    noInitialRun: true,
    onExit,
    locateFile: (path: string) => {
      //xash3d engine
      if (path.endsWith('xash.wasm')) return wasm;
      if (path.endsWith('filesystem_stdio.wasm')) return filesystem_stdio;
      //renderers
      if (path.endsWith('libref_webgl2.wasm')) return libref_webgl2;
      //hl client/server
      if (path.endsWith('client_emscripten_wasm32.wasm')) return client_emscripten_wasm32;
      if (path.endsWith('hl_emscripten_wasm32.wasm')) return hl_emscripten_wasm32;

      //throw(`Unknown file[${path}] is requested by xash.js module; known urls are: ${[wasm, libmenu, filesystem_stdio, libref_webgl2]}`);
    },
    setStatus: (status: string | {}) => {
      if (!status) return;
      if (typeof status === 'string') {
        const dlProgressRE = /(?<progress>\d+)\/(?<total>\d+)/ig;
        if (!dlProgressRE.test(status)) return;
        dlProgressRE.lastIndex = 0;
        const { groups: { progress, total } } = [...status.matchAll(dlProgressRE)][0] as unknown as { groups: { progress: number, total: number } };
        reportDownloadProgress?.(Math.round(progress / total * 100));
      }
    },
    ...rest
  });
}
