/** Coordinates one lazily loaded example without accessing browser globals. */
export function createInteractiveLifecycle({ load, mount, update }) {
  let disposed = false;
  let pending = false;
  let controller = null;

  async function start() {
    if (disposed || pending || controller) return;
    pending = true;
    update('loading');
    try {
      const library = await load();
      if (disposed) return;
      controller = mount(library);
      if (disposed) {
        controller.destroy();
        controller = null;
        return;
      }
      update('ready');
    } catch (error) {
      if (!disposed) update('error', error);
    } finally {
      pending = false;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    const current = controller;
    controller = null;
    current?.destroy();
  }

  return { start, dispose };
}
