/**
 * Creates an instance-local, irreversible lifecycle for controller cleanup.
 * The instance becomes unusable before cleanup starts; only its first caller
 * may perform cleanup, including when destruction is reentrant.
 * @returns {{isUsable: function(): boolean, isDestroying: function(): boolean, beginDestroy: function(): boolean, finishDestroy: function(): void}}
 * @private
 * @internal
 */
export const createLifecycleRuntime = () => {
    let state = 'usable';
    return {
        isUsable: () => state === 'usable',
        isDestroying: () => state === 'destroying',
        beginDestroy() {
            if (state !== 'usable') return false;
            state = 'destroying';
            return true;
        },
        finishDestroy() {
            if (state === 'destroying') state = 'destroyed';
        }
    };
};
